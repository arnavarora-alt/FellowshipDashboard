/**
 * Under25 Community Dashboard: Google Sheet backend (Google Apps Script).
 *
 * Every form on the dashboard is appended as a row to a tab of this spreadsheet (one tab per form type).
 * The admin pages read the rows back with the ADMIN_KEY. Setup steps are in backend/README.md.
 *
 * Script properties (Project Settings > Script properties):
 *   ADMIN_KEY    required. The passphrase admins type in the dashboard to read the sheet.
 *   WRITE_TOKEN  optional. If set, it must match SHEET_TOKEN in the dashboard (a light spam guard, not a secret).
 *   APPLICATION_FORM_ID  optional. The Google Form that fellowship applications come in through
 *                (defaults to the 2026-27 application form). The script's owner must be able to open it.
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

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_({ ok: true, service: 'under25-dashboard-sheet' });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Bad request' });
  }
  var props = PropertiesService.getScriptProperties();
  try {
    if (body.action === 'append') {
      var token = props.getProperty('WRITE_TOKEN');
      if (token && body.token !== token) return json_({ ok: false, error: 'Forbidden' });
      appendRow_(body.type, body.row || {});
      return json_({ ok: true });
    }
    if (body.action === 'public') {
      return json_({ ok: true, tabs: readTabs_(PUBLIC_TABS) });
    }
    if (body.action === 'upload') {
      var utoken = props.getProperty('WRITE_TOKEN');
      if (utoken && body.token !== utoken) return json_({ ok: false, error: 'Forbidden' });
      return json_({ ok: true, url: upload_(body, props) });
    }
    if (body.action === 'applications') {
      var akey = props.getProperty('ADMIN_KEY');
      if (!akey || body.key !== akey) return json_({ ok: false, error: 'Wrong admin key' });
      return json_(Object.assign({ ok: true }, readApplications_(props)));
    }
    if (body.action === 'read') {
      var key = props.getProperty('ADMIN_KEY');
      if (!key || body.key !== key) return json_({ ok: false, error: 'Wrong admin key' });
      return json_({ ok: true, sheetUrl: SpreadsheetApp.getActive().getUrl(), tabs: readTabs_(body.types) });
    }
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err2) {
    return json_({ ok: false, error: String(err2 && err2.message ? err2.message : err2) });
  }
}

// Values that start with = + - @ would be run as formulas by Sheets. Force them to plain text.
function safe_(v) {
  var s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s.length > MAX_CELL ? s.slice(0, MAX_CELL) : s;
}

function cleanTab_(name) {
  var t = String(name || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (!t) throw new Error('Missing type');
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

function readTabs_(types) {
  var ss = SpreadsheetApp.getActive();
  var out = {};
  var wanted = types && types.length ? types.map(cleanTab_) : ss.getSheets().map(function (s) { return s.getName(); });
  wanted.forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() < 2) { out[name] = []; return; }
    var values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues();
    var header = values[0];
    var rows = values.slice(1).slice(-MAX_ROWS_READ).map(function (r) {
      var o = {};
      header.forEach(function (h, i) { o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]; });
      return o;
    });
    out[name] = rows;
  });
  return out;
}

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
