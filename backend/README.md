# Google Sheet backend

Every form on the dashboard (Need help?, event listings, executed-event reports, summit requests, insight forms, nominations,
sign-up requests, club page logins, Campus Agreement links, admin decisions…) is appended as a row to a Google Sheet, one tab per
form type. The admin pages read the rows back, so the admin team sees what people send from **any** browser or phone.

You need: a Google account. About 10 minutes. No server and no cost.

## Set up

1. **Create the sheet.** Go to https://sheets.new and name it `Under25 Dashboard`. Leave it empty.
2. **Add the script.** In the sheet: *Extensions > Apps Script*. Delete the sample code and paste the whole of
   [`backend/Code.gs`](Code.gs). Click *Save*.
3. **Set the keys.** In Apps Script: *Project Settings (gear icon) > Script properties > Add script property*:
   - `ADMIN_KEY`: a long passphrase only you know. It creates the first admin account (`scripts/account.mjs`) and is a fallback for reading the sheet.
   - `WRITE_TOKEN` (optional): any random string. If you set it, also set the same value as `SHEET_TOKEN` (step 5).
     This only blocks casual spam; it is visible in the site's code, so it is not a secret.
4. **Deploy it.** *Deploy > New deployment > type: Web app*.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click *Deploy*, allow the permissions, and copy the **Web app URL** (ends in `/exec`).
5. **Point the dashboard at it.**
   - Put the Web app URL and token in `.env` (`VITE_SHEET_URL`, `VITE_SHEET_TOKEN`) and push. The Pages workflow builds with it.
   - Or for local runs: copy `.env.example` to `.env.local`, fill the two values and run `npm run dev`.
6. **Check it.** Send a note from *Need help?*, then log in as admin, open *Care requests*, enter the admin key and press Connect.
   You should see the note, and a `help` tab should have appeared in your sheet.

If you change `Code.gs` later, use *Deploy > Manage deployments > Edit > New version* so the URL stays the same.

## What goes where

| Tab | Written when |
| --- | --- |
| `help` | Need help? note |
| `event-listing`, `event-decision` | Event listing form, admin approve or reject |
| `event-report` | Event marked executed (attendees, description, Drive link, Instagram link) |
| `summit-request` | Summit slot request |
| `insight` | Monthly insight form |
| `successor-nomination`, `club-award-nomination` | Nominations |
| `signup-request`, `signup-decision` | Sign-ups and the approvals made on them |
| `credentials` | Fellow's club page login (private: never shown outside the admin pages) |
| `campus-agreement`, `agreement-decision` | Campus Agreement Drive link and the decision |
| `application-decision` | Fellowship application decisions |
| `work-with-us` | Work with Under25 (preferred role, about, CV link) |
| `certificate-request`, `certificate-decision` | Certificate requests and the approvals made on them |
| `spotlight` | Admin Spotlight banners and Sessions (Zoom link). This tab is **public**: anyone with the site can read it |
| anything else | Suggestions, perform requests, challenge proofs, and so on |

CVs go to a private Drive folder called `Under25 CVs` (PDF or Word, up to 2.5 MB, 200 a day) and the row holds the link.
Fellowship applications are read straight from the application Google Form (set `APPLICATION_FORM_ID` in Script properties to change it;
the script owner must be able to open it). Photos are never sent. Teams share Drive links, and those links are in the rows.

## Accounts, sessions and emails

- Accounts live in a hidden `_accounts` tab (tabs starting with `_` are never readable through the API). Passwords are salted and
  hashed (500 rounds of SHA-256). A wrong password 8 times in 15 minutes locks that ID for a while.
- `login` returns a session token (`id|expiry|signature`, signed with an auto-created `SESSION_SECRET`, 30 days). Writes, uploads and
  admin reads need a session.
- `signup` is public. Community members get their ID and password by email straight away. Other roles wait in `signup-request`
  until the right person approves (`approvals`, `decideSignup`), using the same rules as the dashboard.
- `decideCert` approves a certificate request and emails the certificate as an HTML attachment.
- Emails go out through `MailApp` (daily caps in the script: 300 sign-ups, 400 mails, 200 uploads). If an email cannot be sent, no account is created.
- Create or reset an account: `ADMIN_KEY=... node scripts/account.mjs <id> <role> "<Name>" <email>` (prints a generated password).
- **After changing the code** and creating a new version, open the script editor, select `authorize` and press Run once. Google asks the
  owner to approve any new permission (the first time: sending mail). Until then the live endpoints fail with a permission error.

## What this does not do yet

- **Events listed by Fellows, tasks, RSVPs, campus agreements and the partner tag** are still stored per browser. They are written to
  the sheet for admins but do not change what other people see. Spotlight banners are shared through the public `spotlight` tab.
- The sheet is the database, so it suits a few thousand people, not many more. Move to a real database if it outgrows that.

## Security notes

- Anyone can submit a sign-up (the site is public). Rows are capped in size and formula-looking values are stored as text.
- `ADMIN_KEY` is a break-glass key. Keep it out of the repo. Admins normally read the sheet with their own login.
- The `credentials` tab holds club page passwords in plain text inside your Google account. Restrict who the sheet is shared with.
- The demo logins exist only in the local demo build. Earlier public builds contained old demo passwords, treat those as retired.

## Try it without Google

```bash
npm run mock-sheet     # fake backend on http://127.0.0.1:8787 (admin key: test-admin-key, token: test-token)
```
Then in the browser console on the dashboard:
`localStorage.setItem('u25.sheetUrl','http://127.0.0.1:8787'); localStorage.setItem('u25.sheetToken','test-token')`
