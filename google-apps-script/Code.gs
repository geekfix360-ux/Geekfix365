/**
 * GeekFix365 direct Google Sheets receiver for GitHub Pages.
 *
 * Deploy as a Web app: Execute as Me; access: Anyone.
 * Public endpoint: validation, honeypot, timing checks and per-phone cooldown
 * reduce basic abuse but do not replace authentication or IP-based rate limiting.
 */
const SHEET_ID = '1Bi-SfMkJshefEl3w-8rRbkC8rqqf1X6APNlU6XAV2Dw';
const SHEET_NAME = 'Callback Requests';

const HEADERS = [
  'Submitted At', 'Source', 'Name', 'Phone', 'Email', 'US State',
  'Timezone', 'Device', 'Problem', 'Preferred Callback Time',
  'Description', 'Privacy Consent'
];

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Quietly discard automated submissions that fill the honeypot.
    if (String(body.website || '').trim()) return output({ ok: true });

    const r = body.record || body;
    const name = clean(r.name, 120);
    const phone = clean(r.phone, 50);
    const email = clean(r.email, 160);
    const state = clean(r.state, 80);
    const problem = clean(r.problem, 120);
    const source = clean(r.formSource || r.source, 100);
    const isQuickForm = source === 'Home - Quick Form';
    const consent = r.privacyConsent === true || r.privacy_consent === 'on';
    const emailValid = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email);
    const startedAt = Number(r.formStartedAt || 0);
    const elapsedMs = Date.now() - startedAt;

    const commonInvalid = !name || !phone || !state || !problem || !consent ||
      (email && !emailValid) || !startedAt || elapsedMs < 1500 ||
      elapsedMs > 3 * 60 * 60 * 1000;
    const fullInvalid = !isQuickForm &&
      (!email || !emailValid || !clean(r.timezone, 80) ||
       !clean(r.device, 120) || !clean(r.description, 2000));

    if (commonInvalid || fullInvalid) {
      return output({ ok: false, error: 'Please check the required fields and try again.' });
    }

    // A one-minute cooldown per phone number slows repeat submissions.
    // Apps Script does not expose a trustworthy client IP for IP-based limits.
    const digest = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      phone.replace(/[^0-9]/g, '')
    );
    const rateKey = 'lead_' + digest.map(b =>
      ('0' + ((b + 256) % 256).toString(16)).slice(-2)
    ).join('');
    const cache = CacheService.getScriptCache();
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);

    try {
      if (cache.get(rateKey)) {
        return output({ ok: false, error: 'Please wait a minute before sending another request.' });
      }

      const spreadsheet = SpreadsheetApp.openById(SHEET_ID);
      const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(HEADERS);
        sheet.setFrozenRows(1);
      }

      sheet.appendRow([
        new Date(), source, name, phone, email, state,
        clean(r.timezone, 80), clean(r.device, 120), problem,
        clean(r.preferredCallbackTime || r.preferred_callback_time, 160),
        clean(r.description, 2000), 'Yes'
      ]);
      cache.put(rateKey, '1', 60);
    } finally {
      lock.releaseLock();
    }

    return output({ ok: true });
  } catch (err) {
    console.error(err);
    return output({ ok: false, error: 'Unable to save the callback request.' });
  }
}

function clean(value, maxLength) {
  let text = String(value == null ? '' : value).trim().slice(0, maxLength);
  // Prevent user input from being interpreted as a spreadsheet formula.
  if (/^[=+@\\-]/.test(text)) text = "'" + text;
  return text;
}

function output(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
