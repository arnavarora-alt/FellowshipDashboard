// Sends every form to the Google Sheet backend and lets admins read it back.
// Rows that fail to send (offline, script down) wait in a local queue and are retried.
import { SHEET_URL, SHEET_TOKEN } from '../data/links';

const QUEUE = 'u25.sheetQueue';
const store = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };

export const sheetUrl = () => SHEET_URL || store('u25.sheetUrl');
const token = () => SHEET_TOKEN || store('u25.sheetToken');
export const sheetOn = () => !!sheetUrl();

// The logged-in session token (issued by the script at login). Sent with every write so rows carry the real user, role and college.
export const session = {
  get: () => store('u25.session'),
  set: (t) => { try { localStorage.setItem('u25.session', t); } catch { /* ignore */ } },
  clear: () => { try { localStorage.removeItem('u25.session'); } catch { /* ignore */ } },
};

// One call to the script. Resolves with the parsed reply or throws with the script's error message.
export async function api(action, body = {}, { withToken = true } = {}) {
  let res;
  try {
    res = await fetch(sheetUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: withToken ? token() : undefined, session: session.get(), ...body }) });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  let j;
  try { j = await res.json(); } catch { throw new Error('The server sent an unexpected reply. Try again in a moment.'); }
  if (!j.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}

// Flat, sheet-friendly row: arrays joined, big blobs (photos) dropped.
export const flatRow = (o = {}, keepPhoto = false) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => {
  if (keepPhoto && k === 'photo' && typeof v === 'string' && v.length < 44000) return [k, v];
  if (Array.isArray(v)) return [k, v.filter((x) => typeof x !== 'string' || !x.startsWith('data:')).join(', ')];
  if (typeof v === 'string' && v.startsWith('data:')) return [k, '[photo kept in the dashboard]'];
  if (v && typeof v === 'object') return [k, JSON.stringify(v)];
  return [k, v];
}));

const readQueue = () => { try { return JSON.parse(store(QUEUE) || '[]'); } catch { return []; } };
const writeQueue = (q) => { try { localStorage.setItem(QUEUE, JSON.stringify(q.slice(-200))); } catch { /* ignore */ } };

async function send(item) {
  const res = await fetch(sheetUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'append', token: token(), session: session.get(), type: item.type, row: item.row }) });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Rejected');
}

export async function flushQueue() {
  if (!sheetOn()) return;
  const q = readQueue();
  if (!q.length) return;
  const left = [];
  for (const item of q) {
    try { await send(item); } catch { left.push(item); }
  }
  writeQueue(left);
}

// Fire and forget. Never throws, never blocks the form.
export function pushRow(type, row) {
  if (!sheetOn()) return;
  const item = { type, row: flatRow(row, type === 'spotlight') };
  send(item).catch(() => writeQueue([...readQueue(), item]));
}

export async function readSheet(key, types) {
  const res = await fetch(sheetUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'read', key, session: session.get(), types }) });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Could not read the sheet');
  // the script prefixes formula-looking text with an apostrophe; Sheets hides it, so hide it here too
  const unquote = (v) => (typeof v === 'string' && /^'[=+-@]/.test(v) ? v.slice(1) : v);
  Object.values(j.tabs || {}).forEach((rows) => rows.forEach((r) => Object.keys(r).forEach((k) => { r[k] = unquote(r[k]); })));
  return j;
}

export const adminKey = {
  get: () => { try { return sessionStorage.getItem('u25.adminKey') || session.get(); } catch { return session.get(); } },
  set: (k) => { try { sessionStorage.setItem('u25.adminKey', k); } catch { /* ignore */ } },
  clear: () => { try { sessionStorage.removeItem('u25.adminKey'); } catch { /* ignore */ } },
};

// Uploads a CV (or other small document) through the sheet backend into the owner's Drive and returns its link.
export async function uploadFile(file) {
  const data = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('That file could not be read.'));
    r.readAsDataURL(file);
  });
  const res = await fetch(sheetUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'upload', token: token(), session: session.get(), name: file.name, mime: file.type, data }) });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Upload failed');
  return j.url;
}

// Fellowship application form responses (read through the script with the admin key).
export async function readApplications(key) {
  const res = await fetch(sheetUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'applications', key, session: session.get() }) });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Could not read the applications');
  return j;
}

// Public, non-sensitive tabs (Spotlight banners). No key needed.
export async function readPublic() {
  const res = await fetch(sheetUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'public' }) });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Could not read the banners');
  return j.tabs || {};
}
