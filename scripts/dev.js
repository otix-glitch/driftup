// The whole site on your own computer: npm run dev, then open http://localhost:3000
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { attach } from '../lib/live.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), pub = path.join(root, 'public'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const headers = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'))).headers[0].headers, api = {}; for (const n of ['me', 'login', 'logout', 'save']) api['/api/' + n] = (await import(`../api/${n}.js`)).default;
const server = http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname; for (const h of headers) res.setHeader(h.key, h.value);
  if (api[p]) return api[p](req, res);
  const f = path.normalize(path.join(pub, p === '/' ? 'index.html' : decodeURIComponent(p))); if (!f.startsWith(pub + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
attach(server, process.env.LIFE ? { life: +process.env.LIFE } : {});
server.listen(+process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
