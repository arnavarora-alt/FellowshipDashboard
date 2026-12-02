// Tests the Google Sheet backend (the real backend/Code.gs) against an in-memory fake of Google's services. Part of `npm test`.
import { createSheetMock } from './sheet-mock.mjs';

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error(`FAIL  ${msg}`); } else console.log(`ok    ${msg}`); };
const T = 'test-token';
const K = 'test-admin-key';

const m = createSheetMock();
const mkAccount = (account) => m.post({ action: 'adminAccount', key: K, account });
const login = (id, password) => m.post({ action: 'login', id, password });

// ---- accounts and sessions
ok(m.post({ action: 'adminAccount', key: 'wrong', account: { id: 'x-admin', role: 'admin', password: 'longpassword1', email: 'a@b.co' } }).ok === false, 'creating accounts needs the admin key');
ok(mkAccount({ id: 'short', role: 'admin', password: 'tiny', email: 'a@b.co' }).ok === false, 'short passwords are refused');
ok(mkAccount({ id: 'u25-admin', name: 'Arnav Arora', role: 'admin', college: 'Under25 HQ', password: 'Admin-pass-2026', email: 'arnav@under25.club' }).ok, 'the first admin account can be created with the admin key');
const hidden = m.tabs.get('_accounts');
ok(hidden && hidden[1].join('|').includes('Admin-pass-2026') === false && hidden[1][2].length === 64, 'passwords are stored hashed, never as text');
const a1 = login('U25-Admin', 'Admin-pass-2026');
ok(a1.ok && a1.user.role === 'admin' && a1.token.split('|').length === 3 && !('hash' in a1.user) && !('salt' in a1.user), 'login works (id is case-insensitive) and returns a token and the public profile only');
ok(login('u25-admin', 'nope').ok === false && login('ghost', 'x').error === login('u25-admin', 'nope').error, 'wrong password and unknown id give the same message');
for (let i = 0; i < 9; i++) login('u25-admin', 'bad' + i);
ok(/Too many/.test(login('u25-admin', 'Admin-pass-2026').error || ''), 'after repeated failures the account is locked for a while');

const m2 = createSheetMock();
const mk2 = (account) => m2.post({ action: 'adminAccount', key: K, account });
mk2({ id: 'u25-admin', name: 'Arnav Arora', role: 'admin', college: 'Under25 HQ', password: 'Admin-pass-2026', email: 'arnav@under25.club' });
const tok = (id, pw) => login2(id, pw).token;
const login2 = (id, password) => m2.post({ action: 'login', id, password });
const admin = tok('u25-admin', 'Admin-pass-2026');
ok(m2.post({ action: 'me', session: admin }).user.id === 'u25-admin', 'a session token identifies the user');
ok(m2.post({ action: 'me', session: admin.slice(0, -2) + 'zz' }).ok === false && m2.post({ action: 'me', session: 'x|1|y' }).ok === false, 'tampered or fake tokens are refused');

// ---- forms need a login, and identity comes from the session
ok(m2.post({ action: 'append', token: 'nope', session: admin, type: 'help', row: { a: 1 } }).ok === false, 'append without the write token is refused');
ok(m2.post({ action: 'append', token: T, type: 'help', row: { a: 1 } }).ok === false, 'append without a login is refused');
ok(m2.post('not json').ok === false, 'malformed requests are refused');
ok(m2.post({ action: 'append', token: T, session: admin, type: 'help', row: { id: 's1', topic: 'Event planning', text: 'How do I get a venue approved?', role: 'community', college: 'Forged' } }).ok, 'append creates the tab and a row');
const help = m2.tabs.get('help');
ok(help[1][help[0].indexOf('role')] === 'admin' && help[1][help[0].indexOf('college')] === 'Under25 HQ' && help[1][help[0].indexOf('userId')] === 'u25-admin', 'role, college and user id in a row come from the session, not from the browser');
m2.post({ action: 'append', token: T, session: admin, type: 'help', row: { id: 's2', topic: 'Other', email2: 'a@b.co' } });
ok(m2.tabs.get('help')[0].includes('email2') && m2.tabs.get('help')[2][m2.tabs.get('help')[0].indexOf('text')] === '', 'new fields add new columns and missing fields stay blank');
m2.post({ action: 'append', token: T, session: admin, type: 'insight', row: { note: '=HYPERLINK("http://evil","x")', other: '+1', plain: 'fine', obj: { a: 1 } } });
const ins = m2.tabs.get('insight');
ok(ins[1][0].startsWith("'=") && ins[1][1].startsWith("'+") && ins[1][2] === 'fine' && ins[1][3] === '{"a":1}', 'formula-looking values are forced to text and objects are stringified');
m2.post({ action: 'append', token: T, session: admin, type: 'big', row: { v: 'x'.repeat(60000) } });
ok(m2.tabs.get('big')[1][0].length <= 45000, 'oversized values are trimmed to fit a cell');
ok(m2.post({ action: 'append', token: T, session: admin, type: '../..', row: { a: 1 } }).ok === false && ![...m2.tabs.keys()].some((k) => k.includes('.') || k.includes('/')), 'tab names are sanitised');
ok(m2.post({ action: 'append', token: T, session: admin, type: '_accounts', row: { id: 'evil', hash: 'x' } }).ok === false && m2.tabs.get('_accounts').length === 2, 'nobody can write into the accounts tab through the form endpoint');

// ---- reading
ok(m2.post({ action: 'read', key: 'wrong' }).ok === false, 'read with the wrong admin key is refused');
const r = m2.post({ action: 'read', key: K, types: ['help', 'nothing'] });
ok(r.ok && r.tabs.help.length === 2 && r.tabs.help[0].topic === 'Event planning' && Array.isArray(r.tabs.nothing) && r.tabs.nothing.length === 0 && r.sheetUrl.includes('spreadsheets'), 'admin read returns rows as objects, empty tabs as [], and the sheet link');
const all = m2.post({ action: 'read', key: K });
ok(Object.keys(all.tabs).includes('insight') && Object.keys(all.tabs).includes('help') && !Object.keys(all.tabs).includes('_accounts'), 'reading everything never includes the accounts tab');
ok(m2.post({ action: 'read', key: K, types: ['_accounts'] }).ok === false, 'the accounts tab cannot be requested by name');
ok(m2.post({ action: 'read', session: admin, types: ['help'] }).ok && m2.post({ action: 'read', key: admin, types: ['help'] }).ok, 'a logged-in admin can read the sheet without the key');

// ---- sign-up, approvals, emails
const signup = (req) => m2.post({ action: 'signup', token: T, req });
ok(signup({ role: 'community', name: 'Sana Khan', email: 'sana@example.com', college: 'BNMIT', phone: '9' }).instant === true, 'a community member gets an account straight away');
ok(m2.sent.length === 1 && m2.sent[0].to === 'sana@example.com' && /User ID: member-bnmit-01/.test(m2.sent[0].body) && /Password: \S+@\d\d/.test(m2.sent[0].body), 'the ID and password are emailed to the person');
const pw = /Password: (\S+)/.exec(m2.sent[0].body)[1];
ok(login2('member-bnmit-01', pw).ok, 'the emailed password works');
ok(signup({ role: 'community', name: 'Sana Again', email: 'SANA@example.com', college: 'BNMIT' }).ok === false, 'one account per email');
ok(signup({ role: 'admin', name: 'Sneaky', email: 'x@example.com', college: 'BNMIT' }).ok === false && signup({ role: 'community', name: 'A', email: 'bad', college: 'X' }).ok === false, 'sign-up cannot ask for admin and needs a valid name and email');
ok(signup({ role: 'fellow', name: 'Ananya Rao', email: 'ananya@example.com', college: 'BNMIT', phone: '9' }).instant === false, 'a Fellow request waits for approval');
signup({ role: 'hoc', name: 'Kabir Shetty', email: 'kabir@example.com', college: 'BNMIT', phone: '9' });
signup({ role: 'core', name: 'Rohan Das', email: 'rohan@example.com', college: 'BNMIT', phone: '9', team: 'Operations' });
signup({ role: 'core', name: 'Other College', email: 'oc@example.com', college: 'CBIT', phone: '9', team: 'Content' });
const pend = m2.post({ action: 'approvals', session: admin });
ok(pend.signups.length === 4 && !('hash' in pend.signups[0]), 'admin sees all pending requests');
const fellowReq = pend.signups.find((s) => s.role === 'fellow');
ok(m2.post({ action: 'decideSignup', session: m2.post({ action: 'login', id: 'member-bnmit-01', password: pw }).token, id: fellowReq.id, decision: 'approved' }).ok === false, 'a community member cannot approve anyone');
const dec = m2.post({ action: 'decideSignup', session: admin, id: fellowReq.id, decision: 'approved' });
ok(dec.ok && m2.sent.some((s) => s.to === 'ananya@example.com' && /User ID: fellow-bnmit-01/.test(s.body)), 'admin approves a Fellow and the login is emailed');
ok(m2.post({ action: 'decideSignup', session: admin, id: fellowReq.id, decision: 'approved' }).ok === false, 'a request cannot be decided twice');
const fpw = /Password: (\S+)/.exec(m2.sent.find((s) => s.to === 'ananya@example.com' && /User ID/.test(s.body)).body)[1];
const fellow = login2('fellow-bnmit-01', fpw).token;
const fp = m2.post({ action: 'approvals', session: fellow });
ok(fp.signups.length === 2 && fp.signups.every((s) => s.college === 'BNMIT' && ['hoc', 'hoo', 'core'].includes(s.role)), 'a Fellow sees only HoC, HoO and core requests from their own college');
const hocReq = fp.signups.find((s) => s.role === 'hoc');
ok(m2.post({ action: 'decideSignup', session: fellow, id: hocReq.id, decision: 'declined' }).ok && m2.sent.some((s) => s.to === 'kabir@example.com' && /cannot approve/.test(s.body)), 'a Fellow declines a request and the person is told');
const other = pend.signups.find((s) => s.email === 'oc@example.com');
ok(m2.post({ action: 'decideSignup', session: fellow, id: other.id, decision: 'approved' }).ok === false, 'a Fellow cannot approve someone from another college');
const coreReq = fp.signups.find((s) => s.role === 'core');
ok(m2.post({ action: 'decideSignup', session: fellow, id: coreReq.id, decision: 'approved' }).ok, 'a Fellow approves a core team member from their college');
ok(m2.tabs.get('signup-decision').length === 4, 'every decision is logged in the sheet');
ok(m2.post({ action: 'approvals', session: 'bad' }).ok === false, 'approvals need a login');

// ---- certificates
const req = (s, type) => m2.post({ action: 'append', token: T, session: s, type: 'certificate-request', row: { id: 'cr-' + type, at: '2026-12-02', type, name: 'Forged Name', email: 'forged@example.com' } });
const memberTok = m2.post({ action: 'login', id: 'member-bnmit-01', password: pw }).token;
ok(req(memberTok, 'Volunteer').ok, 'a member requests a certificate');
const cert = m2.tabs.get('certificate-request');
ok(cert[1][cert[0].indexOf('name')] === 'Sana Khan' && cert[1][cert[0].indexOf('email')] === 'sana@example.com', 'the certificate goes to the account email, not what the browser sent');
const cp = m2.post({ action: 'approvals', session: fellow });
ok(cp.certs.length === 1 && cp.certs[0].type === 'Volunteer', 'the Fellow of that college sees the request');
ok(m2.post({ action: 'decideCert', session: memberTok, id: 'cr-Volunteer', status: 'approved', svg: '<svg></svg>' }).ok === false, 'a member cannot approve a certificate');
ok(m2.post({ action: 'decideCert', session: fellow, id: 'cr-Volunteer', status: 'approved', svg: '<svg><script>alert(1)</script></svg>' }).ok === false, 'scripts inside a certificate are refused');
const before = m2.sent.length;
ok(m2.post({ action: 'decideCert', session: fellow, id: 'cr-Volunteer', status: 'approved', svg: '<svg xmlns="http://www.w3.org/2000/svg"><text>Sana</text></svg>' }).ok, 'the Fellow approves it');
const mail = m2.sent[before];
ok(mail && mail.to === 'sana@example.com' && /certificate/i.test(mail.subject) && mail.attachments.length === 1 && mail.attachments[0].name.endsWith('.html'), 'the certificate is emailed as an attachment');
ok(m2.post({ action: 'decideCert', session: fellow, id: 'cr-Volunteer', status: 'approved', svg: '<svg></svg>' }).ok === false, 'a certificate cannot be decided twice');

// ---- emails failing must not create ghost accounts
const down = createSheetMock(undefined, { failMail: true });
down.post({ action: 'adminAccount', key: K, account: { id: 'u25-admin', role: 'admin', password: 'Admin-pass-2026', email: 'a@b.co' } });
ok(down.post({ action: 'signup', token: T, req: { role: 'community', name: 'No Mail', email: 'nm@example.com', college: 'X' } }).ok === false && down.tabs.get('_accounts').length === 2, 'if the email cannot be sent, no account is created');

// ---- public data, upload, application form
const m3 = createSheetMock(undefined, { responses: [{ id: 'r1', at: '2026-11-01T10:00:00Z', email: 'a@b.co', answers: { 'Full Name': 'Tanvi K', 'College Name': 'Symbiosis', 'Why do you want to be an Under25 Fellow?': 'I host events' } }] });
m3.post({ action: 'adminAccount', key: K, account: { id: 'u25-admin', role: 'admin', password: 'Admin-pass-2026', email: 'a@b.co' } });
const s3 = m3.post({ action: 'login', id: 'u25-admin', password: 'Admin-pass-2026' }).token;
m3.post({ action: 'append', token: T, session: s3, type: 'spotlight', row: { id: 'sp1', title: 'Weekly Hang', zoom: 'https://zoom.us/j/1' } });
m3.post({ action: 'append', token: T, session: s3, type: 'help', row: { id: 'h1' } });
const pub = m3.post({ action: 'public' });
ok(pub.ok && pub.tabs.spotlight.length === 1 && !pub.tabs.help && pub.stats.people === 0, 'public read returns only the banner tab and head counts, no key needed');
const pdf = Buffer.from('%PDF-1.4 hello').toString('base64');
const up = m3.post({ action: 'upload', token: T, session: s3, name: 'My CV.pdf', mime: 'application/pdf', data: pdf });
ok(up.ok && up.url.includes('drive.google.com') && m3.files[0].name.endsWith('My CV.pdf'), 'a PDF upload is saved to Drive and its link returned');
ok(m3.post({ action: 'upload', token: T, session: s3, name: 'virus.exe', data: pdf }).ok === false, 'non PDF or Word uploads are refused');
ok(m3.post({ action: 'upload', token: 'bad', session: s3, name: 'a.pdf', data: pdf }).ok === false && m3.post({ action: 'upload', token: T, name: 'a.pdf', data: pdf }).ok === false, 'uploads need the write token and a login');
ok(m3.post({ action: 'upload', token: T, session: s3, name: 'big.pdf', data: Buffer.alloc(3_000_000).toString('base64') }).ok === false, 'oversized uploads are refused');
ok(m3.post({ action: 'applications', key: 'nope' }).ok === false, 'application responses need the admin key or an admin login');
const apps = m3.post({ action: 'applications', session: s3 });
ok(apps.ok && apps.total === 1 && apps.responses[0].answers['Full Name'] === 'Tanvi K' && apps.responses[0].id === 'r1', 'application responses are returned as question and answer pairs');

const open = createSheetMock({ ADMIN_KEY: 'k' });
open.post({ action: 'adminAccount', key: 'k', account: { id: 'abc-admin', role: 'admin', password: 'Admin-pass-2026', email: 'a@b.co' } });
ok(open.post({ action: 'append', session: open.post({ action: 'login', id: 'abc-admin', password: 'Admin-pass-2026' }).token, type: 'x', row: { a: 1 } }).ok, 'with no WRITE_TOKEN configured, logged-in appends are accepted');
ok(createSheetMock({}).post({ action: 'read', key: '' }).ok === false, 'with no ADMIN_KEY configured, nothing can be read');

console.log(failed ? `\n${failed} sheet check(s) failed` : '\nSheet backend checks passed');
process.exit(failed ? 1 : 0);
