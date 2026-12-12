# AGNEE — VIMS Official Sports Club

Public website: https://agneesportsvims26.github.io/agnee-sports-club/

## Visual website administration

The website now includes a visual editor configuration powered by [Pages CMS](https://pagescms.org/).

1. Open the hosted AGNEE BASE workspace: https://agneesportsvims26.github.io/agnee-sports-club/admin/ (the legacy `admin.html` route forwards here).
2. Sign in with GitHub.
3. Install/authorize the Pages CMS GitHub App for the AGNEE organization.
4. Select **agnee-sports-club** from the repository list.
5. Open **Website content** to edit homepage text, sports, events, scores, committee/team members and gallery.
6. Open the media library to upload approved photos. You can drag photos from your computer into the media pane or an image field.
7. Save. Pages CMS commits the update to GitHub; GitHub Pages publishes it after deployment completes.

The CMS edits the file `data/site-content.json`. Its fields are described in `.pages.yml`. Uploaded photos are stored in `assets/uploads/`.

## What is editable

- Homepage announcement, headline, intro and background photo
- About section copy
- Sports list, categories, photos and visibility
- Event announcements and dates
- Match fixtures and results
- Committee members, captains and profiles
- Gallery photos and captions

## Important operational notes

- The public website repository may remain public, but give write access only to trusted maintainers. Never put passwords, API keys, private student records or confidential information in this repository.
- Admin access is controlled by GitHub repository permissions. Do not share your GitHub password. Give write access only to trusted editors.
- Only upload photos that AGNEE/VIMS is authorised to publish, with the necessary consent.
- The participant portal at `registration/` is designed to use the Apps Script Web App for Basic Registration and Sports Registration. Basic registrations are stored in the `Registrations` tab; sports entries are stored separately in `Sports Registrations`, preserving the existing basic-registration records. The Apps Script project must be updated and redeployed separately from GitHub Pages before the sports form is live. Sports-registration email notifications are not enabled yet; do not claim that Sports Heads receive registration emails until their email IDs are configured and delivery is tested.
- No confirmed event, result, committee or captain data has been invented. Add only verified information.
- The public site uses GitHub Pages. A custom domain is not configured.

## Developer files

- `index.html` — public page
- `styles.css` — visual design and responsive layout
- `script.js` — navigation, search and content loading
- `data/site-content.json` — editable website content
- `.pages.yml` — visual editor configuration
- `admin.html` — administrator launch page
- `assets/agnee-logo.svg` — AGNEE logo used by the site

## Local content test

The site fetches `data/site-content.json` from the same project. Keep that file and the public page in the repository. When changing image paths manually, use paths relative to the repository root, such as `assets/uploads/team-photo.jpg`.


## AGNEE BASE rollout note

The GitHub Pages admin workspace requires the matching `Bridge.html` and updated `Code.gs` to be installed in the existing AGNEE BASE Apps Script project and redeployed as a new web-app version. See [the BASE setup guide](apps-script-base/SETUP.md). Until that one-time backend update and smoke test are complete, keep using the currently deployed admin entry point.
