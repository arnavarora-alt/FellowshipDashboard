/**
 * Under25 Community Dashboard: Google Sheet backend (Google Apps Script).
 *
 * - Every form on the dashboard is appended as a row to a tab of this spreadsheet (one tab per form type).
 * - Accounts live in a hidden tab (_accounts). Passwords are stored salted and hashed. Logins return a signed session token.
 * - Approvals (sign-ups, certificates) are decided here, and the emails (ID and password, certificate) are sent from here.
 * - Admins read the sheet with a session of an admin account, or with the ADMIN_KEY. Setup steps are in backend/README.md.
 *
 * Script properties (Project Settings > Script properties):
 *   ADMIN_KEY    required. Break-glass passphrase: creates the first admin account and reads the sheet without a login.
 *   WRITE_TOKEN  optional. If set, it must match SHEET_TOKEN in the dashboard (a light spam guard, not a secret).
 *   APPLICATION_FORM_ID  optional. The Google Form that fellowship applications come in through
 *                (defaults to the 2026-27 application form). The script's owner must be able to open it.
 *   SESSION_SECRET  created automatically on first login.
 */

var MAX_CELL = 45000; // Google Sheets allows 50,000 characters per cell
var MAX_COLS = 60;
var MAX_ROWS_READ = 3000;
var PUBLIC_TABS = ['spotlight']; // tabs anyone can read (banners shown on Home)
var DEFAULT_APPLICATION_FORM_ID = '1DQkxtdZwKscgd81pznLy1uQA_16PEKO0fUuuXxOfBmg';
var CV_FOLDER = 'Under25 CVs';
var MAX_UPLOAD_BYTES = 2500000;
var MAX_UPLOADS_PER_DAY = 200;
var UPLOAD_TYPES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

var SITE_URL = 'https://arnavarora-alt.github.io/FellowshipDashboard/';
var ACCOUNTS_TAB = '_accounts';
var ACCOUNT_COLS = ['id', 'salt', 'hash', 'name', 'role', 'college', 'city', 'email', 'phone', 'team', 'joined'];
var ROLES = ['admin', 'fellow', 'hoc', 'hoo', 'core', 'community'];
var ID_PREFIX = { fellow: 'fellow', hoc: 'hoc', hoo: 'hoo', core: 'core', community: 'member', admin: 'admin' };
var SESSION_DAYS = 30;
var MAX_LOGIN_FAILS = 8;
var MAX_SIGNUPS_PER_DAY = 300;
var MAX_MAILS_PER_DAY = 400;

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_({ ok: true, service: 'under25-dashboard-sheet' });
}

function fail_(msg) {
  return json_({ ok: false, error: msg });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return fail_('Bad request');
  }
  var props = PropertiesService.getScriptProperties();
  try {
    var act = body.action;
    if (act === 'public') {
      return json_({ ok: true, tabs: readTabs_(PUBLIC_TABS), stats: stats_() });
    }
    if (act === 'login') return login_(body);
    if (act === 'signup') {
      if (!tokenOk_(body, props)) return fail_('Forbidden');
      return signup_(body, props);
    }
    if (act === 'me') {
      var who = userFromSession_(body.session);
      return who ? json_({ ok: true, user: publicUser_(who) }) : fail_('Session expired. Log in again.');
    }
    if (act === 'append') {
      if (!tokenOk_(body, props)) return fail_('Forbidden');
      var me = userFromSession_(body.session);
      if (!me) return fail_('Session expired. Log in again.');
      var row = body.row || {};
      row.userId = me.id;
      row.role = me.role;
      row.college = me.college;
      if (body.type === 'certificate-request') { row.name = me.name; row.email = me.email; }
      appendRow_(body.type, row);
      return json_({ ok: true });
    }
    if (act === 'upload') {
      if (!tokenOk_(body, props)) return fail_('Forbidden');
      if (!userFromSession_(body.session)) return fail_('Session expired. Log in again.');
      return json_({ ok: true, url: upload_(body, props) });
    }
    if (act === 'applications') {
      if (!isAdmin_(body, props)) return fail_('Wrong admin key');
      return json_(Object.assign({ ok: true }, readApplications_(props)));
    }
    if (act === 'read') {
      if (!isAdmin_(body, props)) return fail_('Wrong admin key');
      return json_({ ok: true, sheetUrl: SpreadsheetApp.getActive().getUrl(), tabs: readTabs_(body.types) });
    }
    if (act === 'myCerts') {
      var mc = requireUser_(body);
      var decided = ids_('certificate-decision');
      var mine = rowsOf_('certificate-request').filter(function (r) { return r.userId === mc.id; }).map(function (r) {
        return { id: r.id, type: r.type, at: r.at, details: r.details, status: decided[r.id] ? decided[r.id].status : 'pending', by: decided[r.id] ? decided[r.id].by : '' };
      });
      return json_({ ok: true, requests: mine });
    }
    if (act === 'approvals') return approvals_(body);
    if (act === 'decideSignup') return decideSignup_(body);
    if (act === 'decideCert') return decideCert_(body, props);
    if (act === 'adminAccount') {
      if (!isAdmin_(body, props)) return fail_('Wrong admin key');
      return adminAccount_(body);
    }
    return fail_('Unknown action');
  } catch (err2) {
    return fail_(String(err2 && err2.message ? err2.message : err2));
  }
}

function tokenOk_(body, props) {
  var token = props.getProperty('WRITE_TOKEN');
  return !token || body.token === token;
}

// ---------------------------------------------------------------- cells and tabs

// Values that start with = + - @ would be run as formulas by Sheets. Force them to plain text.
function safe_(v) {
  var s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s.length > MAX_CELL ? s.slice(0, MAX_CELL) : s;
}

function cleanTab_(name) {
  var t = String(name || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (!t) throw new Error('Missing type');
  if (t.charAt(0) === '_') throw new Error('Reserved tab name');
  return t;
}

function appendRow_(type, row) {
  var tab = cleanTab_(type);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = SpreadsheetApp.getActive();
    var sheet = ss.getSheetByName(tab) || ss.insertSheet(tab);
    var clean = {};
    Object.keys(row).slice(0, MAX_COLS).forEach(function (k) {
      var v = row[k];
      if (v === null || v === undefined) v = '';
      if (typeof v === 'object') v = JSON.stringify(v);
      clean[String(k).slice(0, 40)] = safe_(v);
    });
    var header = sheet.getLastColumn() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
    var missing = Object.keys(clean).filter(function (k) { return header.indexOf(k) < 0; });
    if (missing.length) {
      header = header.concat(missing);
      sheet.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    sheet.appendRow(header.map(function (h) { return clean[h] !== undefined ? clean[h] : ''; }));
  } finally {
    lock.releaseLock();
  }
}

function rowsOf_(name) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues();
  var header = values[0];
  return values.slice(1).slice(-MAX_ROWS_READ).map(function (r) {
    var o = {};
    header.forEach(function (h, i) { o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]; });
    return o;
  });
}

function readTabs_(types) {
  var ss = SpreadsheetApp.getActive();
  var out = {};
  var wanted = types && types.length
    ? types.map(cleanTab_)
    : ss.getSheets().map(function (s) { return s.getName(); }).filter(function (n) { return n.charAt(0) !== '_'; });
  wanted.forEach(function (name) { out[name] = rowsOf_(name); });
  return out;
}

// ---------------------------------------------------------------- crypto, sessions

function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join('');
}

function sha_(s) {
  return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}

function hashPw_(salt, pw) {
  var h = salt + ':' + pw;
  for (var i = 0; i < 500; i++) h = sha_(h + salt);
  return h;
}

function secret_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('SESSION_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', s);
  }
  return s;
}

function sign_(msg) {
  return hex_(Utilities.computeHmacSha256Signature(msg, secret_()));
}

function makeToken_(id) {
  var exp = Date.now() + SESSION_DAYS * 86400000;
  var p = id + '|' + exp;
  return p + '|' + sign_(p);
}

function userFromSession_(token) {
  if (!token || typeof token !== 'string') return null;
  var parts = token.split('|');
  if (parts.length !== 3) return null;
  if (sign_(parts[0] + '|' + parts[1]) !== parts[2]) return null;
  if (Number(parts[1]) < Date.now()) return null;
  return findAccount_(parts[0]);
}

function requireUser_(body) {
  var u = userFromSession_(body.session);
  if (!u) throw new Error('Session expired. Log in again.');
  return u;
}

function isAdmin_(body, props) {
  var key = props.getProperty('ADMIN_KEY');
  if (key && body.key === key) return true;
  var u = userFromSession_(body.session) || userFromSession_(body.key);
  return !!(u && u.role === 'admin');
}

// ---------------------------------------------------------------- accounts

function accountsSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(ACCOUNTS_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(ACCOUNTS_TAB);
    sheet.getRange(1, 1, 1, ACCOUNT_COLS.length).setValues([ACCOUNT_COLS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    if (sheet.hideSheet) sheet.hideSheet();
  }
  return sheet;
}

function allAccounts_() {
  var sheet = accountsSheet_();
  if (sheet.getLastRow() < 2) return [];
  var vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, ACCOUNT_COLS.length).getValues();
  return vals.map(function (r, i) {
    var o = { _row: i + 2 };
    ACCOUNT_COLS.forEach(function (c, j) { o[c] = r[j] instanceof Date ? r[j].toISOString() : String(r[j]); });
    return o;
  });
}

function findAccount_(id) {
  var want = String(id || '').trim().toLowerCase();
  if (!want) return null;
  var list = allAccounts_();
  for (var i = 0; i < list.length; i++) if (list[i].id.toLowerCase() === want) return list[i];
  return null;
}

function publicUser_(a) {
  return { id: a.id, name: a.name, role: a.role, college: a.college, city: a.city, email: a.email, phone: a.phone, team: a.team, joined: a.joined };
}

function stats_() {
  var list = allAccounts_().filter(function (a) { return a.role !== 'admin'; });
  var colleges = {};
  list.forEach(function (a) { if (a.college) colleges[a.college.toLowerCase()] = 1; });
  return { people: list.length, colleges: Object.keys(colleges).length, fellows: list.filter(function (a) { return a.role === 'fellow'; }).length };
}

function newPassword_() {
  var chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  var seed = Utilities.getUuid().replace(/-/g, '');
  var out = '';
  for (var i = 0; i < 8; i++) out += chars.charAt((parseInt(seed.substr(i * 2, 2), 16) + Math.floor(Math.random() * 256)) % chars.length);
  return out.charAt(0).toUpperCase() + out.slice(1) + '@' + (10 + Math.floor(Math.random() * 89));
}

function slug_(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 8) || 'u25';
}

function saveAccount_(a, password) {
  var salt = Utilities.getUuid();
  var rec = { id: a.id, salt: salt, hash: hashPw_(salt, password), name: a.name, role: a.role, college: a.college || '', city: a.city || '', email: a.email, phone: a.phone || '', team: a.team || '', joined: new Date().toISOString() };
  var sheet = accountsSheet_();
  var line = ACCOUNT_COLS.map(function (c) { return safe_(rec[c]); });
  var existing = findAccount_(a.id);
  if (existing) sheet.getRange(existing._row, 1, 1, ACCOUNT_COLS.length).setValues([line]);
  else sheet.appendRow(line);
  return rec;
}

function login_(body) {
  var id = String(body.id || '').trim().toLowerCase();
  var cache = CacheService.getScriptCache();
  var failKey = 'lf:' + id.slice(0, 80);
  var fails = Number(cache.get(failKey) || 0);
  if (fails >= MAX_LOGIN_FAILS) return fail_('Too many attempts. Try again in 15 minutes.');
  var a = id ? findAccount_(id) : null;
  if (!a || a.hash !== hashPw_(a.salt, String(body.password || ''))) {
    cache.put(failKey, String(fails + 1), 900);
    return fail_('That ID and password do not match.');
  }
  cache.remove(failKey);
  return json_({ ok: true, token: makeToken_(a.id), user: publicUser_(a) });
}

// ---------------------------------------------------------------- email

function sendMail_(to, subject, text, attachments) {
  var props = PropertiesService.getScriptProperties();
  var day = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd');
  var key = 'MAILS_' + day;
  var n = Number(props.getProperty(key) || 0);
  if (n >= MAX_MAILS_PER_DAY) throw new Error('Email limit reached for today. Try again tomorrow.');
  props.setProperty(key, String(n + 1));
  var opts = { to: to, subject: subject, body: text, name: 'Under25' };
  if (attachments && attachments.length) opts.attachments = attachments;
  MailApp.sendEmail(opts);
}

function first_(name) {
  return String(name || '').split(' ')[0] || 'there';
}

function credentialsMail_(acct, password) {
  return 'Hi ' + first_(acct.name) + ',\n\nYour Under25 Community Dashboard account is ready.\n\nUser ID: ' + acct.id + '\nPassword: ' + password +
    '\n\nLog in at ' + SITE_URL + ' and you will start with a short role briefing.\n\nSafe, Seen and Celebrated,\nTeam Under25';
}

// Creates the account and emails the ID and password. The password is never sent back to the caller.
function createAccountAndMail_(req) {
  var base = (ID_PREFIX[req.role] || 'u25') + '-' + slug_(req.college);
  var n = allAccounts_().filter(function (a) { return a.id.indexOf(base) === 0; }).length + 1;
  var id = base + '-' + ('0' + n).slice(-2);
  var pw = newPassword_();
  var acct = { id: id, name: req.name, role: req.role, college: req.college, city: req.city, email: req.email, phone: req.phone, team: req.team };
  sendMail_(req.email, 'Welcome to the Under25 community: your ID and password', credentialsMail_(acct, pw));
  saveAccount_(acct, pw);
  return acct;
}

// ---------------------------------------------------------------- sign-up and approvals

var EMAIL_RE = /^\S+@\S+\.\S+$/;

function signup_(body, props) {
  var req = body.req || {};
  var role = String(req.role || '');
  if (['fellow', 'hoc', 'hoo', 'core', 'community'].indexOf(role) < 0) return fail_('Pick a role.');
  var name = String(req.name || '').trim().slice(0, 80);
  var email = String(req.email || '').trim().toLowerCase().slice(0, 120);
  var college = String(req.college || '').trim().slice(0, 120);
  if (name.length < 2) return fail_('Enter your name.');
  if (!EMAIL_RE.test(email)) return fail_('Enter a valid email.');
  if (!college) return fail_('Pick your college.');
  var day = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd');
  var ckey = 'SIGNUPS_' + day;
  var count = Number(props.getProperty(ckey) || 0);
  if (count >= MAX_SIGNUPS_PER_DAY) return fail_('Too many sign-ups today. Try again tomorrow.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var decided = {};
    rowsOf_('signup-decision').forEach(function (d) { decided[d.id] = 1; });
    var dup = allAccounts_().some(function (a) { return a.email.toLowerCase() === email; }) ||
      rowsOf_('signup-request').some(function (r) { return String(r.email).toLowerCase() === email && r.status === 'pending' && !decided[r.id]; });
    if (dup) return fail_('That email already has an account or a request waiting for approval.');
    props.setProperty(ckey, String(count + 1));
    var id = 'su' + Date.now() + Math.floor(Math.random() * 1000);
    var rec = { id: id, at: new Date().toISOString(), name: name, college: college, city: String(req.city || '').slice(0, 80), email: email, phone: String(req.phone || '').slice(0, 30), role: role, team: String(req.team || '').slice(0, 40), status: role === 'community' ? 'auto-approved' : 'pending' };
    if (role === 'community') {
      var acct = createAccountAndMail_(rec);
      rec.acctId = acct.id;
      appendRow_('signup-request', rec);
      return json_({ ok: true, instant: true });
    }
    appendRow_('signup-request', rec);
    var label = { fellow: 'a Fellow', hoc: 'Head of Content', hoo: 'Head of Operations', core: 'a core team member' }[role];
    try { sendMail_(email, 'We got your request to join Under25', 'Hi ' + first_(name) + ',\n\nThanks for signing up as ' + label + '. Once you are approved we will email your user ID and password.\n\nTeam Under25'); } catch (mailErr) { /* the request is saved either way */ }
    return json_({ ok: true, instant: false });
  } finally {
    lock.releaseLock();
  }
}

function sameCollege_(a, b) {
  return String(a || '').toLowerCase() === String(b || '').toLowerCase();
}

function canApprove_(user, s) {
  if (!user || s.status !== 'pending') return false;
  if (user.role === 'admin') return true;
  if (!sameCollege_(user.college, s.college)) return false;
  if (user.role === 'fellow') return ['hoc', 'hoo', 'core'].indexOf(s.role) >= 0;
  if (user.role === 'hoc') return s.role === 'core' && s.team === 'Content';
  if (user.role === 'hoo') return s.role === 'core' && s.team === 'Operations';
  return false;
}

function canApproveCert_(user, r) {
  if (!user || r.status !== 'pending') return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'fellow') return false;
  return sameCollege_(user.college, r.college) && r.role !== 'fellow';
}

function ids_(tab) {
  var out = {};
  rowsOf_(tab).forEach(function (r) { out[r.id] = r; });
  return out;
}

function approvals_(body) {
  var me = requireUser_(body);
  var decidedS = ids_('signup-decision');
  var decidedC = ids_('certificate-decision');
  var pick = function (r, keys) { var o = {}; keys.forEach(function (k) { o[k] = r[k]; }); return o; };
  var signups = rowsOf_('signup-request').filter(function (r) { return r.status === 'pending' && !decidedS[r.id] && canApprove_(me, r); })
    .map(function (r) { return pick(r, ['id', 'at', 'name', 'college', 'city', 'email', 'phone', 'role', 'team', 'status']); });
  var certs = rowsOf_('certificate-request').filter(function (r) { return !decidedC[r.id] && canApproveCert_(me, Object.assign({}, r, { status: 'pending' })); })
    .map(function (r) { return pick(r, ['id', 'at', 'name', 'college', 'email', 'role', 'type', 'details', 'userId']); });
  var recent = rowsOf_('signup-decision').filter(function (d) { return d.role !== 'community' && (me.role === 'admin' || sameCollege_(d.college, me.college)); }).slice(-6).reverse()
    .map(function (d) { return { id: d.id, name: d.name, role: d.role, college: d.college, by: d.by, status: d.decision === 'approved' ? 'approved' : 'rejected' }; });
  return json_({ ok: true, signups: signups, certs: certs, recent: recent });
}

function decideSignup_(body) {
  var me = requireUser_(body);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var req = null;
    rowsOf_('signup-request').forEach(function (r) { if (r.id === body.id) req = r; });
    if (!req) return fail_('That request was not found.');
    if (ids_('signup-decision')[req.id]) return fail_('That request was already decided.');
    if (!canApprove_(me, req)) return fail_('You cannot decide this request.');
    var approve = body.decision === 'approved';
    var rec = { id: req.id, at: new Date().toISOString(), decision: approve ? 'approved' : 'declined', by: me.name, name: req.name, email: req.email, role: req.role, college: req.college };
    if (approve) {
      var email = String(req.email).toLowerCase();
      if (allAccounts_().some(function (a) { return a.email.toLowerCase() === email; })) return fail_('That email already has an account.');
      var acct = createAccountAndMail_({ name: req.name, role: req.role, college: req.college, city: req.city, email: email, phone: req.phone, team: req.team });
      rec.acctId = acct.id;
    } else {
      try { sendMail_(req.email, 'About your Under25 request', 'Hi ' + first_(req.name) + ',\n\nThanks for your interest. We cannot approve this request right now. You are welcome to join as a community member and apply again later.\n\nTeam Under25'); } catch (mailErr) { /* decision still recorded */ }
    }
    appendRow_('signup-decision', rec);
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function certHtml_(svg) {
  return '<!doctype html><html><head><meta charset="utf-8"><title>Under25 certificate</title></head><body style="margin:0;background:#f4f4f4;display:flex;justify-content:center">' + svg + '</body></html>';
}

function decideCert_(body, props) {
  var me = requireUser_(body);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var req = null;
    rowsOf_('certificate-request').forEach(function (r) { if (r.id === body.id) req = r; });
    if (!req) return fail_('That request was not found.');
    if (ids_('certificate-decision')[req.id]) return fail_('That request was already decided.');
    if (!canApproveCert_(me, Object.assign({}, req, { status: 'pending' }))) return fail_('You cannot decide this request.');
    var approve = body.status === 'approved';
    if (approve) {
      var svg = String(body.svg || '');
      if (svg.indexOf('<svg') !== 0 || svg.length > 250000 || /<script|javascript:|\son\w+\s*=/i.test(svg)) return fail_('The certificate could not be created.');
      var blob = Utilities.newBlob(certHtml_(svg), 'text/html', 'under25-certificate-' + String(req.type || '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.html');
      sendMail_(req.email, 'Your Under25 certificate: ' + req.type, 'Hi ' + first_(req.name) + ',\n\nYour certificate request for "' + req.type + '" was approved by ' + me.name + '. Your certificate is attached. Open it in any browser, and print it to PDF if you want a copy.\n\nSafe, Seen and Celebrated,\nTeam Under25', [blob]);
    } else {
      try { sendMail_(req.email, 'About your Under25 certificate request', 'Hi ' + first_(req.name) + ',\n\nWe could not approve your request for "' + req.type + '" this time. Reach out to your Fellow or the Under25 Care team if you think this is a mistake.\n\nTeam Under25'); } catch (mailErr) { /* decision still recorded */ }
    }
    appendRow_('certificate-decision', { id: req.id, at: new Date().toISOString(), status: approve ? 'approved' : 'declined', by: me.name, name: req.name, email: req.email, type: req.type, college: req.college });
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Admin only: create an account (for example the first admin) or reset its password.
function adminAccount_(body) {
  var a = body.account || {};
  var id = String(a.id || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{2,40}$/.test(id)) throw new Error('Account id needs 3 to 40 letters, numbers or dashes.');
  if (ROLES.indexOf(a.role) < 0) throw new Error('Unknown role.');
  var pw = String(a.password || '');
  if (pw.length < 10) throw new Error('Password needs at least 10 characters.');
  if (!EMAIL_RE.test(String(a.email || ''))) throw new Error('Enter a valid email.');
  saveAccount_({ id: id, name: String(a.name || id).slice(0, 80), role: a.role, college: String(a.college || ''), city: String(a.city || ''), email: String(a.email).toLowerCase(), phone: String(a.phone || ''), team: String(a.team || '') }, pw);
  return json_({ ok: true, id: id });
}

// ---------------------------------------------------------------- CV upload

// Saves a CV into a private Drive folder owned by the script's account and returns its link.
function upload_(body, props) {
  var name = String(body.name || 'cv').replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 80);
  var ext = (name.split('.').pop() || '').toLowerCase();
  if (!UPLOAD_TYPES[ext]) throw new Error('Only PDF or Word files are accepted');
  var bytes = Utilities.base64Decode(String(body.data || ''));
  if (!bytes.length) throw new Error('Empty file');
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('File is too large (max 2.5 MB)');
  var day = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd');
  var key = 'UPLOADS_' + day;
  var count = Number(props.getProperty(key) || 0);
  if (count >= MAX_UPLOADS_PER_DAY) throw new Error('Upload limit reached for today');
  props.setProperty(key, String(count + 1));
  var folders = DriveApp.getFoldersByName(CV_FOLDER);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(CV_FOLDER);
  var stamp = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd-HHmmss');
  var file = folder.createFile(Utilities.newBlob(bytes, UPLOAD_TYPES[ext], stamp + '-' + name));
  return file.getUrl();
}

// ---------------------------------------------------------------- fellowship applications

// Fellowship applications: the responses of the Google Form, as {id, at, email, answers: {question: answer}}.
// Reading the form's linked response sheet is fast; FormApp.getResponses() times out on hundreds of responses.
function readApplications_(props) {
  var formId = props.getProperty('APPLICATION_FORM_ID') || DEFAULT_APPLICATION_FORM_ID;
  var form = FormApp.openById(formId);
  var dest = '';
  try { dest = form.getDestinationId(); } catch (e) { dest = ''; }
  if (dest) return readApplicationSheet_(form, dest);
  var all = form.getResponses();
  var out = all.slice(-300).map(function (r) {
    var answers = {};
    r.getItemResponses().forEach(function (ir) {
      var v = ir.getResponse();
      answers[ir.getItem().getTitle()] = Array.isArray(v) ? v.join(', ') : String(v);
    });
    return { id: r.getId(), at: r.getTimestamp().toISOString(), email: r.getRespondentEmail ? r.getRespondentEmail() : '', answers: answers };
  });
  return { total: all.length, formTitle: form.getTitle(), responses: out };
}

function readApplicationSheet_(form, destId) {
  var ss = SpreadsheetApp.openById(destId);
  var sheet = ss.getSheets()[0];
  var last = sheet.getLastRow();
  var cols = sheet.getLastColumn();
  if (last < 2 || !cols) return { total: 0, formTitle: form.getTitle(), responses: [] };
  var header = sheet.getRange(1, 1, 1, cols).getDisplayValues()[0];
  var first = Math.max(2, last - 1999);
  var n = last - first + 1;
  var shown = sheet.getRange(first, 1, n, cols).getDisplayValues();
  var stamps = sheet.getRange(first, 1, n, 1).getValues();
  var out = shown.map(function (row, i) {
    var answers = {};
    var email = '';
    header.forEach(function (h, c) {
      if (c === 0 || !h) return;
      answers[h] = String(row[c]).slice(0, 4000);
      if (!email && /email/i.test(h)) email = String(row[c]);
    });
    var t = stamps[i][0];
    return { id: 'row' + (first + i), at: t instanceof Date ? t.toISOString() : String(t), email: email, answers: answers };
  });
  return { total: last - 1, formTitle: form.getTitle(), responses: out };
}


// Run this once from the Apps Script editor (Run button) after changing the code, to grant any new permissions.
function authorize() {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Under25 dashboard mail is set up', 'Permission granted. The dashboard can now email logins and certificates.');
  return 'ok';
}
