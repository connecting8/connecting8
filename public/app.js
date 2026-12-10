import { initTasks } from './tasks.js';
import { initBuzzer } from './buzzer.js';

const tabs = { tasks: document.getElementById('tab-tasks'), buzz: document.getElementById('tab-buzz') };
document.querySelectorAll('nav button').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x === b));
    for (const [k, el] of Object.entries(tabs)) el.classList.toggle('hidden', k !== b.dataset.tab);
  })
);
initTasks();
initBuzzer();
