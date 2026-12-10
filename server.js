import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './rooms.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  if (p === '/teacher') p = '/teacher.html';
  const file = path.join(root, p);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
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

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`เปิดที่ http://localhost:${port}  (หน้าครู: /teacher)`));
