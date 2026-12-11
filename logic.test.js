import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysUntil, bucketOf, dueLabel, groupHomework, groupBring, bringProgress, clearBring, migrate } from './public/logic.js';

const now = new Date(2026, 11, 11, 10, 0); // 11 ธ.ค. 2026
const hw = (o) => ({ id: o.title, type: 'homework', done: false, ...o });

test('daysUntil และ bucket', () => {
  assert.equal(daysUntil('2026-12-11', now), 0);
  assert.equal(daysUntil('2026-12-10', now), -1);
  assert.equal(daysUntil('2027-01-01', now), 21);
  assert.equal(daysUntil('', now), null);
  assert.equal(bucketOf(hw({ title: 'a', due: '2026-12-09' }), now), 'overdue');
  assert.equal(bucketOf(hw({ title: 'a', due: '2026-12-12' }), now), 'tomorrow');
  assert.equal(bucketOf(hw({ title: 'a', due: '2026-12-20' }), now), 'later');
  assert.equal(bucketOf(hw({ title: 'a' }), now), 'none');
  assert.equal(bucketOf(hw({ title: 'a', due: '2026-12-09', done: true }), now), 'done');
});

test('ป้ายกำหนดส่ง', () => {
  assert.equal(dueLabel({ due: '2026-12-10' }, now), 'เมื่อวาน');
  assert.equal(dueLabel({ due: '2026-12-08' }, now), 'เกิน 3 วัน');
  assert.equal(dueLabel({ due: '2026-12-11', time: '20:00' }, now), 'วันนี้ 20:00');
  assert.equal(dueLabel({ due: '2026-12-12', time: '08:00' }, now), 'พรุ่งนี้ 08:00');
  assert.equal(dueLabel({ due: '2026-12-18' }, now), '18 ธ.ค.');
  assert.equal(dueLabel({}, now), 'ไม่มีกำหนด');
});

test('จัดกลุ่มการบ้าน เรียงตามวัน และกรองวิชาได้', () => {
  const items = [
    hw({ title: 'ช', due: '2026-12-18', subject: 'สังคม' }),
    hw({ title: 'ก', due: '2026-12-10', subject: 'คณิต' }),
    hw({ title: 'ข', due: '2026-12-11', time: '20:00', subject: 'วิทย์' }),
    hw({ title: 'ค', due: '2026-12-11', time: '08:00', subject: 'อังกฤษ' }),
    hw({ title: 'ง', due: '2026-12-11', subject: 'วิทย์', done: true }),
    { id: 'b', type: 'bring', title: 'x' },
  ];
  const g = groupHomework(items, now);
  assert.deepEqual(g.map((x) => x.key), ['overdue', 'today', 'later', 'done']);
  assert.deepEqual(g[1].items.map((i) => i.title), ['ค', 'ข']);
  assert.deepEqual(groupHomework(items, now, 'วิทย์').map((x) => x.key), ['today', 'done']);
});

test('ของที่ต้องเอาไป: แยกทิศทาง นับความคืบหน้า และล้างเครื่องหมาย', () => {
  const items = [
    { id: '1', type: 'bring', title: 'a', dir: 'to', done: true },
    { id: '2', type: 'bring', title: 'b', dir: 'to', done: false },
    { id: '3', type: 'bring', title: 'c', dir: 'home', done: true },
  ];
  assert.deepEqual(groupBring(items).map((g) => g.key), ['to', 'home']);
  assert.deepEqual(bringProgress(items), { done: 1, total: 2 });
  assert.ok(clearBring(items).every((i) => !i.done));
});

test('migrate ข้อมูลเวอร์ชันแรก', () => {
  const [m] = migrate([{ id: 'x', title: 'งาน', due: '2026-12-12', done: true }]);
  assert.equal(m.type, 'homework'); assert.equal(m.done, true); assert.equal(m.source, 'self');
});
