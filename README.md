# Under25 Community Dashboard (Campus Fellowship 2026-27)

A role-based dashboard for the Under25 community. The site is static files (GitHub Pages) and talks to a Google Apps Script
backend that stores forms and accounts in a Google Sheet and sends the emails. See [`backend/README.md`](backend/README.md).

## Two builds

| Build | Where | What it is |
| --- | --- | --- |
| **Live** (`npm run build`, GitHub Pages) | https://arnavarora-alt.github.io/FellowshipDashboard/ | Real accounts, real emails. No demo logins, no sample people or events. |
| **Demo** (`npm run dev`, `npm run build:single`) | This PC only | Sample data and one demo login per role, nothing leaves the browser. |

`.env` holds the live backend URL and write token (committed on purpose, the token is only a spam guard). `.env.development` and
`.env.single` switch demo mode on (`VITE_DEMO=1`) and blank the backend. The demo logins live in `src/data/demo.js` and are removed
from the live bundle at build time. `Under25-Dashboard.html` (the one-file demo) is built on this PC and is not committed.

To try the live build locally against the fake backend: `npm run mock-sheet`, then
`VITE_DEMO=0 VITE_SHEET_URL=http://127.0.0.1:8787 VITE_SHEET_TOKEN=test-token npx vite`
(test accounts such as `fellow-bnmit-01`, password `Test-pass-1234`).

## Run and build

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # deployable site in dist/
npm run build:single   # one-file build in dist-single/index.html
npm test               # verifies roles, approvals, briefings, the colour palette and the sheet backend
npm run mock-sheet     # fake Google Sheet backend for trying it without a Google account
```

Hash routing and relative asset paths, so `dist/` works on GitHub Pages, Netlify, Vercel or any static host. A GitHub Actions
workflow (`.github/workflows/deploy.yml`) publishes to GitHub Pages on every push to `main`.

## One login, six experiences, plus sign-up

Log in with a user ID and password; the account decides the experience. Passwords are checked by the backend (salted and
hashed), and a signed session lasts 30 days. The first admin account is made with the break-glass key:

```bash
ADMIN_KEY=... node scripts/account.mjs u25-admin admin "Name" name@example.com
```

It prints a generated password once. The same command creates or resets any account (roles: admin, fellow, hoc, hoo, core, community).
The demo build also lists demo logins on the login page; those exist only in the demo build.

### Sign-up and approvals

New people give name, college, city, email and phone, and pick what they are joining as.

| Joining as | Approved by |
| --- | --- |
| Community member | Nobody. ID and password are issued straight away |
| Core team member | Head of Content (Content team) or Head of Operations (Operations team), or the Fellow, of the same college |
| Head of Content, Head of Operations | The Fellow of the same college |
| Fellow | The Under25 admin team |

On approval an ID and password are generated and emailed from the backend (Google `MailApp`, 400 mails a day). If the email cannot be
sent, no account is created. In the demo build there is no mail server, so emails land in the **Demo mailbox** (`#/mailbox`).

## First-login "agent select" entry

Every user's first login opens a Valorant-style sequence: role reveal (a Fellow's five roles are shown large), hold to lock in,
then a mission briefing. It can be replayed from the profile menu.

| Role | Sees first |
| --- | --- |
| Fellow | Playbook, Drills, Club page resources, List your on-ground event |
| Head of Content | Club page hygiene check, Content ideas bank, Team launch post task, one more upcoming task |
| Head of Operations | Event ideas, Event calendar, List your event |
| Core team | What's new, City meetup, First task |
| Community member | Community updates, Upcoming events, Opportunity to join the core team |
| Admin | Applications, Fellow health, Events to review, Full database |

## Home

Every Home opens with the greeting, then big colour **standing tiles** (a Fellow sees followers, core team built, events run and unlocks
earned, with progress and the current semester), then a **Spotlight** carousel of pinned banners (modelled on the Under25 app): next digital
sessions, upcoming community events, MVPs of the month (Instagram link), community standouts, challenge of the month. Admins manage
the banners under **Spotlight banners**. Below: stats, quick actions, tasks, coming up, what other campuses are hosting, Campus
Partners (tap one to meet its Fellow, Head of Content and Head of Operations), RSVP links to the Under25 app, photos from recent events that
open Instagram, and a coloured, clickable What's new.

## Events and forms

- **RSVPs.** On-ground events: only community members RSVP. Digital sessions (Weekly Hang Session, Draft Room, Townhall, Academy):
  everyone RSVPs on Google Calendar. City meetups: RSVP in the app.
- **Executed events.** Fellows and Heads of Operations mark an on-ground event executed with attendees, a description, a Drive
  link to all the photos, an Instagram post link and one small cover JPG. It only counts as executed once that report is filed.
- **No photo uploads.** Photos are not stored on the dashboard. Teams share Drive links (all collected in the admin *Drive links sheet*,
  CSV download) plus one limited-size JPG per event for Home. Fresh from campus tiles open the campus's Instagram post.
- **List an event** is an in-site form (page 1 mirrors the Under25 Google Form). Admin reviews it under *Events and RSVPs*; approving
  makes it live. Every form on the site shows under *Form submissions* with a CSV download (opens in Excel).
- Other in-site forms: Summit slot request (with a Drive link to auditorium photos), club page login (Fellow task, admin-only log), Campus Agreement
  (Drive link), monthly insight form (a mandatory task on the 25th for Fellows and Heads of Operations), successor nomination, Campus
  Awards nomination (opens in March).
- **Campus Agreement.** A Fellow uploads the signed agreement; on admin approval the college gets a **Campus Partner** tag shown to
  everyone, and the Fellow unlocks *Campus Partner next steps* (content to be announced).

Form definitions live in `src/data/forms.js`.

## Google Sheet backend

Every form is saved to a Google Sheet (one tab per form type) so admins receive them from any browser. The same script reads the
fellowship application Google Form into the admin *Applications* page, stores CVs from *Work with Under25* in a private Drive folder, and
serves the public `spotlight` tab so banners and Sessions (with a Zoom link) pinned by an admin show for everyone. Setup is in
[`backend/README.md`](backend/README.md); the live endpoint is configured in `.env`. Approvals, accounts, RSVPs and tasks are
still per browser (details in that README).

## Community extras

- **Work with Under25** (everyone except admin): preferred role, a short note and a CV (PDF or Word) or Drive link.
- **Certificates** (everyone): request one, an admin team member or Fellow approves it, then it is emailed (demo mailbox for now).
- **Perform and volunteer** for the core team and community. Community photos are used across Login, briefings and Home.

## Access rules

All routing and navigation come from one registry: [`src/data/features.js`](src/data/features.js).

- Assign task: Fellow, Head of Content, Head of Operations (and admin).
- Your team, Team structure, College journey, Milestones, Challenges, Need help: Fellow, Head of Content, Head of Operations, Core team.
- Fellow only: Playbook (PDF embedded), Drills (embedded), Campus Awards, Campus Agreement, Summit slot request, club recruitment, alumni of their own college.
- Admin sees every page plus the backend tools: full database (CSV), applications, events and RSVPs, form submissions, credentials log,
  campus agreements, spotlight banners, leadership directory, team calls, Fellow health, analytics, program calendar. `Ctrl K` searches everything.

## Design

Colours come only from the two PDFs: ink `#121A17`, yellow `#FFD12F`, orange `#FF5A00`, purple `#4D298E`, green `#085939`, plus their
tints (checked by `npm test`). Each role gets one accent. Type is Archivo (display) and Inter (body). Motion follows Emil Kowalski's
principles: ease-out curves, press feedback, springs only for decorative 3D tilt, and `prefers-reduced-motion` respected.

## Layout

```
src/data/        roles, access registry, forms, program content, demo data
src/store/       app state + localStorage persistence
src/lib/         approvals, tasks, image helpers
src/components/  shell, command palette, Spotlight, UI kit (tilt cards, forms, tables, charts)
src/pages/       Login, Signup, RoleIntro, Home and one module per area
backend/Code.gs      Google Apps Script that writes forms to a sheet
scripts/             verify.mjs (access, approvals, palette), test-sheet.mjs, mock sheet server
```
