// Puts the rooms behind a WebSocket. Only signed-in players, and only from our own page.
import { WebSocketServer } from 'ws';
import { session, ownOrigin } from './session.js';
import { openBus } from './bus.js';
import { Hub } from './hub.js';
export function attach(server, opt) {
  let hub; const ready = () => (hub ||= openBus().then(b => new Hub(b, opt)).catch(e => { hub = null; throw e; }));
  const wss = new WebSocketServer({ server, maxPayload: 8192, verifyClient: ({ req }, done) => { if (!ownOrigin(req)) return done(false, 403); if (!session(req)) return done(false, 401); done(true); } });
  wss.on('connection', async (ws, req) => { const early = [], hold = d => { if (early.length < 20) early.push(d); }; ws.on('message', hold); ws.on('error', () => {});
    try { const h = await ready(); ws.off('message', hold); if (ws.readyState !== 1) return; h.open(ws, session(req), new URL(req.url, 'http://x').searchParams.get('resume')); for (const d of early) ws.emit('message', d); } catch (e) { console.error('live:', e.message); ws.close(1013, 'try again'); } });
  return { wss, ready };
}
