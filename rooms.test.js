import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from './rooms.js';

test('เรียงอันดับตามเวลากด และกดซ้ำไม่นับ', () => {
  const r = new Room('1234');
  r.join(1, 'ก'); r.join(2, 'ข');
  assert.equal(r.press(1, 100), false, 'ยังไม่เริ่มต้องกดไม่ได้');
  r.start(1000);
  assert.equal(r.press(2, 1250), true);
  assert.equal(r.press(1, 1400), true);
  assert.equal(r.press(2, 1500), false);
  assert.deepEqual(r.snapshot().presses, [{ name: 'ข', ms: 250 }, { name: 'ก', ms: 400 }]);
  r.reset();
  assert.equal(r.snapshot().presses.length, 0);
});
