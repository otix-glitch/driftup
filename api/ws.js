import http from 'node:http';
import { attach } from '../lib/live.js';
const server = http.createServer((req, res) => { res.statusCode = 426; res.end('WebSocket only'); });
attach(server);
export default server;
