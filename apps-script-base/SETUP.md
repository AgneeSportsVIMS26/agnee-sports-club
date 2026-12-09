# AGNEE BASE — deployment and security setup

This folder contains the Google Apps Script source for **THE ARCHITECT · BASE**. It is intentionally separate from the SYMPHYSIS'26 registration project.

## What this first implementation does

- One shared, neutral AGNEE Admin Portal with separate Standard Admin and Super Admin usernames/passwords.
- After email verification, Standard Admins see only the existing Website Editor launch screen; the Super Admin account is routed to the private approval dashboard. The Super Admin interface is not shown to Standard Admins.
- First-use one-time bootstrap to create the single Super Admin.
- Email verification code at every sign-in.
- Standard admins are routed to the existing Pages CMS visual editor. They do not see the private approval dashboard.
- Super Admin-only dashboard, audit, decision, and administrator-creation operations are enforced by backend role checks.
- Only the configured Super Admin can approve/reject and create standard admin accounts.
- Requests and decisions are recorded in a private Google Sheet.
- An approved full replacement for `data/site-content.json` dispatches the repository workflow `.github/workflows/agnee-base-approved-change.yml`. GitHub Actions creates the content branch and opens the pull request as the automation identity, allowing THE ARCHITECT to provide the human review. It does **not** bypass branch protection; the PR must pass required checks/review and be merged before GitHub Pages publishes.

## Create the separate Apps Script project

1. Sign in to the Google account that should own AGNEE BASE.
2. Open https://script.google.com/ and create a **new standalone project** named `AGNEE BASE`. Do not reuse the SYMPHYSIS'26 project.
3. Replace the default `Code.gs` with the contents of this folder's `Code.gs`.
4. Add an HTML file named exactly `Index` and paste this folder's `Index.html`.
5. In **Project Settings → Script Properties**, add:
   - `BASE_BOOTSTRAP_TOKEN` = a newly generated random one-time value (at least 32 random characters). Keep it private; do not put it in GitHub or send it in chat.
   - `BASE_GITHUB_TOKEN` = a fine-grained GitHub token with **Contents: Read and write** for only `AgneeSportsVIMS26/agnee-sports-club`.
   - `BASE_GITHUB_OWNER` = `AgneeSportsVIMS26`
   - `BASE_GITHUB_REPO` = `agnee-sports-club`
   - `BASE_GITHUB_BRANCH` = `main`
6. Run any function once from the editor to trigger Google authorization. Accept the required permissions for Sheets, email and external requests.
7. Deploy → New deployment → Web app. Execute as **Me**. Set access to **Anyone** (the portal itself enforces login and email verification). Copy the deployment URL.
8. Open that URL. Use the one-time bootstrap key to create THE ARCHITECT's unique username, recovery email and a strong password of at least 14 characters. The bootstrap key is consumed and deleted after setup.
9. Sign in and verify the emailed code. From BASE, create standard admin accounts with unique credentials and their own email addresses.

## Important security and publishing notes

- Never commit the GitHub token, bootstrap key, passwords, or Script Properties to the repository.
- Store the GitHub token only in Apps Script Script Properties. Restrict it to this repository and rotate it if exposed. It only triggers the repository-dispatch event; the GitHub Actions workflow uses its own limited token to create the PR as automation, so THE ARCHITECT can provide the human review.
- The first administrator created by bootstrap is the only Super Admin. The UI cannot create another Super Admin.
- Keep GitHub branch protection enabled. Approval in BASE only requests a PR through GitHub Actions; it does not merge or bypass GitHub protection. The workflow must first be merged to `main` before the dispatch endpoint can create future PRs.
- Apps Script cache sessions expire after six hours. Email verification codes expire after ten minutes.
- This is a first production foundation. Before wider staff rollout, test login, email delivery, request submission, PR creation, rejection, and branch-protection behavior with non-sensitive sample content.
- A request without a complete valid `data/site-content.json` object is a discussion/request record only and cannot be approved for publishing.

## Current integration boundary

The shared login and role-based routing are implemented in the Apps Script portal. Standard Admins are sent to Pages CMS after successful AGNEE credential and email verification. Pages CMS still performs its own GitHub authorization; AGNEE login does not silently sign a user into GitHub.

The public website's `admin.html` still needs the deployed Apps Script Web App URL added as its single Admin Portal destination. Do not invent or guess that URL: copy it from the Apps Script deployment and configure it in the website admin page before announcing the new login entry point.

The CMS-originated pull-request workflow and the private approval dashboard are not yet unified. The CMS workflow currently opens its own GitHub PRs. A later integration must make those CMS PRs visible to the Super Admin approval workflow and ensure they cannot bypass the chosen approval gate. Do not claim that CMS changes are already routed through the private dashboard.
