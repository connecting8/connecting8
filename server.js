import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './rooms.js';
import { widgetData } from './public/logic.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png',
};


// ---------- ซิงก์ข้อมูล (สำหรับวิดเจ็ตและใช้หลายเครื่อง) ----------
const KEY_RE = /^[A-Za-z0-9]{20,64}$/;
const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

export function createApp({ dataDir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'data') } = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  const fileOf = (key) => path.join(dataDir, `${key}.json`);
  const load = (key) => { try { return JSON.parse(fs.readFileSync(fileOf(key), 'utf8')); } catch { return null; } };

  function api(req, res, url) {
    const m = url.pathname.match(/^\/api\/(sync|widget)\/([^/]+)$/);
    if (!m || !KEY_RE.test(m[2])) return json(res, 404, { error: 'not found' });
    const [, kind, key] = m;
    if (kind === 'sync' && req.method === 'GET') {
      return json(res, 200, load(key) || { items: [], subjects: null, updatedAt: 0 });
    }
    if (kind === 'sync' && req.method === 'PUT') {
      let size = 0; const chunks = [];
      req.on('data', (c) => { size += c.length; if (size > 1e6) req.destroy(); else chunks.push(c); });
      req.on('end', () => {
        let b;
        try { b = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return json(res, 400, { error: 'bad json' }); }
        if (!Array.isArray(b.items) || b.items.length > 2000 || typeof b.updatedAt !== 'number') return json(res, 400, { error: 'bad body' });
        const cur = load(key);
        if (cur && cur.updatedAt > b.updatedAt) return json(res, 409, cur); // เซิร์ฟเวอร์ใหม่กว่า
        const doc = { items: b.items, subjects: Array.isArray(b.subjects) ? b.subjects.slice(0, 50) : null, updatedAt: b.updatedAt };
        const tmp = fileOf(key) + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(doc)); fs.renameSync(tmp, fileOf(key));
        return json(res, 200, { ok: true });
      });
      return;
    }
    if (kind === 'widget' && req.method === 'GET') {
      const t = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('today') || '') ? url.searchParams.get('today') : null;
      const now = t ? new Date(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10), 12) : new Date();
      return json(res, 200, widgetData(load(key) || { items: [] }, now));
    }
    return json(res, 405, { error: 'method not allowed' });
  }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/teacher') p = '/teacher.html';
  const file = path.join(root, p);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const rooms = new Map(); // code -> { room, host: ws, sockets: Map<id, ws> }
let nextId = 1;

function newCode() {
  let c;
  do { c = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(c));
  return c;
}
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
function broadcast(entry) {
  const snap = { type: 'state', ...entry.room.snapshot() };
  send(entry.host, snap);
  for (const ws of entry.sockets.values()) send(ws, snap);
}

const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws) => {
  const id = nextId++;
  let entry = null;
  let isHost = false;

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'host') {
      const code = newCode();
      entry = { room: new Room(code), host: ws, sockets: new Map() };
      rooms.set(code, entry);
      isHost = true;
      broadcast(entry);
    } else if (m.type === 'join') {
      const e = rooms.get(String(m.code));
      const name = String(m.name || '').trim().slice(0, 20);
      if (!e || !name) return send(ws, { type: 'error', message: 'ไม่พบห้อง หรือยังไม่ได้ใส่ชื่อ' });
      entry = e;
      entry.room.join(id, name);
      entry.sockets.set(id, ws);
      send(ws, { type: 'joined' });
      broadcast(entry);
    } else if (!entry) {
      return;
    } else if (isHost && m.type === 'start') {
      entry.room.start(); broadcast(entry);
    } else if (isHost && m.type === 'reset') {
      entry.room.reset(); broadcast(entry);
    } else if (!isHost && m.type === 'press') {
      if (entry.room.press(id)) broadcast(entry);
    }
  });

  ws.on('close', () => {
    if (!entry) return;
    if (isHost) {
      for (const s of entry.sockets.values()) send(s, { type: 'closed' });
      rooms.delete(entry.room.code);
    } else {
      entry.room.leave(id);
      entry.sockets.delete(id);
      broadcast(entry);
    }
  });
});

  return server;
}

import { pathToFileURL } from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`เปิดที่ http://localhost:${port}  (หน้าครู: /teacher)`));
}
