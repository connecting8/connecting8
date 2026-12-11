// ซิงก์ข้อมูลไปเซิร์ฟเวอร์ (ให้วิดเจ็ตอ่านได้) โดยแอปยังใช้งานออฟไลน์ได้เต็มที่
import { uid } from './logic.js';

const K = 'c8.syncKey';
export const syncKey = () => {
  let k = localStorage.getItem(K);
  if (!k) { k = uid(16); localStorage.setItem(K, k); }
  return k;
};

export function initSync(planner, onStatus = () => {}) {
  let timer;
  const url = () => `/api/sync/${syncKey()}`;

  async function push() {
    try {
      const r = await fetch(url(), { method: 'PUT', body: JSON.stringify(planner.getDoc()) });
      if (r.status === 409) planner.setDoc(await r.json());
      onStatus(r.ok || r.status === 409 ? 'ok' : 'error');
    } catch { onStatus('offline'); }
  }
  async function pull() {
    try {
      const s = await (await fetch(url())).json();
      const mine = planner.getDoc();
      if (s.updatedAt > mine.updatedAt) planner.setDoc(s);
      else if (mine.updatedAt > s.updatedAt) await push();
      onStatus('ok');
    } catch { onStatus('offline'); }
  }
  // เชื่อมกับรหัสของอีกเครื่อง: ใช้ข้อมูลบนเซิร์ฟเวอร์ทับเครื่องนี้
  async function link(key) {
    if (!/^[A-Za-z0-9]{20,64}$/.test(key)) throw new Error('รหัสไม่ถูกต้อง');
    localStorage.setItem(K, key);
    planner.setDoc(await (await fetch(url())).json());
    onStatus('ok');
  }

  planner.onChange = () => { onStatus('pending'); clearTimeout(timer); timer = setTimeout(push, 800); };
  addEventListener('online', pull);
  pull();
  return { link, pull };
}
