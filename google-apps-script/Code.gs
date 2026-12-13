/**
 * GeekFix365 Google Sheets receiver.
 * 1) Open the target spreadsheet > Extensions > Apps Script.
 * 2) Paste this file, set SHEET_ID and SHARED_SECRET below.
 * 3) Deploy as a Web app; Execute as Me; access: Anyone.
 * Keep the shared secret private and put the same value in backend/.env.
 */
const SHEET_ID = 'PASTE_GOOGLE_SHEET_ID_HERE';
const SHEET_NAME = 'Callback Requests';
const SHARED_SECRET = 'REPLACE_WITH_A_LONG_RANDOM_SECRET';

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!SHARED_SECRET || body.secret !== SHARED_SECRET) return output({ ok:false, error:'Unauthorized' });
    const r = body.record || {};
    const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME)
      || SpreadsheetApp.openById(SHEET_ID).insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) sheet.appendRow(['Submitted At','Source','Name','Phone','Email','US State','Timezone','Device','Problem','Preferred Callback Time','Description','Privacy Consent']);
    sheet.appendRow([r.submittedAt || new Date().toISOString(), r.formSource || '', r.name || '', r.phone || '', r.email || '', r.state || '', r.timezone || '', r.device || '', r.problem || '', r.preferredCallbackTime || '', r.description || '', r.privacyConsent === true ? 'Yes' : 'No']);
    return output({ ok:true });
  } catch (err) { return output({ ok:false, error:String(err) }); }
}
function output(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
