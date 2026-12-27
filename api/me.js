// Am I signed in? Also hands out what the sign-in button needs.
import crypto from 'node:crypto';
import { session, configured, cookie, json } from '../lib/session.js';
export default function handler(req, res) {
  const s = session(req);
  if (s) return json(res, 200, { user: { name: s.name } });
  if (!configured()) return json(res, 200, { user: null, clientId: null });
  const nonce = crypto.randomBytes(16).toString('base64url');
  json(res, 200, { user: null, clientId: process.env.GOOGLE_CLIENT_ID, nonce }, cookie('du_nonce', nonce, 3600));
}
