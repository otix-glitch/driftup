import { verifyGoogle, newSession, cookie, readCookie, ownOrigin, configured, json, body } from '../lib/session.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  if (!ownOrigin(req)) return json(res, 403, { error: 'origin' });
  if (!configured()) return json(res, 503, { error: 'not_configured' });
  let user, why = 'invalid'; try { user = await verifyGoogle((await body(req)).credential, readCookie(req, 'du_nonce'), r => { why = r; }); } catch (e) { console.error('sign-in check failed:', e.message); return json(res, 502, { error: 'try_again' }); }
  if (!user) { console.warn('sign-in refused:', why); return json(res, 401, { error: 'invalid', why }); }
  json(res, 200, { user: { name: user.name } }, [newSession(user), cookie('du_nonce', '', 0)]);
}
