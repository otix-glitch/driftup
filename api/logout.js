import { cookie, ownOrigin, json } from '../lib/session.js';
export default function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  if (!ownOrigin(req)) return json(res, 403, { error: 'origin' });
  json(res, 200, { ok: true }, cookie('du_session', '', 0));
}
