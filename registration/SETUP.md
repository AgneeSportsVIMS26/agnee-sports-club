# SYMPHYSIS'26 registration portal — maintenance notes

## Current architecture

- The public AGNEE website is hosted on GitHub Pages.
- `registration/index.html` is the public registration page. It embeds the Google Apps Script participant forms directly in the page.
- Google Apps Script serves the Basic Registration form, Sports Registration form, and private editor dashboard.
- The spreadsheet already exists and contains the existing participant records. The project has already been initially set up.

## Important safety rules

- **Do not run `setupSymphysis()` again.** Initial setup has already been completed. Running it again can rotate the private dashboard link and recreate the nightly report trigger.
- Do not delete, rename, clear, or recreate the existing spreadsheet or its tabs.
- Do not share the private editor dashboard URL or admin token.
- Do not put participant data, admin tokens, or private credentials in GitHub.
- Sports registration email notifications are not yet configured. Keep that work on hold until the Sports Heads' email IDs are collected and confirmed.

## Updating the public website

1. Edit the relevant HTML, CSS, JavaScript, or JSON file in this repository.
2. Commit the change to the `main` branch.
3. Wait for the GitHub Pages workflow to finish successfully.
4. Check the live website at https://agneesportsvims26.github.io/agnee-sports-club/.

GitHub Pages changes do not automatically update the Google Apps Script deployment.

## Updating the Apps Script registration app

When a change is made to `registration/Code.gs`, `registration/Index.html`, `registration/Admin.html`, or `registration/Sports.html`:

1. Open the existing Google Apps Script project that owns the live registration deployment.
2. Copy the latest `registration/Code.gs` into the existing `Code.gs` file.
3. Keep the existing HTML files named exactly `Index` and `Admin`. Update their contents only when their source files change.
4. Create or update an Apps Script HTML file named exactly `Sports` using `registration/Sports.html`.
5. Save the project.
6. Choose **Deploy → Manage deployments**, edit the existing Web App deployment, select **New version**, and deploy.
7. Confirm the deployment still uses **Execute as: Me** and **Who has access: Anyone**.
8. Test BR verification and a controlled sports registration before announcing the change as live.

Do not create a fresh deployment unless the existing deployment cannot be edited. Keep the deployed `/exec` URL unchanged so the embedded website forms continue to point to the same app.

## Existing registration features

- Basic registration issues a unique BR number and emails the participant.
- Participant records are stored in the existing Google Sheet.
- The private editor dashboard provides access to the register and CSV export.
- A nightly report trigger is already configured for approximately 11:59 PM IST.
- Sports registration verifies the BR number against the existing Basic Registration sheet.
- Individual and team sports are supported; Chess is available in both categories.
- A participant can select multiple sports. Team entries require the verified BR holder to be the captain/first player.
- Sports entries are stored in the separate `Sports Registrations` tab and are automatically marked Approved.

## Current email status

Basic Registration participant confirmation emails are part of the existing workflow. Sports registration notification emails (to the organiser and the relevant Sports Heads) are a separate pending change and must not be enabled with guessed email addresses.
