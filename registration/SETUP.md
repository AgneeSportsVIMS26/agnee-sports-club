# SYMPHYSIS'26 registration portal — activation

The registration form, BR-number workflow, participant email, Google Sheet register and private editor dashboard are prepared in the Apps Script files in this folder.

**Important:** GitHub Pages is static hosting and cannot safely store participant details or send email. The public `registration/index.html` is a preview only and deliberately does not submit or store personal data. The real registration app is served by Google Apps Script.

## One-time setup

1. Sign in to the Google account that should own the register and send participant emails. Open https://script.google.com/ and create a new project.
2. Copy `Code.gs` into the Apps Script code editor.
3. Create HTML files named `Index` and `Admin`. Copy `Index.html` and `Admin.html` into them.
4. In `Code.gs`, replace `REPLACE_WITH_EDITOR_EMAIL` with the editor's email address.
5. Save, then choose **Deploy → New deployment → Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Deploy and approve the requested Google permissions.
6. Open the deployed URL ending in `/exec` once. It should show the form.
7. In the Apps Script function selector, choose `setupSymphysis` and click **Run**. Approve permissions. This creates the Google Sheet, sets the nightly email trigger and sends the editor a private instant-access dashboard link.
8. Replace the main AGNEE website's `registration/` link with the deployed `/exec` URL. Until this is done, the GitHub Pages registration page remains a preview and does not accept registrations.

## Features prepared

- Required participant details: name, batch, roll number, email and contact number.
- Decorum rules and required consent checkbox.
- Unique BR number in the format `SY26-BR-XXXXXXXX`.
- Confirmation email to the participant with all submitted details, BR number and the greeting: “You're All Set! Thanks For Being a Participant. Enjoy the Fest and be a good Sportsman.”
- Google Sheet with all registrations.
- Editor-only tokenised dashboard for instant access, live refresh, opening the Sheet and downloading an Excel-compatible CSV.
- Daily CSV email to the editor, scheduled for approximately 11:59 PM IST. Google Apps Script time triggers are approximate and can run a few minutes either side of the selected time.

The editor dashboard link is a private bearer link: anyone who gets the link can view the register. Keep it confidential. Participant data is personal information; only authorised organisers should access it. Google Apps Script mail quotas apply.
