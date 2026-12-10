// ตรรกะห้องแข่งกดปุ่ม (แยกจากเครือข่ายเพื่อให้ทดสอบง่าย)
export class Room {
  constructor(code) {
    this.code = code;
    this.players = new Map(); // id -> name
    this.status = 'waiting'; // waiting | running
    this.startedAt = 0;
    this.presses = []; // [{id, name, ms}]
  }
  join(id, name) {
    this.players.set(id, name);
  }
  leave(id) {
    this.players.delete(id);
  }
  start(now = performance.now()) {
    this.status = 'running';
    this.startedAt = now;
    this.presses = [];
  }
  reset() {
    this.status = 'waiting';
    this.presses = [];
  }
  press(id, now = performance.now()) {
    if (this.status !== 'running') return false;
    if (!this.players.has(id)) return false;
    if (this.presses.some((p) => p.id === id)) return false;
    this.presses.push({ id, name: this.players.get(id), ms: Math.round(now - this.startedAt) });
    return true;
  }
  snapshot() {
    return {
      code: this.code,
      status: this.status,
      players: [...this.players.values()],
      presses: this.presses.map(({ name, ms }) => ({ name, ms })),
    };
  }
}
