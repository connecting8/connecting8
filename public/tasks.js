// งานของนักเรียน: เก็บในเครื่อง (localStorage) ก่อน
// รูปแบบข้อมูลมี source ไว้รองรับ "งานที่ครูสั่ง" ในอนาคต (source: 'self' | 'teacher')
const KEY = 'c8.tasks';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (t) => localStorage.setItem(KEY, JSON.stringify(t));

export function initTasks() {
  const list = document.getElementById('task-list');
  const form = document.getElementById('task-form');
  let tasks = load();

  function render() {
    save(tasks);
    list.replaceChildren();
    const sorted = [...tasks].sort((a, b) => a.done - b.done || (a.due || '9').localeCompare(b.due || '9'));
    if (!sorted.length) list.innerHTML = '<p class="msg">ยังไม่มีงาน 🎉</p>';
    for (const t of sorted) {
      const el = document.createElement('div');
      el.className = 'card' + (t.done ? ' done' : '');
      const cb = Object.assign(document.createElement('input'), { type: 'checkbox', checked: t.done });
      cb.style.width = 'auto';
      cb.onchange = () => { t.done = cb.checked; render(); };
      const label = document.createElement('span');
      label.textContent = t.title;
      const due = document.createElement('small');
      due.textContent = t.due || '';
      const del = Object.assign(document.createElement('button'), { textContent: '✕', className: 'ghost' });
      del.onclick = () => { tasks = tasks.filter((x) => x !== t); render(); };
      el.append(cb, label, due, del);
      list.append(el);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = form.querySelector('#task-title');
    const due = form.querySelector('#task-due');
    tasks.push({ id: crypto.randomUUID(), title: title.value.trim(), due: due.value, done: false, source: 'self' });
    form.reset();
    render();
  });
  render();
}
