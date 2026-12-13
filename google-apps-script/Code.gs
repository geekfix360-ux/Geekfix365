/**
 * GeekFix365 direct Google Sheets receiver for GitHub Pages.
 *
 * Deploy as a Web app:
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * The endpoint is public because the static website cannot keep a
 * server-side secret. A honeypot and server-side validation reduce
 * basic spam, but this is not equivalent to authenticated backend access.
 */
const SHEET_ID = '1Bi-SfMkJshefEl3w-8rRbkC8rqqf1X6APNlU6XAV2Dw';
const SHEET_NAME = 'Callback Requests';

const HEADERS = [
  'Submitted At',
  'Source',
  'Name',
  'Phone',
  'Email',
  'US State',
  'Timezone',
  'Device',
  'Problem',
  'Preferred Callback Time',
  'Description',
  'Privacy Consent'
];

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Quietly accept honeypot submissions without storing them.
    if (String(body.website || '').trim()) {
      return output({ ok: true });
    }

    const r = body.record || body;
    const name = clean(r.name, 120);
    const phone = clean(r.phone, 50);
    const email = clean(r.email, 160);
    const state = clean(r.state, 80);
    const problem = clean(r.problem, 120);
    const consent = r.privacyConsent === true || r.privacy_consent === 'on';

    if (!name || !phone || !email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || !state || !problem || !consent) {
      return output({ ok: false, error: 'Please complete the required fields and accept the privacy notice.' });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const spreadsheet = SpreadsheetApp.openById(SHEET_ID);
      const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);

      if (sheet.getLastRow() === 0) {
        sheet.appendRow(HEADERS);
        sheet.setFrozenRows(1);
      }

      sheet.appendRow([
        new Date(),
        clean(r.formSource || r.source, 100),
        name,
        phone,
        email,
        state,
        clean(r.timezone, 80),
        clean(r.device, 120),
        problem,
        clean(r.preferredCallbackTime || r.preferred_callback_time, 160),
        clean(r.description, 2000),
        'Yes'
      ]);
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
  // Prevent user-submitted values from being interpreted as spreadsheet formulas.
  if (/^[=+@\\-]/.test(text)) text = "'" + text;
  return text;
}

function output(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
