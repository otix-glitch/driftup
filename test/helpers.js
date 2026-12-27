import crypto from 'node:crypto'; import http from 'node:http';
export const key = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), CLIENT = 'test-client.apps.googleusercontent.com';
const b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export function idToken(claims = {}, { k = key.privateKey, head = {} } = {}) { const now = Math.floor(Date.now() / 1000), s = b({ alg: 'RS256', kid: 'k1', ...head }) + '.' + b({ iss: 'https://accounts.google.com', aud: CLIENT, sub: '1', given_name: 'Ada', email: 'ada@example.com', iat: now, exp: now + 3600, ...claims }); return s + '.' + crypto.sign('RSA-SHA256', Buffer.from(s), k).toString('base64url'); }
export const certs = port => new Promise(ok => { const s = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ keys: [{ ...key.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] })); }).listen(port, () => ok(s)); });
