// Local stand-in for the deployed Apps Script web app, for trying the dashboard without a Google account.
//   node scripts/mock-sheet-server.mjs            (listens on http://127.0.0.1:8787, admin key "test-admin-key", token "test-token")
// Then in the browser console:  localStorage.setItem('u25.sheetUrl','http://127.0.0.1:8787'); localStorage.setItem('u25.sheetToken','test-token')
import http from 'node:http';
import { createSheetMock } from './sheet-mock.mjs';

// a few fake application form responses so the Applications page has something to show
const names = ['Tanvi Kulkarni', 'Aman Verma', 'Riya Choudhary', 'Sahil Desai', 'Lakshmi Pillai', 'Manav Bose'];
const responses = names.map((n, i) => ({ id: `resp${i + 1}`, at: new Date(Date.now() - i * 86400000).toISOString(), email: `${n.split(' ')[0].toLowerCase()}@example.com`, answers: { 'Full Name (as per your Aadhaar Card) 🙋‍♀️': n, 'College Name': ['Symbiosis', 'CBIT', 'JECRC', 'KC College', 'Christ University', 'LNMIIT'][i], 'City of your College': ['Pune', 'Hyderabad', 'Jaipur', 'Mumbai', 'Bengaluru', 'Jaipur'][i], 'Tell us what year do you study in?': '2nd year', 'Email Address📩': `${n.split(' ')[0].toLowerCase()}@example.com`, 'Contact Number': '+91 90000 5000' + i, 'Why do you want to be an Under25 Fellow?': 'I want to bring my campus together.' } }));
const mock = createSheetMock(undefined, { responses });
// test accounts (password for all: Test-pass-1234). The real backend has none until you create one with scripts/account.mjs.
[['u25-admin', 'admin', 'Under25 Team', 'Under25 HQ'], ['fellow-bnmit-01', 'fellow', 'Ananya Rao', 'BNMIT'], ['hoc-bnmit-01', 'hoc', 'Kabir Shetty', 'BNMIT'], ['hoo-bnmit-01', 'hoo', 'Meera Iyer', 'BNMIT'], ['core-bnmit-01', 'core', 'Rohan Das', 'BNMIT'], ['member-bnmit-01', 'community', 'Sana Khan', 'BNMIT']].forEach(([id, role, name, college]) => {
  mock.post({ action: 'adminAccount', key: 'test-admin-key', account: { id, role, name, college, city: 'Bengaluru', email: id + '@example.com', password: 'Test-pass-1234', team: role === 'core' ? 'Content' : '' } });
});
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (req.method !== 'POST') { res.writeHead(200, cors); return res.end(JSON.stringify(req.url === '/__sent' ? mock.sent : { ok: true, service: 'mock' })); }
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const out = mock.post(raw);
    console.log(new Date().toISOString().slice(11, 19), JSON.parse(raw || '{}').action, JSON.parse(raw || '{}').type || '', out.ok ? 'ok' : out.error);
    res.writeHead(200, cors);
    res.end(JSON.stringify(out));
  });
}).listen(8787, '127.0.0.1', () => console.log('mock sheet on http://127.0.0.1:8787'));
