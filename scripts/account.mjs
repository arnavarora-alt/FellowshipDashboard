// Create or reset a login on the live backend.
//   ADMIN_KEY=... node scripts/account.mjs <id> <role> "<Name>" <email> [college] [city]
// The password is generated and printed once. Nothing is stored locally.
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';

const [id, role, name, email, college = '', city = ''] = process.argv.slice(2);
const key = process.env.ADMIN_KEY;
if (!id || !role || !name || !email || !key) {
  console.error('Usage: ADMIN_KEY=... node scripts/account.mjs <id> <role> "<Name>" <email> [college] [city]');
  console.error('Roles: admin, fellow, hoc, hoo, core, community');
  process.exit(1);
}
const env = readFileSync(new URL('../.env', import.meta.url), 'utf8');
const url = (env.match(/^VITE_SHEET_URL=(.+)$/m) || [])[1]?.trim();
if (!url) { console.error('VITE_SHEET_URL missing from .env'); process.exit(1); }

const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const group = () => Array.from({ length: 5 }, () => chars[randomInt(chars.length)]).join('');
const password = `${group()}-${group()}-${group()}`;

const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify({ action: 'adminAccount', key, account: { id, role, name, email, college, city, password } }),
});
const out = await res.json();
if (!out.ok) { console.error('Failed:', out.error); process.exit(1); }
console.log(`Account ready.\n  ID:       ${out.id}\n  Password: ${password}`);
