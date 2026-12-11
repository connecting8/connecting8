import {
  todayLabel, groupHomework, groupBring, bringProgress, clearBring, dueLabel,
  DEFAULT_SUBJECTS, migrate, uid,
} from './logic.js';

const KEY = 'c8.items.v2', SUBJ = 'c8.subjects', OLD = 'c8.tasks', UPD = 'c8.updatedAt';
const $ = (id) => document.getElementById(id);
const CHECK = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7.5l2.7 2.7L11 4.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

export function initPlanner() {
  let items = read(KEY, null);
  if (!items) items = migrate(read(OLD, []));
  let subjects = read(SUBJ, DEFAULT_SUBJECTS);
  let tab = 'homework', filter = null, editing = null, formType = 'homework', formSubject = '', formDir = 'to';
  let updatedAt = Number(localStorage.getItem(UPD)) || (items.length ? Date.now() : 0);
  const persist = () => {
    localStorage.setItem(KEY, JSON.stringify(items)); localStorage.setItem(SUBJ, JSON.stringify(subjects));
    localStorage.setItem(UPD, String(updatedAt));
  };
  const api = {
    onChange: () => {},
    getDoc: () => ({ items, subjects, updatedAt }),
    setDoc: (d) => { // ข้อมูลจากเซิร์ฟเวอร์ทับเครื่องนี้ (ไม่ต้องส่งกลับ)
      items = d.items || []; subjects = d.subjects || subjects; updatedAt = d.updatedAt || 0; persist(); render();
    },
  };
  const save = () => { updatedAt = Date.now(); persist(); api.onChange(); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function row(it, now) {
    const r = el('div', 'item' + (it.done ? ' done' : ''));
    const c = el('button', 'check'); c.type = 'button'; c.innerHTML = CHECK; c.setAttribute('aria-label', 'เสร็จแล้ว');
    c.onclick = (e) => { e.stopPropagation(); it.done = !it.done; save(); render(); };
    const t = el('div', 'txt');
    t.append(el('div', 't', it.title));
    const meta = it.type === 'homework'
      ? [it.subject, dueLabel(it, now)].filter(Boolean).join(' · ')
      : (it.due ? dueLabel(it, now) : '');
    if (meta) t.append(el('div', 'm', meta));
    if (it.note) t.append(el('div', 'n', it.note));
    r.append(c, t);
    r.onclick = () => openSheet(it);
    return r;
  }

  function render() {
    const now = new Date();
    $('today').textContent = todayLabel(now);
    $('title').textContent = tab === 'homework' ? 'การบ้าน ✏️' : 'ของที่ต้องเอาไป 🎒';
    document.querySelectorAll('#seg button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));

    const f = $('filters'); f.replaceChildren();
    f.classList.toggle('hidden', tab !== 'homework');
    if (tab === 'homework') {
      for (const s of [null, ...subjects]) {
        const c = el('button', 'chip' + (filter === s ? ' on' : ''), s ?? 'ทั้งหมด'); c.type = 'button';
        c.onclick = () => { filter = s; render(); }; f.append(c);
      }
    }
    const p = bringProgress(items);
    $('progress').classList.toggle('hidden', tab !== 'bring' || !p.total);
    $('progress-text').textContent = `เตรียมแล้ว ${p.done} จาก ${p.total} ชิ้น`;

    const list = $('list'); list.replaceChildren();
    const groups = tab === 'homework' ? groupHomework(items, now, filter) : groupBring(items);
    if (!groups.length) {
      list.append(el('p', 'empty', tab === 'homework' ? 'ยังไม่มีการบ้าน 🎉' : 'ยังไม่มีของที่ต้องเอาไป'));
      return;
    }
    for (const g of groups) {
      const s = el('div', 'section ' + g.key);
      s.append(el('h2', '', `${g.label} · ${g.items.length}`));
      const box = el('div', 'group');
      g.items.forEach((it) => box.append(row(it, now)));
      s.append(box); list.append(s);
    }
  }

  // ---------- หน้าเพิ่ม/แก้ ----------
  function drawSubjects() {
    const w = $('f-subjects'); w.replaceChildren();
    for (const s of subjects) {
      const c = el('button', 'chip' + (formSubject === s ? ' on' : ''), s); c.type = 'button';
      c.onclick = () => { formSubject = formSubject === s ? '' : s; drawSubjects(); }; w.append(c);
    }
    const add = el('button', 'chip', '+ เพิ่มวิชา'); add.type = 'button';
    add.onclick = () => {
      const n = (prompt('ชื่อวิชา') || '').trim().slice(0, 12);
      if (n && !subjects.includes(n)) { subjects.push(n); formSubject = n; save(); drawSubjects(); }
    };
    w.append(add);
  }
  function setFormType(t) {
    formType = t;
    document.querySelectorAll('#type-seg button').forEach((b) => b.classList.toggle('on', b.dataset.type === t));
    $('f-subject-wrap').classList.toggle('hidden', t !== 'homework');
    $('f-dir-wrap').classList.toggle('hidden', t !== 'bring');
  }
  function setDir(d) {
    formDir = d;
    document.querySelectorAll('#f-dir button').forEach((b) => b.classList.toggle('on', b.dataset.dir === d));
  }
  function openSheet(it) {
    editing = it || null;
    $('sheet-title').textContent = it ? 'แก้ไขรายการ' : 'เพิ่มรายการ';
    $('delete').classList.toggle('hidden', !it);
    setFormType(it ? it.type : tab);
    formSubject = it?.subject || ''; setDir(it?.dir || 'to');
    $('f-title').value = it?.title || ''; $('f-due').value = it?.due || '';
    $('f-time').value = it?.time || ''; $('f-note').value = it?.note || '';
    $('f-widget').checked = !!it?.widget;
    drawSubjects();
    $('sheet').classList.remove('hidden'); $('sheet').scrollTop = 0; $('f-title').focus();
  }
  const closeSheet = () => $('sheet').classList.add('hidden');

  document.querySelectorAll('#seg button').forEach((b) => b.onclick = () => { tab = b.dataset.tab; render(); });
  document.querySelectorAll('#type-seg button').forEach((b) => b.onclick = () => setFormType(b.dataset.type));
  document.querySelectorAll('#f-dir button').forEach((b) => b.onclick = () => setDir(b.dataset.dir));
  $('fab').onclick = () => openSheet(null);
  $('cancel').onclick = closeSheet;
  $('clear-bring').onclick = () => { items = clearBring(items); save(); render(); };
  $('delete').onclick = () => {
    if (editing && confirm('ลบรายการนี้?')) { items = items.filter((x) => x !== editing); save(); closeSheet(); render(); }
  };
  $('item-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const data = {
      type: formType, title: $('f-title').value.trim(), subject: formType === 'homework' ? formSubject : '',
      dir: formType === 'bring' ? formDir : undefined, due: $('f-due').value, time: $('f-time').value,
      note: $('f-note').value.trim(), widget: $('f-widget').checked,
    };
    if (!data.title) return;
    if (editing) Object.assign(editing, data);
    else items.push({ id: uid(), done: false, source: 'self', ...data });
    tab = formType; save(); closeSheet(); render();
  });

  persist();
  render();
  return api;
}
