// On the public site the sample people, events, tasks, partners and records are removed so real data is never mixed with demo data.
// Imported first by main.jsx, before anything builds its initial state.
import { DEMO } from './demo';
import * as mock from './mock';

if (!DEMO) {
  [
    'PEOPLE', 'EVENTS', 'TASKS', 'APPLICATIONS', 'HEALTH', 'ALUMNI', 'TEAM_MEMBERS', 'UPDATES',
    'SEED_SIGNUPS', 'SEED_CRED', 'SEED_AGREEMENTS', 'SPOTLIGHT_SEED', 'PARTNERS', 'CAMPUS_FEED', 'RECENT_PHOTOS',
  ].forEach((k) => { mock[k].length = 0; });
  [mock.SEED_REPORTS, mock.PARTNER_LEADERS, mock.NOTIFICATIONS.extra].forEach((o) => Object.keys(o).forEach((k) => { delete o[k]; }));
  mock.NOTIFICATIONS.all.length = 0;
}
