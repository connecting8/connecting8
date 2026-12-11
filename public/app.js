import { initBuzzer } from './buzzer.js';
import { initPlanner } from './planner.js';

const $ = (id) => document.getElementById(id);
initPlanner();
initBuzzer();

// สลับระหว่างหน้างาน กับหน้าแข่งกดปุ่ม
const toggle = (buzz) => {
  $('view-list').classList.toggle('hidden', buzz);
  $('view-buzz').classList.toggle('hidden', !buzz);
  $('fab').classList.toggle('hidden', buzz);
};
$('open-buzz').onclick = () => toggle(true);
$('close-buzz').onclick = () => toggle(false);
