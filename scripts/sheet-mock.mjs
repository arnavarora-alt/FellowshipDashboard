// Runs backend/Code.gs against an in-memory fake of Google's Apps Script services,
// so the protocol can be tested without a Google account.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash, createHmac, randomUUID } from 'node:crypto';

export function createSheetMock(props = { ADMIN_KEY: 'test-admin-key', WRITE_TOKEN: 'test-token' }, opts = {}) {
  const tabs = new Map(); // name -> 2D array of cells
  const files = []; // files saved by DriveApp
  const sent = []; // emails sent through MailApp
  const cache = new Map();
  const responses = opts.responses || []; // fake Google Form responses

  const makeSheet = (name) => ({
    getName: () => name,
    getLastColumn: () => Math.max(0, ...(tabs.get(name) || []).map((r) => r.length)),
    getLastRow: () => (tabs.get(name) || []).length,
    getRange(r, c, nr, nc) {
      const grid = tabs.get(name);
      return {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (grid[r - 1 + i] || [])[c - 1 + j] ?? '')),
        setValues: (vals) => { vals.forEach((row, i) => { grid[r - 1 + i] = grid[r - 1 + i] || []; row.forEach((v, j) => { grid[r - 1 + i][c - 1 + j] = v; }); }); return { setFontWeight: () => {} }; },
      };
    },
    setFrozenRows: () => {},
    hideSheet: () => {},
    appendRow: (row) => { tabs.get(name).push(row.slice()); },
  });

  const ctx = {
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k], setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: {
      base64Decode: (b) => [...Buffer.from(b, 'base64')],
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
      formatDate: (d, tz, f) => (f === 'yyyyMMdd' ? '20261202' : '20261202-101500'),
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      // Apps Script returns signed bytes
      computeDigest: (alg, s) => [...createHash('sha256').update(s, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
      computeHmacSha256Signature: (msg, secret) => [...createHmac('sha256', secret).update(msg, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
      getUuid: () => randomUUID(),
    },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => { cache.set(k, v); }, remove: (k) => { cache.delete(k); } }) },
    MailApp: { sendEmail: (o) => { if (opts.failMail) throw new Error('mail down'); sent.push(o); } },
    parseInt, isNaN,
    DriveApp: {
      getFoldersByName: () => ({ hasNext: () => true, next: () => ({ createFile: (blob) => { files.push(blob); return { getUrl: () => `https://drive.google.com/file/d/MOCK${files.length}/view` }; } }) }),
      createFolder: () => { throw new Error('should reuse the folder in tests'); },
    },
    FormApp: { openById: (id) => ({ getTitle: () => `Form ${id.slice(0, 4)}`, getResponses: () => responses.map((r) => ({ getId: () => r.id, getTimestamp: () => new Date(r.at), getRespondentEmail: () => r.email || '', getItemResponses: () => Object.entries(r.answers).map(([t, v]) => ({ getItem: () => ({ getTitle: () => t }), getResponse: () => v })) })) }) },
    Number,
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: {
      getActive: () => ({
        getUrl: () => 'https://docs.google.com/spreadsheets/d/MOCK/edit',
        getSheets: () => [...tabs.keys()].map(makeSheet),
        getSheetByName: (n) => (tabs.has(n) ? makeSheet(n) : null),
        insertSheet: (n) => { tabs.set(n, []); return makeSheet(n); },
      }),
    },
    JSON, Object, Array, String, Date, Math, Error, RegExp,
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../backend/Code.gs', import.meta.url), 'utf8'), ctx);

  return {
    tabs,
    files,
    sent,
    props,
    // simulates one POST from the dashboard; returns the parsed JSON reply
    post: (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).text),
  };
}
