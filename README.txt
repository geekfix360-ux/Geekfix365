GeekFix360 - Navigation phone button patch

This is an incremental patch, NOT the full website.

Files:
- Seven updated HTML pages. Replace the matching HTML files in your current website with these versions.

What changed:
- Added a phone link immediately before the Request a Call button in every page's navigation.
- The link starts hidden and uses the existing /api/site-config response and existing js/script.js handler.
- When SUPPORT_PHONE is set in backend/.env, the existing script fills in the number, displays it as "Call [number]", and sets its tel: destination.

No new JavaScript, CSS, backend endpoint, or connector file is required for this change.

To configure/update the displayed phone number:
1. Set SUPPORT_PHONE in backend/.env.
2. Restart the Node server.
3. Confirm /api/site-config returns the phone value.

Example:
SUPPORT_PHONE=+1-555-123-4567

The existing styles.css already includes button-secondary and button-small styles, so the new nav phone link reuses them.
