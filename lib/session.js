// Who is playing: Google's ID token is checked once, then a signed cookie carries the session.
// Nothing is stored. The cookie holds a one-way tag made from the Google account id and a first name;
// the email address and the picture are never kept.
import crypto from 'node:crypto';

const DAYS = 14;
const secure = () => process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
let fallback;
export function secret() {
  if (process.env.SESSION_SECRET?.length >= 32) return process.env.SESSION_SECRET;
  if (secure()) throw new Error('SESSION_SECRET must be set to at least 32 characters');
  return (fallback ||= crypto.randomBytes(32).toString('hex'));
}
export const configured = () => !!process.env.GOOGLE_CLIENT_ID && (!secure() || process.env.SESSION_SECRET?.length >= 32);

const hmac = s => crypto.createHmac('sha256', secret()).update(s).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
export const sign = (kind, data) => { const b = Buffer.from(JSON.stringify(data)).toString('base64url'); return b + '.' + hmac(kind + ':' + b); };
export function unsign(kind, token) {
  const [b, m, extra] = String(token || '').split('.');
  if (!b || !m || extra !== undefined || !same(m, hmac(kind + ':' + b))) return null;
  try { const d = JSON.parse(Buffer.from(b, 'base64url')); return d.exp > Date.now() / 1000 ? d : null; } catch { return null; }
}
export const tag = s => hmac('user:' + s).slice(0, 16);

const name = k => (secure() ? '__Host-' : '') + k;
export const cookies = req => Object.fromEntries(String(req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c.length === 2));
export const cookie = (k, v, age) => `${name(k)}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure() ? '; Secure' : ''}`;
export const readCookie = (req, k) => cookies(req)[name(k)];
export const session = req => { try { return unsign('session', readCookie(req, 'du_session')); } catch { return null; } };
export const newSession = user => cookie('du_session', sign('session', { ...user, exp: Math.floor(Date.now() / 1000) + DAYS * 86400 }), DAYS * 86400);

// a request that changes something has to come from our own page
export function ownOrigin(req) { try { return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch { return false; } }

// ---- Google's signature on an ID token
let keys = { at: 0, ttl: 0, list: [] };
async function googleKeys(force) {
  const now = Date.now();
  if (!force && now - keys.at < keys.ttl) return keys.list;
  const r = await fetch(process.env.GOOGLE_CERTS_URL || 'https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error('Google keys: ' + r.status);
  const age = +(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600);
  keys = { at: now, ttl: age * 1000, list: (await r.json()).keys }; return keys.list;
}
export async function verifyGoogle(token, nonce, why = () => {}) { // why hears a short reason, never anything about the person
  const parts = String(token || '').split('.'); if (parts.length !== 3) return why('not-a-token'), null;
  let head, c; try { [head, c] = parts.slice(0, 2).map(p => JSON.parse(Buffer.from(p, 'base64url'))); } catch { return null; }
  if (head?.alg !== 'RS256') return null;
  const pick = l => l.find(k => k.kid === head.kid);
  let jwk = pick(await googleKeys()); if (!jwk && Date.now() - keys.at > 60000) jwk = pick(await googleKeys(true)); if (!jwk) return why('unknown-key'), null;
  const good = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  const now = Date.now() / 1000;
  if (good && c.aud !== process.env.GOOGLE_CLIENT_ID) return why('other-client'), null;
  if (good && !(c.exp > now - 30)) return why('expired'), null;
  if (!good || !['accounts.google.com', 'https://accounts.google.com'].includes(c.iss) || c.aud !== process.env.GOOGLE_CLIENT_ID || !(c.exp > now - 30) || c.iat > now + 60 || !c.sub) return why('invalid'), null;
  if (!nonce) return why('no-cookie'), null;
  if (!c.nonce || !same(c.nonce, nonce)) return why('nonce'), null;
  return { id: tag(c.sub), name: cleanName(c.given_name || c.name) };
}
export const cleanName = v => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 14) : '') || 'Driver';

export function json(res, code, body, set) { if (set) res.setHeader('Set-Cookie', set); res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); }
export async function body(req, max = 8192) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body; // Vercel has read it already
  let s = ''; for await (const c of req) { s += c; if (s.length > max) throw new Error('too big'); } return JSON.parse(s);
}
