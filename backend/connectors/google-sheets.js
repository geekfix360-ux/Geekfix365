/** Secure server-side Google Sheets storage connector. */
export async function appendCallbackRequest(record) {
  const endpoint = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  const secret = process.env.GOOGLE_SHEETS_SHARED_SECRET;
  if (!endpoint || !secret) throw new Error('Google Sheets connector is not configured');
  const response = await fetch(endpoint, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({secret, record}), signal:AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Google Sheets returned HTTP ${response.status}`);
  const result = await response.json().catch(() => ({}));
  if (result.ok !== true) throw new Error('Google Sheets did not confirm storage');
  return result;
}
