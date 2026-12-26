import http from 'node:http';
import {randomBytes, randomInt, createHmac, timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import express from 'express';
import {WebSocketServer} from 'ws';

const env = process.env;
function num(name, fallback) {
  const n = Number(env[name] || fallback);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive whole number`);
  return n;
}
const PORT = num('PORT', 5000), TTL = num('ROOM_TTL_SECONDS', 300) * 1000;
const MAX = num('MAX_FILE_SIZE_BYTES', 3221225472);
if (env.NODE_ENV === 'production' && !env.CLIENT_ORIGIN) throw new Error('Set CLIENT_ORIGIN to your site URL');
if (env.TURN_URL && !env.TURN_CREDENTIAL_SECRET && (!env.TURN_USERNAME || !env.TURN_CREDENTIAL))
  throw new Error('TURN_URL needs TURN_CREDENTIAL_SECRET or TURN_USERNAME and TURN_CREDENTIAL');

if (env.TURNSTILE_SECRET_KEY && !env.VITE_TURNSTILE_SITE_KEY) throw new Error('TURNSTILE_SECRET_KEY needs VITE_TURNSTILE_SITE_KEY');
async function human(token, ip) {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  if (typeof token !== 'string' || !token) return false;
  try {
    const body = new URLSearchParams({secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip});
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', body, signal: AbortSignal.timeout(10000)});
    return (await res.json()).success === true;
  } catch { return false; }
}

const RELAY_MAX = Number(env.RELAY_MAX_MB ?? 1024) * 1024 * 1024;
const app = express();
app.disable('x-powered-by');
// Application firewall: security headers and a per-address request limit.
const hits = new Map();
setInterval(() => hits.clear(), 60000).unref();
app.use((req, res, next) => {
  const ip = req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress;
  hits.set(ip, (hits.get(ip) || 0) + 1);
  if (hits.get(ip) > 600) return res.status(429).send('Too many requests');
  res.set({'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()', 'Strict-Transport-Security': 'max-age=31536000',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss: blob: https://api.web3forms.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});
  next();
});
const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
app.get('/api/health', (req, res) => res.json({ok: true}));
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(`${dist}/index.html`));
const server = http.createServer(app);
const wss = new WebSocketServer({server, path: '/ws', maxPayload: 300 * 1024,
  // In development any localhost or home-network port is accepted, because Vite
  // moves to 5174 and so on when 5173 is busy. Production allows only CLIENT_ORIGIN.
  verifyClient: ({origin}) => !env.CLIENT_ORIGIN || origin === env.CLIENT_ORIGIN
    || (env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin))});
wss.on('error', () => {});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Close the old FileGram terminal and run again.` : e.message);
  process.exit(1);
});

const rooms = new Map(), attempts = new Map(), expired = new Set();
const send = (ws, msg) => ws?.readyState === 1 && ws.send(JSON.stringify(msg));
const same = (a, b) => typeof b === 'string' && Buffer.byteLength(b) === a.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function iceServers() {
  const list = [];
  list.push({urls: (env.STUN_URLS || 'stun:stun.l.google.com:19302').split(',')});
  if (env.TURN_URL && !env.TURN_CREDENTIAL_SECRET) list.push({urls: env.TURN_URL.split(','), username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL});
  else if (env.TURN_URL) { // time-limited credentials (coturn use-auth-secret)
    const username = String(Math.floor(Date.now() / 1000) + 3600);
    const credential = createHmac('sha1', env.TURN_CREDENTIAL_SECRET).update(username).digest('base64');
    list.push({urls: env.TURN_URL.split(','), username, credential});
  }
  return list;
}
function device(ua = '') {
  const os = /iPhone|iPad|Android|Windows|Mac|Linux/.exec(ua)?.[0] || 'Unknown device';
  const browser = /Edg|OPR|Firefox|CriOS|Chrome|Safari/.exec(ua)?.[0] || 'browser';
  return `${os}, ${browser.replace('Edg', 'Edge').replace('CriOS', 'Chrome').replace('OPR', 'Opera')}`;
}
function limited(ip) {
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter(t => now - t < 60000);
  attempts.set(ip, [...recent, now].slice(-30));
  return recent.length >= 10;
}
function close(id, reason) {
  const room = rooms.get(id);
  if (!room) return;
  rooms.delete(id);
  clearTimeout(room.timer);
  for (const ws of [room.host, room.guest]) { send(ws, {type: 'closed', reason}); if (ws) ws.room = null; }
}

wss.on('connection', (ws, req) => {
  const ip = req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress;
  if ([...wss.clients].filter(c => c.ip === ip).length > 20) return ws.close(1008);
  ws.ip = ip;
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', async (raw, isBinary) => {
    if (isBinary) {
      const r = rooms.get(ws.room);
      if (!r?.relay) return;
      r.bytes += raw.length;
      if (r.bytes > RELAY_MAX * 1.1) return close(ws.room, 'Relay limit reached.');
      const peer = ws === r.host ? r.guest : r.host;
      if (peer?.readyState === 1) peer.send(raw, {binary: true});
      return;
    }
    if (raw.length > 64 * 1024) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    const room = rooms.get(ws.room);
    if (m.type === 'create' && !room) {
      if (limited(ip) || rooms.size > 1000) return send(ws, {type: 'error', message: 'Too many requests. Wait a minute.'});
      const ok = Array.isArray(m.files) && m.files.length && m.files.every(f => Number.isSafeInteger(f?.size) && f.size >= 0 && f.size <= MAX);
      if (!ok) return send(ws, {type: 'error', message: 'A file is too large or invalid.'});
      const id = randomBytes(12).toString('hex'), token = randomBytes(24).toString('hex');
      const code = Array.from({length: 8}, () => 'ABCDEFGHJKMNPQRSTVWXYZ23456789'[randomInt(30)]).join('');
      rooms.set(id, {host: ws, ip, from: device(req.headers['user-agent']), token, code, count: m.files.length, total: m.files.reduce((s, f) => s + f.size, 0),
        timer: setTimeout(() => { expired.add(code); setTimeout(() => expired.delete(code), 600000).unref(); close(id, 'This session has expired.'); }, TTL)});
      ws.room = id;
      send(ws, {type: 'created', id, token, code, expiresAt: Date.now() + TTL, ice: iceServers()});
    } else if (m.type === 'join' && !room && !ws.joining) {
      if (limited(ip)) return send(ws, {type: 'error', message: 'Too many attempts. Wait a minute.'});
      ws.joining = true;
      const passed = await human(m.captcha, ip);
      ws.joining = false;
      if (ws.readyState !== 1) return;
      if (!passed) return send(ws, {type: 'error', message: 'Verification failed. Try again.'});
      const code = String(m.code || '').toUpperCase();
      const found = [...rooms].find(([id, r]) => code ? r.code === code : id === m.id && same(r.token, m.token));
      if (!found) return send(ws, {type: 'error', message: expired.has(code) ? 'This pairing code has expired. Ask the sender to generate a new code.' : code ? 'Invalid pairing code. Please check the code and try again.' : 'This transfer session is unavailable. Ask the sender for a new QR code.'});
      // Single receiver: this check and the claim below run without an await, so they are atomic.
      if (found[1].guest) return send(ws, {type: 'error', message: 'This transfer session is already connected to another device.'});
      const [id, r] = found;
      r.guest = ws; ws.room = id;
      send(ws, {type: 'pending', from: r.from, count: r.count, total: r.total});
      send(r.host, {type: 'request', network: ip === r.ip ? 'Same internet connection as this device' : 'Different internet connection from this device', device: device(req.headers['user-agent'])});
    } else if (room && room.host === ws && m.type === 'approve' && room.guest) {
      room.approved = true;
      clearTimeout(room.timer);
      room.timer = setTimeout(() => close(ws.room, 'Session ended.'), 6 * 3600 * 1000);
      send(room.guest, {type: 'approved', ice: iceServers()});
      send(ws, {type: 'start'});
    } else if (room && room.host === ws && m.type === 'reject') close(ws.room, 'The sender rejected the request.');
    else if (room?.approved && m.type === 'relay' && !room.relay) {
      if (room.total > RELAY_MAX) return close(ws.room, 'This network blocks a direct connection, and the files are over the relay limit. Use a hotspot or send smaller files.');
      room.relay = true; room.bytes = 0;
      for (const peer of [room.host, room.guest]) send(peer, {type: 'relay'});
    }
    else if (room?.approved && m.type === 'signal') send(ws === room.host ? room.guest : room.host, {type: 'signal', data: m.data});
  });
  ws.on('close', () => {
    const room = rooms.get(ws.room);
    if (!room) return;
    // A receiver that leaves before approval frees the seat, so the same QR keeps working.
    if (room.guest === ws && !room.approved) { room.guest = null; send(room.host, {type: 'left'}); }
    else close(ws.room, 'The other device disconnected. Keep both screens on and FileGram open, then try again.');
  });
});
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } }
  for (const [ip, list] of attempts) if (Date.now() - list.at(-1) > 60000) attempts.delete(ip);
}, 30000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`FileGram on port ${PORT}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  for (const ws of wss.clients) ws.close(1001);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
});
