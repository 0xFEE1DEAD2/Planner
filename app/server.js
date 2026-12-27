// Planner server: login, sessions and synced entries. Uses only Node's own modules.
import http from 'node:http';
import { readFileSync, mkdirSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';

const DATA = process.env.DATA_DIR || '/data', PORT = +(process.env.PORT || 8027);
const PUB = join(import.meta.dirname, 'public');
const DAY = 864e5, SESSION = 30 * DAY, WINDOW = 15 * 60e3, PER_IP = 10, OVERALL = 100, QUOTA = 10 * 1024 * 1024;
// In Docker (data in /data) the published port decides who can connect. Elsewhere only this computer can, unless LISTEN says otherwise.
const LISTEN = process.env.LISTEN || (DATA === '/data' ? undefined : '127.0.0.1');
const SIGNUP_PER_IP = 5, SIGNUP_OVERALL = 20, MAX_USERS = 50, NAME = /^[\p{L}\p{N}._-]{1,40}$/u;

process.umask(0o077); // files made here are readable only by the account running the planner
mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(join(DATA, 'planner.db'));
try { chmodSync(join(DATA, 'planner.db'), 0o600); } catch {}
db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, pass TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entries(user INTEGER NOT NULL REFERENCES users(id), id TEXT NOT NULL, data TEXT, rev INTEGER NOT NULL, PRIMARY KEY(user,id));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS by_rev ON entries(user,rev);`);
// When each entry was last edited, so that the later of two edits wins. Databases from older versions don't have it yet.
if (!db.prepare("SELECT 1 FROM pragma_table_info('entries') WHERE name='at'").get()) db.exec('ALTER TABLE entries ADD COLUMN at INTEGER NOT NULL DEFAULT 0');

// ---- passwords: stored only as a salted scrypt hash, never as text
const kdf = promisify(scrypt), COST = { N: 65536, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };
const hash = async (pw, salt = randomBytes(16)) => salt.toString('hex') + ':' + (await kdf(pw.normalize('NFC'), salt, 32, COST)).toString('hex');
const check = async (pw, stored) => {
  const [salt, want] = stored.split(':');
  const got = await kdf(pw.normalize('NFC'), Buffer.from(salt, 'hex'), 32, COST);
  return timingSafeEqual(got, Buffer.from(want, 'hex'));
};
const sha = s => createHash('sha256').update(s).digest('hex');
const cleanName = s => String(s || '').trim().toLowerCase();

// The admin is the first login ever made, unless another one was chosen with the 'admin' command below.
const isAdmin = user => db.prepare("SELECT COALESCE((SELECT CAST(value AS INTEGER) FROM settings WHERE key='admin'),(SELECT MIN(id) FROM users)) id").get().id === user;

// ---- command line: node server.js admin <name>   makes an existing login the admin, in place of the current one
if (process.argv[2] === 'admin') {
  const name = cleanName(process.argv[3]), u = db.prepare('SELECT id FROM users WHERE name=?').get(name);
  if (!u) { console.error(name ? `There is no login called ${name}. Nothing was changed.` : 'Usage: node server.js admin <name>'); process.exit(1); }
  db.prepare("INSERT INTO settings VALUES('admin',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(u.id));
  console.log(`Saved. ${name} is now the admin.`);
  process.exit(0);
}

// ---- command line: node server.js user <name>   creates a login or changes its password
if (process.argv[2] === 'user') {
  const name = cleanName(process.argv[3]);
  if (!NAME.test(name)) { console.error('Usage: node server.js user <name>'); process.exit(1); }
  const a = await ask(`New password for ${name} (12 or more characters, nothing shows while you type): `);
  if (a.length < 12 || a.length > 200) { console.error('The password needs 12 to 200 characters. Nothing was changed.'); process.exit(1); }
  if (await ask('Type it again: ') !== a) { console.error('Those did not match. Nothing was changed.'); process.exit(1); }
  db.prepare('INSERT INTO users(name,pass) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET pass=excluded.pass').run(name, await hash(a));
  db.prepare('DELETE FROM sessions WHERE user=(SELECT id FROM users WHERE name=?)').run(name);
  console.log(`Saved. ${name} can now sign in, and any older sign-ins have ended.`);
  process.exit(0);
}
function ask(q) {
  const i = process.stdin;
  process.stdout.write(q);
  if (i.isTTY) i.setRawMode(true);
  i.setEncoding('utf8');
  return new Promise(done => {
    let s = ask.rest || ''; ask.rest = '';
    const finish = () => { i.off('data', on); i.pause(); if (i.isTTY) i.setRawMode(false); process.stdout.write('\n'); done(s); };
    const eat = d => {
      const c = [...d];
      for (let n = 0; n < c.length; n++) {
        if (c[n] === '\u0003') { if (i.isTTY) i.setRawMode(false); process.exit(130); }
        if (c[n] === '\r' || c[n] === '\n') { ask.rest = c.slice(n + 1).join(''); return finish(); }
        if (c[n] === '\u007f' || c[n] === '\b') s = [...s].slice(0, -1).join(''); else s += c[n];
      }
    };
    const on = d => eat(d);
    const first = s; s = '';
    i.on('data', on); i.resume();
    if (first) eat(first);
  });
}

// ---- login attempts: counted before the password is checked, so parallel guesses count too
const DUMMY = await hash(randomBytes(16).toString('hex'));
let tries = new Map(), total = 0, signups = new Map(), signupTotal = 0, hashing = 0;
setInterval(() => { tries = new Map(); total = 0; signups = new Map(); signupTotal = 0; db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now()); }, WINDOW).unref();

// Through the tunnel, Cloudflare sets this header itself, so a visitor can't fake it.
// IPv6 is counted per /64 block, because one home connection has a whole block to pick addresses from.
const ipOf = q => {
  const ip = q.headers['cf-connecting-ip'] || q.socket.remoteAddress || '';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [a, b] = ip.split('::'), left = a ? a.split(':') : [], right = b ? b.split(':') : [];
  const all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all.slice(0, 4).map(x => x.toLowerCase().replace(/^0+(?=.)/, '')).join(':') + '::/64';
};
const cookieOf = q => /(?:^|;\s*)planner=([\w-]{43})(?:;|$)/.exec(q.headers.cookie || '')?.[1];
const setCookie = (q, v, age) => `planner=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${q.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;
function sessionOf(q) {
  const c = cookieOf(q); if (!c) return null;
  const s = db.prepare('SELECT s.token,s.user,s.expires,u.name FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?').get(sha(c), Date.now());
  return s ? { ...s, raw: c } : null;
}
// Changes are accepted only from the planner's own pages.
const sameSite = q => { try { return new URL(q.headers.origin).host === q.headers.host; } catch { return false; } };

const HEAD = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow', 'Cross-Origin-Opener-Policy': 'same-origin',
};
const file = n => readFileSync(join(PUB, n));
const STATIC = Object.fromEntries([['app.js', 'text/javascript'], ['scene.js', 'text/javascript'], ['login.js', 'text/javascript'], ['theme.js', 'text/javascript'], ['places.js', 'text/javascript'], ['foods.js', 'text/javascript'], ['diet.js', 'text/javascript'], ['meals.js', 'text/javascript'], ['exercises.js', 'text/javascript'], ['gym.js', 'text/javascript'], ['workouts.js', 'text/javascript'], ['chart.js', 'text/javascript'], ['merge.js', 'text/javascript'], ['sky.js', 'text/javascript'], ['login.css', 'text/css'], ['fonts.css', 'text/css'], ['figtree.woff2', 'font/woff2'], ['familjen.woff2', 'font/woff2'], ['icon-192.png', 'image/png'], ['icon-512.png', 'image/png'], ['manifest.webmanifest', 'application/manifest+json'], ['FONT-LICENSES.txt', 'text/plain']]
  .map(([n, t]) => ['/' + n, { body: file(n), type: /^text|json/.test(t) ? t + '; charset=utf-8' : t }]));
// The version of the page. Its files are asked for by version, so no cache can mix old and new ones, and open pages notice an update.
const BUILD = sha(Object.values(STATIC).map(f => sha(f.body)).join() + file('index.html')).slice(0, 12), RUN = randomBytes(6).toString('hex');
const APP = file('index.html').toString().replace(/(src|href)="(\/[\w.-]+\.(?:js|css))"/g, `$1="$2?v=${BUILD}"`), LOGIN = file('login.html').toString(), REGISTER = file('register.html').toString();

const send = (r, code, body = '', h = {}) => { r.writeHead(code, { ...HEAD, ...(r.req.headers['x-forwarded-proto'] === 'https' && { 'Strict-Transport-Security': 'max-age=15552000' }), 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body), ...h }); r.end(body); };
const json = (r, code, o, h) => send(r, code, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8', ...h });
const loginPage = (r, code, msg = '') => send(r, code, LOGIN.replace('<!--msg-->', msg).replace('<!--register-->', canRegister() ? '<p class="alt">New here? <a href="/register">Create an account</a></p>' : ''), { 'Content-Type': 'text/html; charset=utf-8' });
const registerPage = (r, code, msg = '') => send(r, code, REGISTER.replace('<!--msg-->', msg), { 'Content-Type': 'text/html; charset=utf-8' });
const body = (q, max) => new Promise((ok, no) => {
  let n = 0; const parts = [];
  q.on('data', d => { n += d.length; if (n > max) { no(Object.assign(new Error('too large'), { code: 413 })); q.pause(); } else parts.push(d); });
  q.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); q.on('error', no);
});

// Checks one password guess and counts it. A correct one still counts for the address, otherwise signing in to
// one's own account would clear the way for more guesses at someone else's. Returns 200, 401 (wrong), 429 (too many guesses) or 503 (busy).
// The overall limit doesn't apply to an address that has signed in to this same account before, so strangers can't
// lock people out of their usual places by using it up.
const known = new Set();
async function attempt(ip, pw, stored, user) {
  const n = (tries.get(ip) || 0) + 1, place = ip + ' ' + user;
  if (n > PER_IP || total >= OVERALL && !known.has(place)) return 429;
  if (hashing >= 2) return 503;
  tries.set(ip, n); total++; hashing++;
  try {
    // An unknown name takes as long as a wrong password, so names can't be guessed by timing.
    const good = await check(pw.slice(0, 200), stored || DUMMY);
    if (!stored || !good) return 401;
    if (total) total--;
    if (known.size >= 1000) known.clear();
    known.add(place);
    return 200;
  } finally { hashing--; }
}
const BUSY = 'The planner is busy. Try again in a moment.', TOO_MANY = 'Too many attempts. Wait 15 minutes and try again.';

function startSession(q, r, user) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token), user, Date.now() + SESSION);
  send(r, 303, '', { Location: '/', 'Set-Cookie': setCookie(q, token, SESSION / 1000) });
}

async function login(q, r) {
  const ip = ipOf(q), f = new URLSearchParams(await body(q, 4096));
  const u = db.prepare('SELECT * FROM users WHERE name=?').get(cleanName(f.get('username')));
  const code = await attempt(ip, f.get('password') || '', u?.pass, u?.id);
  // Looked up again, because the account may have been deleted or its password changed during the check.
  if (code === 200 && db.prepare('SELECT 1 FROM users WHERE id=? AND name=? AND pass=?').get(u.id, u.name, u.pass)) return startSession(q, r, u.id);
  if (code === 401 || code === 200) console.log(new Date().toISOString(), 'failed sign-in from', ip);
  loginPage(r, code === 200 ? 401 : code, code === 429 ? TOO_MANY : code === 503 ? BUSY : 'That name and password don’t match. Try again.');
}

// ---- registration: anyone can create an account while the admin leaves it on
const registrationOn = () => db.prepare("SELECT value FROM settings WHERE key='registration'").get()?.value !== 'off';
// Closed until the first login exists, so a stranger can't become the admin of a new planner.
const canRegister = () => { const n = db.prepare('SELECT COUNT(*) n FROM users').get().n; return n > 0 && n < MAX_USERS && registrationOn(); };

async function register(q, r) {
  const ip = ipOf(q), f = new URLSearchParams(await body(q, 4096));
  if (!canRegister()) return loginPage(r, 403, 'New accounts are closed at the moment.');
  const name = cleanName(f.get('username')), pw = f.get('password') || '';
  if (!NAME.test(name)) return registerPage(r, 400, 'Use 1 to 40 letters, numbers, dots, dashes or underscores for the name.');
  if (pw.length < 12 || pw.length > 200) return registerPage(r, 400, 'The password needs 12 to 200 characters.');
  if (pw !== f.get('repeat')) return registerPage(r, 400, 'The two passwords don’t match.');
  // Counted apart from sign-ins, so a flood of registrations can't lock anyone out.
  const n = (signups.get(ip) || 0) + 1;
  if (n > SIGNUP_PER_IP || signupTotal >= SIGNUP_OVERALL) return registerPage(r, 429, TOO_MANY);
  if (hashing >= 2) return registerPage(r, 503, BUSY);
  signups.set(ip, n); signupTotal++;
  const taken = () => registerPage(r, 409, 'That name is taken. Choose another one.');
  if (db.prepare('SELECT 1 FROM users WHERE name=?').get(name)) return taken();
  hashing++;
  let pass; try { pass = await hash(pw); } finally { hashing--; }
  const made = db.prepare('INSERT INTO users(name,pass) VALUES(?,?) ON CONFLICT(name) DO NOTHING').run(name, pass);
  if (!made.changes) return taken();
  console.log(new Date().toISOString(), 'new account', name, 'from', ip);
  startSession(q, r, Number(made.lastInsertRowid));
}

// ---- weather: fetched here, so visitors' browsers never contact the weather service, and shared between users
const PLACES = runInNewContext(file('places.js') + ';PLACES');
const WEATHER = process.env.WEATHER_URL || 'https://api.open-meteo.com/v1/forecast', FRESH = 15 * 60e3, STALE = 2 * 3600e3;
const skies = new Map();
async function weather([name, lat, lon]) {
  const key = name + lat; let c = skies.get(key);
  if (!c) skies.set(key, c = { data: null, at: 0, retry: 0, job: null });
  const now = Date.now();
  if (now - c.at > FRESH && now > c.retry) c.job ??= (async () => {
    try {
      const a = await fetch(`${WEATHER}?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&wind_speed_unit=ms`, { signal: AbortSignal.timeout(8000) });
      const w = a.ok && (await a.json()).current;
      const data = { t: w.temperature_2m, feels: w.apparent_temperature, code: w.weather_code, wind: w.wind_speed_10m, day: w.is_day };
      if (!Object.values(data).every(Number.isFinite)) throw new Error('unexpected answer, status ' + a.status);
      c.data = data; c.at = Date.now();
    } catch (e) { c.retry = Date.now() + 60e3; console.log(new Date().toISOString(), 'weather not available:', e.message); }
    c.job = null;
  })();
  await c.job;
  return Date.now() - c.at < STALE ? c.data : null;
}

async function changePassword(q, r, s) {
  let b; try { b = JSON.parse(await body(q, 4096)); } catch (e) { return json(r, e.code || 400, { error: 'bad request' }, { Connection: 'close' }); }
  if (typeof b?.current !== 'string' || typeof b.password !== 'string' || b.password.length < 12 || b.password.length > 200) return json(r, 400, { error: 'bad password' });
  const code = await attempt(ipOf(q), b.current, db.prepare('SELECT pass FROM users WHERE id=?').get(s.user).pass, s.user);
  // 403, because 401 tells the page that the session has ended.
  if (code !== 200) return json(r, code === 401 ? 403 : code, { error: 'not changed' });
  const pass = await hash(b.password);
  if (!sessionOf(q)) return json(r, 401, { error: 'signed out' });
  db.prepare('UPDATE users SET pass=? WHERE id=?').run(pass, s.user);
  db.prepare('DELETE FROM sessions WHERE user=? AND token<>?').run(s.user, s.token);
  json(r, 200, { ok: true });
}

// ---- accounts, for the admin: names, sizes and last visits, never anyone's entries
const listUsers = () => db.prepare(`SELECT u.id, u.name,
  (SELECT COUNT(data) FROM entries e WHERE e.user=u.id) entries, (SELECT COALESCE(SUM(LENGTH(CAST(data AS BLOB))),0) FROM entries e WHERE e.user=u.id) size,
  (SELECT MAX(expires) FROM sessions s WHERE s.user=u.id) expires FROM users u ORDER BY u.name`).all()
  .map(({ expires, ...u }) => ({ ...u, admin: isAdmin(u.id), seen: expires && expires - SESSION }));
function deleteUser(id, name) {
  // The name must match too, so an outdated list can't hit another account.
  if (!Number.isInteger(id) || isAdmin(id) || !db.prepare('SELECT 1 FROM users WHERE id=? AND name=?').get(id, String(name))) return false;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const t of ['sessions', 'entries']) db.prepare(`DELETE FROM ${t} WHERE user=?`).run(id);
    db.prepare('DELETE FROM users WHERE id=?').run(id);
    db.exec('COMMIT'); return true;
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

const validId = i => typeof i === 'string' && /^[\w-]{1,64}$/.test(i);
const isRev = n => Number.isSafeInteger(n) && n >= 0;
// Each change is [id, entry or null, rev it was based on, ms since the edit]. If another device has changed the entry
// since that rev, nothing is overwritten: the current one is sent back, and the page combines the two and tries again.
// Pages opened before an update send no rev. Their changes are saved as they are.
function save(user, list) {
  if (!Array.isArray(list) || list.length > 500) return null;
  for (const c of list) if (!Array.isArray(c) || !validId(c[0]) || !(c[1] === null || typeof c[1] === 'object' && !Array.isArray(c[1])) || JSON.stringify(c[1])?.length > 65536 || c[2] != null && !isRev(c[2])) return null;
  const saved = [], conflicts = [], now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    const first = db.prepare('SELECT COALESCE(MAX(rev),0) r FROM entries WHERE user=?').get(user).r; let rev = first;
    const count = db.prepare('SELECT COUNT(*) c FROM entries WHERE user=?').get(user).c;
    if (count + list.length > 50000) throw Object.assign(new Error('full'), { code: 413 });
    const size = () => db.prepare('SELECT COALESCE(SUM(LENGTH(CAST(data AS BLOB))),0) n FROM entries WHERE user=?').get(user).n, before = size();
    const get = db.prepare('SELECT data,rev,at FROM entries WHERE user=? AND id=?');
    const put = db.prepare('INSERT INTO entries(user,id,data,rev,at) VALUES(?,?,?,?,?) ON CONFLICT(user,id) DO UPDATE SET data=excluded.data,rev=excluded.rev,at=excluded.at');
    for (const [id, d, base, age] of list) {
      const data = d === null ? null : JSON.stringify(d), old = get.get(user, id);
      // Already here, for example because the answer to an earlier try got lost
      if (base != null && (old?.data ?? null) === data) { saved.push([id, old?.rev ?? 0]); continue; }
      if (base != null && (old?.rev ?? 0) !== base) { conflicts.push([id, old?.data ? JSON.parse(old.data) : null, old?.rev ?? 0, Math.max(0, now - (old?.at ?? 0))]); continue; }
      put.run(user, id, data, ++rev, now - (age > 0 && age < now ? Math.round(age) : 0)); saved.push([id, rev]);
    }
    // Over the limit, changes that free up space are still accepted.
    const after = size(); if (after > QUOTA && after > before) throw Object.assign(new Error('full'), { code: 413 });
    db.exec('COMMIT');
    if (rev > first) announce(user, rev);
    return { saved, conflicts };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// ---- live updates: every open page keeps one connection, and hears at once that there is something new to fetch
const live = new Map(), LIVE_MAX = 20, PING = 20e3;
const announce = (user, rev) => { for (const l of live.get(user) || []) l.r.write(`data: ${rev}\n\n`); };
function listen(q, r, s) {
  const mine = live.get(s.user) || new Set();
  if (mine.size >= LIVE_MAX) return send(r, 204); // the page then checks every 20 seconds instead
  live.set(s.user, mine);
  r.writeHead(200, { ...HEAD, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no', Connection: 'close' });
  const me = { r, token: s.token }; mine.add(me);
  r.write(`retry: 3000\ndata: ${db.prepare('SELECT COALESCE(MAX(rev),0) r FROM entries WHERE user=?').get(s.user).r}\n\n`);
  r.once('close', () => { mine.delete(me); if (!mine.size && live.get(s.user) === mine) live.delete(s.user); });
}
// Also ends the connections of sessions that were signed out.
setInterval(() => {
  const valid = db.prepare('SELECT 1 FROM sessions WHERE token=? AND expires>?');
  for (const mine of live.values()) for (const l of mine) if (valid.get(l.token, Date.now())) l.r.write('event: ping\ndata:\n\n'); else l.r.end();
}, PING).unref();

// One page of changes, about 1 MB at most. The page asks again while there is more.
function changes(user, since) {
  const now = Date.now(), entries = []; let rev = since, size = 0, more = false;
  for (const x of db.prepare('SELECT id,data,rev,at FROM entries WHERE user=? AND rev>? ORDER BY rev').iterate(user, since)) {
    if (size > 1024 * 1024) { more = true; break; }
    size += 40 + (x.data?.length || 0); rev = x.rev; entries.push([x.id, x.data && JSON.parse(x.data), x.rev, Math.max(0, now - x.at)]);
  }
  return { rev, more, entries };
}
// Requests in progress per account. Without a limit, one account could fill the server's memory.
const open = new Map(), AT_ONCE = 8;
function enter(user, r) {
  const n = open.get(user) || 0; if (n >= AT_ONCE) return false;
  open.set(user, n + 1);
  r.once('close', () => { const m = open.get(user) - 1; if (m) open.set(user, m); else open.delete(user); });
  return true;
}

const server = http.createServer(async (q, r) => {
  try {
    const url = new URL(q.url, 'http://x'), p = url.pathname, get = q.method === 'GET' || q.method === 'HEAD';
    if (p === '/healthz') return send(r, 200, 'ok');
    if (get && Object.hasOwn(STATIC, p)) return send(r, 200, STATIC[p].body, { 'Content-Type': STATIC[p].type, 'Cache-Control': 'no-cache' });
    if (!get && !sameSite(q)) return json(r, 403, { error: 'wrong origin' });
    if (p === '/login' && q.method === 'POST') return await login(q, r);
    if (p === '/login' && get) return send(r, 303, '', { Location: '/' });
    if (p === '/register' && q.method === 'POST') return await register(q, r);
    const s = sessionOf(q);
    if (p === '/register' && get) return s || !canRegister() ? send(r, 303, '', { Location: '/' }) : registerPage(r, 200);
    if (p === '/' && get) {
      if (!s) return loginPage(r, 200);
      const h = { 'Content-Type': 'text/html; charset=utf-8' };
      if (s.expires - Date.now() < SESSION - DAY) { db.prepare('UPDATE sessions SET expires=? WHERE token=?').run(Date.now() + SESSION, s.token); h['Set-Cookie'] = setCookie(q, s.raw, SESSION / 1000); }
      return send(r, 200, APP, h);
    }
    if (!p.startsWith('/api/')) return send(r, 404, 'Not found', { 'Content-Type': 'text/plain' });
    if (!s) return json(r, 401, { error: 'signed out' });
    if (p === '/api/live' && q.method === 'GET') return listen(q, r, s);
    if (!enter(s.user, r)) return json(r, 429, { error: 'too many requests at once' }, { Connection: 'close' });
    if (p === '/api/entries' && get) {
      const since = Math.max(0, parseInt(url.searchParams.get('since')) || 0);
      return json(r, 200, { user: s.name, build: BUILD, run: RUN, ...(isAdmin(s.user) && { admin: true, registration: registrationOn() }), ...changes(s.user, since) });
    }
    if (p === '/api/entries' && q.method === 'POST') {
      let b; try { b = JSON.parse(await body(q, 2.5 * 1024 * 1024)); } catch (e) { return json(r, e.code || 400, { error: 'bad request' }, { Connection: 'close' }); }
      // Checked again after the upload: the account may be gone by now and its number given to a new one.
      if (!sessionOf(q)) return json(r, 401, { error: 'signed out' });
      // Someone else has signed in to this browser since the page was opened. These entries aren't theirs.
      if (b?.user !== undefined && b.user !== s.name) return json(r, 409, { error: 'other account' });
      const done = save(s.user, b?.changes);
      return done ? json(r, 200, { ok: true, ...done }) : json(r, 400, { error: 'bad entries' });
    }
    if (p === '/api/weather' && get) {
      const code = url.searchParams.get('place'), city = Object.hasOwn(PLACES, code) && PLACES[code].c.find(c => c[0] === url.searchParams.get('city'));
      if (!city) return json(r, 404, { error: 'unknown place' });
      const w = await weather(city);
      return w ? json(r, 200, w) : json(r, 503, { error: 'no weather' });
    }
    if (p === '/api/password' && q.method === 'POST') return await changePassword(q, r, s);
    if (p === '/api/registration' && q.method === 'POST') {
      if (!isAdmin(s.user)) return json(r, 403, { error: 'admin only' });
      db.prepare("INSERT INTO settings VALUES('registration',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(url.searchParams.has('on') ? 'on' : 'off');
      return json(r, 200, { ok: true });
    }
    if (p === '/api/users') {
      if (!isAdmin(s.user)) return json(r, 403, { error: 'admin only' });
      if (get) return json(r, 200, { users: listUsers() });
      if (q.method === 'POST') {
        let b; try { b = JSON.parse(await body(q, 4096)); } catch (e) { return json(r, e.code || 400, { error: 'bad request' }, { Connection: 'close' }); }
        if (!sessionOf(q)) return json(r, 401, { error: 'signed out' });
        if (!isAdmin(s.user)) return json(r, 403, { error: 'admin only' });
        if (!deleteUser(b?.delete, b?.name)) return json(r, 409, { error: 'not deleted' });
        console.log(new Date().toISOString(), 'account deleted by the admin:', b.name);
        return json(r, 200, { ok: true });
      }
    }
    if (p === '/api/logout' && q.method === 'POST') {
      if (url.searchParams.has('all')) db.prepare('DELETE FROM sessions WHERE user=?').run(s.user); else db.prepare('DELETE FROM sessions WHERE token=?').run(s.token);
      return json(r, 200, { ok: true }, { 'Set-Cookie': setCookie(q, '', 0) });
    }
    json(r, 404, { error: 'not found' });
  } catch (e) {
    if (!e.code) console.error(e);
    if (!r.headersSent) json(r, typeof e.code === 'number' ? e.code : 500, { error: 'server error' }, { Connection: 'close' });
  }
});
server.requestTimeout = 30e3;
server.setTimeout(30e3); // drop connections where nothing moves
server.listen(PORT, LISTEN, () => {
  console.log('Planner is listening on port ' + PORT);
  if (!db.prepare('SELECT 1 FROM users').get()) console.log('No login exists yet. Create one with: docker compose exec planner node /app/server.js user <name>');
});
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(); server.closeAllConnections(); db.close(); process.exit(0); });
