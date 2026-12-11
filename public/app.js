import { initBuzzer } from './buzzer.js';
import { initPlanner } from './planner.js';
import { initSync, syncKey } from './sync.js';

const $ = (id) => document.getElementById(id);
const planner = initPlanner();
initBuzzer();

// สลับระหว่างหน้างาน กับหน้าแข่งกดปุ่ม
const toggle = (buzz) => {
  $('view-list').classList.toggle('hidden', buzz);
  $('view-buzz').classList.toggle('hidden', !buzz);
  $('fab').classList.toggle('hidden', buzz);
};
$('open-buzz').onclick = () => toggle(true);
$('close-buzz').onclick = () => toggle(false);

// ซิงก์ + ตั้งค่าวิดเจ็ต
const STATUS = {
  ok: 'ซิงก์แล้ว ✓', pending: 'กำลังซิงก์…', error: 'ซิงก์ไม่สำเร็จ',
  offline: 'ออฟไลน์ — ใช้งานได้ตามปกติ จะซิงก์เมื่อเชื่อมต่อได้',
};
const sync = initSync(planner, (s) => { $('sync-status').textContent = STATUS[s] || ''; });

async function scriptText() {
  const src = await (await fetch('/widget/scriptable.js')).text();
  return src.replace('__BASE__', location.origin).replace('__KEY__', syncKey());
}
function copy(text) {
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  t.remove(); return ok;
}
$('open-settings').onclick = async () => {
  $('sync-key').value = syncKey();
  $('copy-msg').textContent = '';
  $('settings').classList.remove('hidden');
  try { $('script-text').value = await scriptText(); } catch { $('script-text').value = ''; }
};
$('close-settings').onclick = () => $('settings').classList.add('hidden');
$('copy-script').onclick = async () => {
  try {
    const text = await scriptText();
    $('script-text').value = text;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = copy(text); }
    $('copy-msg').textContent = ok ? 'คัดลอกแล้ว ไปวางใน Scriptable ได้เลย' : 'คัดลอกอัตโนมัติไม่ได้ กดเปิด "ข้อความสคริปต์" ด้านล่างแล้วคัดลอกเอง';
    if (location.hostname === 'localhost') $('copy-msg').textContent += ' (หมายเหตุ: ที่อยู่ localhost ใช้ได้เฉพาะบนคอม เปิดจากมือถือด้วย IP ของคอมแทน)';
  } catch { $('copy-msg').textContent = 'ต้องออนไลน์เพื่อคัดลอกสคริปต์'; }
};
$('link-btn').onclick = async () => {
  try { await sync.link($('link-key').value.trim()); $('sync-key').value = syncKey(); $('link-msg').textContent = 'เชื่อมต่อแล้ว'; }
  catch (e) { $('link-msg').textContent = e.message || 'เชื่อมต่อไม่ได้'; }
};

// ออฟไลน์: service worker ใช้ได้บน https หรือ localhost เท่านั้น
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
