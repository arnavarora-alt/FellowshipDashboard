// Tests the Google Sheet backend protocol against the in-memory mock. Part of `npm test`.
import { createSheetMock } from './sheet-mock.mjs';

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error(`FAIL  ${msg}`); } else console.log(`ok    ${msg}`); };
const m = createSheetMock();
const T = 'test-token';
const K = 'test-admin-key';

ok(m.post({ action: 'append', token: 'nope', type: 'help', row: { a: 1 } }).ok === false, 'append without the write token is refused');
ok(m.post('not json').ok === false, 'malformed requests are refused');
ok(m.post({ action: 'append', token: T, type: 'help', row: { id: 's1', topic: 'Event planning', text: 'How do I get a venue approved?', name: 'Ananya Rao' } }).ok, 'append creates the tab and a row');
ok(m.tabs.get('help')[0].join() === 'id,topic,text,name' && m.tabs.get('help')[1].join('|') === 's1|Event planning|How do I get a venue approved?|Ananya Rao', 'header row and data row are written');
m.post({ action: 'append', token: T, type: 'help', row: { id: 's2', topic: 'Other', email: 'a@b.co' } });
ok(m.tabs.get('help')[0].includes('email') && m.tabs.get('help')[2][m.tabs.get('help')[0].indexOf('email')] === 'a@b.co', 'new fields add new columns');
ok(m.tabs.get('help')[2][m.tabs.get('help')[0].indexOf('text')] === '', 'missing fields stay blank');
m.post({ action: 'append', token: T, type: 'insight', row: { note: '=HYPERLINK("http://evil","x")', other: '+1', plain: 'fine', obj: { a: 1 } } });
const ins = m.tabs.get('insight');
ok(ins[1][0].startsWith("'=") && ins[1][1].startsWith("'+") && ins[1][2] === 'fine' && ins[1][3] === '{"a":1}', 'formula-looking values are forced to text and objects are stringified');
m.post({ action: 'append', token: T, type: 'big', row: { v: 'x'.repeat(60000) } });
ok(m.tabs.get('big')[1][0].length <= 45000, 'oversized values are trimmed to fit a cell');
ok(m.post({ action: 'append', token: T, type: '../..', row: { a: 1 } }).ok === false && ![...m.tabs.keys()].some((k) => k.includes('.') || k.includes('/')), 'tab names are sanitised');

ok(m.post({ action: 'read', key: 'wrong' }).ok === false, 'read with the wrong admin key is refused');
const r = m.post({ action: 'read', key: K, types: ['help', 'nothing'] });
ok(r.ok && r.tabs.help.length === 2 && r.tabs.help[0].topic === 'Event planning' && Array.isArray(r.tabs.nothing) && r.tabs.nothing.length === 0 && r.sheetUrl.includes('spreadsheets'), 'admin read returns rows as objects, empty tabs as [], and the sheet link');
const all = m.post({ action: 'read', key: K });
ok(Object.keys(all.tabs).includes('insight') && Object.keys(all.tabs).includes('help'), 'reading with no list returns every tab');

const open = createSheetMock({ ADMIN_KEY: 'k' });
ok(open.post({ action: 'append', type: 'x', row: { a: 1 } }).ok, 'with no WRITE_TOKEN configured, appends are accepted');
ok(createSheetMock({}).post({ action: 'read', key: '' }).ok === false, 'with no ADMIN_KEY configured, nothing can be read');

// ---- public banners, CV upload, application form
const m2 = createSheetMock(undefined, { responses: [{ id: 'r1', at: '2026-11-01T10:00:00Z', email: 'a@b.co', answers: { 'Full Name': 'Tanvi K', 'College Name': 'Symbiosis', 'Why do you want to be an Under25 Fellow?': 'I host events' } }] });
m2.post({ action: 'append', token: T, type: 'spotlight', row: { id: 'sp1', title: 'Weekly Hang', zoom: 'https://zoom.us/j/1' } });
m2.post({ action: 'append', token: T, type: 'help', row: { id: 'h1' } });
const pub = m2.post({ action: 'public' });
ok(pub.ok && pub.tabs.spotlight.length === 1 && !pub.tabs.help, 'public read returns only the banner tab, no key needed');
const pdf = Buffer.from('%PDF-1.4 hello').toString('base64');
const up = m2.post({ action: 'upload', token: T, name: 'My CV.pdf', mime: 'application/pdf', data: pdf });
ok(up.ok && up.url.includes('drive.google.com') && m2.files[0].name.endsWith('My CV.pdf'), 'a PDF upload is saved to Drive and its link returned');
ok(m2.post({ action: 'upload', token: T, name: 'virus.exe', data: pdf }).ok === false, 'non PDF or Word uploads are refused');
ok(m2.post({ action: 'upload', token: 'bad', name: 'a.pdf', data: pdf }).ok === false, 'uploads need the write token');
ok(m2.post({ action: 'upload', token: T, name: 'big.pdf', data: Buffer.alloc(3_000_000).toString('base64') }).ok === false, 'oversized uploads are refused');
ok(m2.post({ action: 'applications', key: 'nope' }).ok === false, 'application responses need the admin key');
const apps = m2.post({ action: 'applications', key: K });
ok(apps.ok && apps.total === 1 && apps.responses[0].answers['Full Name'] === 'Tanvi K' && apps.responses[0].id === 'r1', 'application responses are returned as question and answer pairs');

console.log(failed ? `\n${failed} sheet check(s) failed` : '\nSheet backend checks passed');
process.exit(failed ? 1 : 0);
