export function initBuzzer() {
  const $ = (id) => document.getElementById(id);
  let ws;

  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    $('join-error').textContent = '';
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', code: $('join-code').value.trim(), name: $('join-name').value.trim() }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === 'error') { $('join-error').textContent = m.message; ws.close(); }
      if (m.type === 'joined') { $('join-form').classList.add('hidden'); $('play').classList.remove('hidden'); }
      if (m.type === 'closed') { $('buzz-status').textContent = 'ครูปิดห้องแล้ว'; $('buzz').disabled = true; }
      if (m.type === 'state') {
        const me = $('join-name').value.trim();
        const rank = m.presses.findIndex((p) => p.name === me);
        $('buzz').disabled = m.status !== 'running' || rank >= 0;
        $('buzz-status').textContent = m.status === 'running' ? (rank >= 0 ? '' : 'กดเลย!') : 'รอครูเริ่มรอบ…';
        $('buzz-result').textContent = rank >= 0 ? `คุณได้อันดับ ${rank + 1} (${m.presses[rank].ms} ms)` : '';
      }
    };
    ws.onclose = () => { if ($('play').classList.contains('hidden')) return; $('buzz').disabled = true; };
  });

  $('buzz').addEventListener('pointerdown', () => ws?.send(JSON.stringify({ type: 'press' })));
}
