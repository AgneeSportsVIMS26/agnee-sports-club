# AGNEE — VIMS Sports Club Website

A responsive, modern static website for AGNEE, the sports club of Venkateshwara Institute of Medical Sciences.

## What's included

- Responsive homepage with AGNEE branding
- About and club values
- Ten sports with category filters and search
- Events and announcements section
- Fixtures/results scoreboard placeholder
- Teams and committee placeholder
- Sports photo gallery
- Student interest/registration form
- Mobile navigation
- Custom AGNEE SVG logo

## Publish / update on GitHub Pages

1. Open the repository: https://github.com/AgneeSportsVIMS26/agnee-sports-club
2. Open the `agnee-sports-club` repository's **Code** tab.
3. Choose **Add file → Upload files**.
4. Extract this ZIP on your computer.
5. Open the extracted `AGNEE_VIMS_Upgraded_Website` folder.
6. Drag the contents of that folder (the `index.html`, `styles.css`, `script.js`, `README.md` and `assets` folder) into GitHub's upload area. Upload the files and the `assets` folder; do not upload only the ZIP.
7. Scroll down, choose **Commit changes**, and confirm.
8. Wait a few minutes, then refresh: https://agneesportsvims26.github.io/agnee-sports-club/

GitHub will replace files with matching names and add the new `assets` folder. Keep `index.html`, `styles.css`, `script.js`, and `assets` together in the repository root.

## IMPORTANT: configure the registration email

Open `script.js` and replace:

`REPLACE-WITH-OFFICIAL-EMAIL@example.com`

with the club's real official email address. Until this is configured, the form will not send or store registrations.

The form uses `mailto:`. It opens the visitor's email application with a draft; it does not save submissions to a database. To collect registrations online without relying on the visitor's email app, connect a form service or backend later.

## Before official launch

- Replace illustrative sports photos with approved VIMS / AGNEE photographs.
- Add verified event dates, fixtures, results and achievements.
- Add approved committee members, captains and contact details.
- Confirm institutional branding permission and official spelling.
- Add official social media links when available.

## Important limitations

This is a static website hosted on GitHub Pages. There is no admin dashboard, login, database, live score feed or automatic registration storage. Events, scores and team details are edited in the website files and republished through GitHub.
