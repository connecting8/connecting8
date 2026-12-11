import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from './server.js';
import { widgetData } from './public/logic.js';

let srv, base, dir;
const KEY = 'a'.repeat(32);
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c8-'));
  srv = createApp({ dataDir: dir });
  await new Promise((r) => srv.listen(0, r));
  base = `http://localhost:${srv.address().port}`;
});
after(() => { srv.closeAllConnections?.(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const put = (key, body) => fetch(`${base}/api/sync/${key}`, { method: 'PUT', body: JSON.stringify(body) });

test('sync: เริ่มว่าง → บันทึก → อ่านกลับได้', async () => {
  assert.deepEqual((await (await fetch(`${base}/api/sync/${KEY}`)).json()).items, []);
  const items = [{ id: '1', type: 'homework', title: 'คณิต', subject: 'คณิต', due: '2026-12-10', done: false }];
  assert.equal((await put(KEY, { items, subjects: ['คณิต'], updatedAt: 100 })).status, 200);
  const got = await (await fetch(`${base}/api/sync/${KEY}`)).json();
  assert.equal(got.items[0].title, 'คณิต'); assert.equal(got.updatedAt, 100);
});

test('sync: ข้อมูลเก่ากว่าที่เซิร์ฟเวอร์ถูกปฏิเสธ (409) พร้อมส่งฉบับล่าสุดกลับ', async () => {
  const r = await put(KEY, { items: [], updatedAt: 50 });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).updatedAt, 100);
});

test('sync: คีย์สั้น/แปลก และ body เสีย ถูกปฏิเสธ', async () => {
  assert.equal((await fetch(`${base}/api/sync/short`)).status, 404);
  assert.equal((await fetch(`${base}/api/sync/..%2F..%2Fetc`)).status, 404);
  assert.equal((await put('b'.repeat(32), { items: 'x', updatedAt: 1 })).status, 400);
});

test('widget: ย่อข้อมูลตามวันที่ที่ส่งมา', async () => {
  const w = await (await fetch(`${base}/api/widget/${KEY}?today=2026-12-11`)).json();
  assert.equal(w.homework.count, 1);
  assert.equal(w.homework.items[0].bucket, 'overdue');
  assert.equal(w.homework.items[0].meta, 'คณิต · เมื่อวาน');
});

test('widgetData: ปักหมุดขึ้นก่อน แล้วเรียงตามความเร่งด่วน และไม่รวมงานที่เสร็จแล้ว', () => {
  const now = new Date(2026, 11, 11, 10);
  const hw = (title, due, o = {}) => ({ type: 'homework', title, due, done: false, ...o });
  const w = widgetData({ items: [hw('c', '2026-12-20'), hw('b', '2026-12-11'), hw('pin', '2026-12-30', { widget: true }), hw('a', '2026-12-09'), hw('d', '2026-12-09', { done: true }),
    { type: 'bring', title: 'x', dir: 'to', done: true }, { type: 'bring', title: 'y', dir: 'to' }] }, now);
  assert.deepEqual(w.homework.items.map((i) => i.title), ['pin', 'a', 'b', 'c']);
  assert.deepEqual([w.bring.done, w.bring.total], [1, 2]);
});
