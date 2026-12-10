# Connecting8

แอปช่วยจัดการงานนักเรียน (PWA) พร้อมโหมดแข่งกดปุ่มในห้องเรียน

## รันบนคอม

```bash
npm install
npm start          # http://localhost:3000
npm test
```

- นักเรียน: เปิด `http://<ip เครื่องครู>:3000` บนมือถือ (ต้องอยู่ Wi-Fi เดียวกัน) → แท็บ "แข่งกดปุ่ม"
- ครู: เปิด `http://localhost:3000/teacher` บนโปรเจคเตอร์ → ได้รหัสห้อง 4 หลัก

## โครงสร้าง

| ไฟล์ | หน้าที่ |
|------|---------|
| `server.js` | HTTP + WebSocket, จัดการห้อง |
| `rooms.js` | ตรรกะห้อง/อันดับ (มีเทสต์ใน `rooms.test.js`) |
| `public/tasks.js` | แท็บงาน เก็บใน localStorage |
| `public/buzzer.js` | ฝั่งนักเรียนของโหมดแข่งกดปุ่ม |
| `public/teacher.html` | หน้าจอครู |
