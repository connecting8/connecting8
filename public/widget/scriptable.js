// Connecting8 – วิดเจ็ตสำหรับแอป Scriptable (iPhone)
// Parameter ของวิดเจ็ต: เว้นว่าง = การบ้าน, "bring" = ของที่ต้องเอาไป
const BASE = "__BASE__";
const KEY = "__KEY__";

const INK = new Color("#0E2B1B"), SUB = new Color("#58786A"), RED = new Color("#FF5A5F"), AMBER = new Color("#F08A00"), GREEN = new Color("#16C060");
const mode = (args.widgetParameter || "homework").trim().toLowerCase();
const d = new Date();
const pad = (n) => String(n).padStart(2, "0");
const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ดึงข้อมูล ถ้าไม่ได้ (ออฟไลน์) ใช้ฉบับที่จำไว้ล่าสุด
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "connecting8-cache.json");
let data = null, stale = false;
try {
  const req = new Request(`${BASE}/api/widget/${KEY}?today=${today}`);
  req.timeoutInterval = 8;
  data = await req.loadJSON();
  fm.writeString(cachePath, JSON.stringify(data));
} catch (e) {
  if (fm.fileExists(cachePath)) { data = JSON.parse(fm.readString(cachePath)); stale = true; }
}

const family = config.widgetFamily || "medium";
const max = family === "small" ? 3 : family === "large" ? 9 : 4;
const w = new ListWidget();
w.backgroundColor = Color.white();
w.setPadding(14, 16, 14, 16);
w.url = BASE;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

function line(parent, size, text, color, weight) {
  const t = parent.addText(text);
  t.font = weight === "bold" ? Font.semiboldSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = color; t.lineLimit = 1;
  return t;
}

if (!data) {
  line(w, 13, "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้", RED, "bold");
  line(w, 11, "เปิดแอปเพื่อตรวจสอบ", SUB);
} else {
  const head = w.addStack();
  head.centerAlignContent();
  line(head, 13, mode === "bring" ? "เอาไปโรงเรียน" : "การบ้าน", INK, "bold");
  head.addSpacer();
  const count = mode === "bring" ? `${data.bring.done}/${data.bring.total}` : String(data.homework.count);
  line(head, 13, count + (stale ? " ·ออฟไลน์" : ""), SUB, "bold");
  w.addSpacer(6);

  const rows = mode === "bring" ? data.bring.items : data.homework.items;
  if (!rows.length) {
    line(w, 13, mode === "bring" ? "ไม่มีของที่ต้องเอาไป" : "ไม่มีการบ้านค้าง 🎉", SUB);
  }
  rows.slice(0, max).forEach((r) => {
    const row = w.addStack();
    row.centerAlignContent();
    row.spacing = 6;
    const color = mode === "bring" ? (r.done ? GREEN : SUB) : r.bucket === "overdue" ? RED : r.bucket === "today" ? AMBER : SUB;
    line(row, 9, mode === "bring" ? (r.done ? "✓" : "○") : "●", color);
    line(row, 13, r.title, r.done ? SUB : INK);
    if (family !== "small" && r.meta) { row.addSpacer(); line(row, 11, r.meta.split(" · ").pop(), SUB); }
    w.addSpacer(3);
  });
}

if (config.runsInWidget) Script.setWidget(w);
else if (family === "small") await w.presentSmall();
else await w.presentMedium();
Script.complete();
