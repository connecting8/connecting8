// ตรรกะล้วนๆ ของแอปจัดการงาน (ไม่แตะ DOM เพื่อให้ทดสอบได้)
export const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export const todayLabel = (now = new Date()) => `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;

// จำนวนวันจากวันนี้ถึงวันกำหนด (ติดลบ = เลยกำหนด) ; null ถ้าไม่มีกำหนด
export function daysUntil(due, now = new Date()) {
  if (!due) return null;
  const [y, m, d] = due.split('-').map(Number);
  const a = Date.UTC(y, m - 1, d);
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}

export function bucketOf(item, now = new Date()) {
  if (item.done) return 'done';
  const n = daysUntil(item.due, now);
  if (n === null) return 'none';
  if (n < 0) return 'overdue';
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return 'later';
}

export const BUCKETS = [
  ['overdue', 'เกินกำหนด'], ['today', 'วันนี้'], ['tomorrow', 'พรุ่งนี้'],
  ['later', 'ภายหลัง'], ['none', 'ไม่มีกำหนด'], ['done', 'เสร็จแล้ว'],
];

export function dueLabel(item, now = new Date()) {
  const n = daysUntil(item.due, now);
  if (n === null) return 'ไม่มีกำหนด';
  const t = item.time ? ` ${item.time}` : '';
  if (n < -1) return `เกิน ${-n} วัน`;
  if (n === -1) return 'เมื่อวาน';
  if (n === 0) return `วันนี้${t}`;
  if (n === 1) return `พรุ่งนี้${t}`;
  const [, m, d] = item.due.split('-').map(Number);
  return `${d} ${SHORT[m - 1]}${t}`;
}

const byDue = (a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.time || '').localeCompare(b.time || '');

// การบ้าน → [{key,label,items}] เฉพาะกลุ่มที่มีรายการ
export function groupHomework(items, now = new Date(), subject = null) {
  const hw = items.filter((i) => i.type === 'homework' && (!subject || i.subject === subject));
  return BUCKETS.map(([key, label]) => ({
    key, label, items: hw.filter((i) => bucketOf(i, now) === key).sort(byDue),
  })).filter((g) => g.items.length);
}

export function groupBring(items) {
  const b = items.filter((i) => i.type === 'bring');
  return [
    { key: 'to', label: 'เอาไปโรงเรียน', items: b.filter((i) => i.dir !== 'home') },
    { key: 'home', label: 'ลืมไว้ที่โรงเรียน · เอากลับบ้าน', items: b.filter((i) => i.dir === 'home') },
  ].filter((g) => g.items.length);
}

export function bringProgress(items) {
  const to = items.filter((i) => i.type === 'bring' && i.dir !== 'home');
  return { done: to.filter((i) => i.done).length, total: to.length };
}

export function clearBring(items) {
  return items.map((i) => (i.type === 'bring' ? { ...i, done: false } : i));
}

export const DEFAULT_SUBJECTS = ['คณิต', 'วิทย์', 'ไทย', 'อังกฤษ', 'สังคม'];

// แปลงข้อมูลเก่า (c8.tasks จากเวอร์ชันแรก) เป็นรูปแบบใหม่
export function migrate(oldTasks) {
  return (oldTasks || []).map((t) => ({
    id: t.id, type: 'homework', title: t.title, subject: '', due: t.due || '', time: '',
    note: '', done: !!t.done, widget: false, source: t.source || 'self',
  }));
}

// รหัสสุ่ม ใช้ getRandomValues เพราะ crypto.randomUUID ใช้ไม่ได้บนหน้า http (ไม่ใช่ localhost)
export function uid(bytes = 8) {
  const a = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ข้อมูลย่อสำหรับวิดเจ็ต: การบ้านที่ยังไม่เสร็จ (ปักหมุดก่อน แล้วเรียงตามกำหนด) + ของที่ต้องเอาไป
export function widgetData(doc, now = new Date()) {
  const items = doc.items || [];
  const order = { overdue: 0, today: 1, tomorrow: 2, later: 3, none: 4 };
  const open = items
    .filter((i) => i.type === 'homework' && !i.done)
    .map((i) => ({ i, b: bucketOf(i, now) }))
    .sort((x, y) => (y.i.widget ? 1 : 0) - (x.i.widget ? 1 : 0) || order[x.b] - order[y.b] || byDue(x.i, y.i));
  const to = items.filter((i) => i.type === 'bring' && i.dir !== 'home');
  return {
    updatedAt: doc.updatedAt || 0,
    today: todayLabel(now),
    homework: {
      count: open.length,
      items: open.slice(0, 12).map(({ i, b }) => ({
        title: i.title, meta: [i.subject, dueLabel(i, now)].filter(Boolean).join(' · '), bucket: b, pinned: !!i.widget,
      })),
    },
    bring: {
      done: to.filter((i) => i.done).length, total: to.length,
      items: to.slice(0, 12).map((i) => ({ title: i.title, done: !!i.done })),
    },
  };
}
