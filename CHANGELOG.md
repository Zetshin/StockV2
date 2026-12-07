# สรุปการพัฒนาระบบ (StockV2)

เอกสารนี้สรุปรายละเอียดการปรับปรุงระบบทั้งหมด 3 กลุ่ม พร้อมการจัดระเบียบโครงสร้างโค้ดให้ดูแลต่อได้ง่าย

---

## กลุ่มที่ 1: ความปลอดภัยและความเสถียรพร้อมใช้งานจริง (Production Readiness & Security)

1. **ยกระดับความปลอดภัย Environment & `JWT_SECRET`**
   * เปลี่ยน `JWT_SECRET` ใน `backend/.env` เป็นคีย์สุ่มขนาด 43 bytes (แทนค่าตัวอย่าง)
   * เพิ่มกฎใน `backend/src/config/env.ts` ป้องกันการใช้ `JWT_SECRET` ค่าตัวอย่างในโหมด `NODE_ENV=production` และรองรับตัวแปรตั้งค่า Rate Limit (`LOGIN_RATE_LIMIT_MAX`, `LOGIN_RATE_LIMIT_WINDOW_MS`)
2. **SPA Fallback สำหรับโหมด Production**
   * สร้าง `backend/src/common/configure-app.ts` รวมการตั้งค่า middleware, CORS, validation, global prefix, static assets และ SPA fallback (`index.html` สำหรับทุก route ที่ไม่ใช่ `/api/*` และ `/health`) ใช้ร่วมกันทั้ง `main.ts` และ E2E tests แก้ปัญหารีเฟรชหน้าย่อยบนพอร์ต `3000` แล้วเจอ 404
3. **ระบบเพิกถอน JWT ทันที (`token_version`)**
   * เพิ่มคอลัมน์ `token_version` ในตาราง `users` พร้อม Drizzle migration (`20261207115043_add_user_token_version`)
   * ฝัง claim `ver` ใน JWT และตรวจเทียบกับฐานข้อมูลทุกคำขอทั้ง REST API และ SSE (`/api/events`)
   * เมื่อ **Logout** หรือ **แอดมินรีเซ็ตรหัสผ่าน** → เพิกถอน Token เก่าและตัด SSE ทันที (`401`)
   * เมื่อ **ผู้ใช้เปลี่ยนรหัสผ่านเอง (`PATCH /api/auth/me`)** → เพิกถอนเครื่องอื่นและออก Token ใหม่ให้เครื่องปัจจุบันใช้งานต่อได้ไม่สะดุด
4. **Rate Limit ป้องกันสุ่มรหัสผ่านหน้า Login**
   * เพิ่ม `LoginRateLimiter` และ `LoginRateLimitGuard` บน `POST /api/auth/login` จำกัดแบบ sliding window (ค่าเริ่มต้น 10 ครั้ง/นาที ต่อ IP+username และกันยิงสุ่มหลายบัญชีจาก IP เดียวกัน) ตอบ `429 Too Many Requests` พร้อม `Retry-After` และรีเซ็ตโควตาเมื่อล็อกอินสำเร็จ

---

## กลุ่มที่ 2: เชื่อมฟีเจอร์ Frontend ↔ Backend ให้ครบ Flow

1. **สถานะ "จัดซื้อแล้ว (`PURCHASED`)" สำหรับคำขอสินค้า**
   * เพิ่มปุ่ม **"✓ ทำเครื่องหมายจัดซื้อแล้ว"** บนการ์ดคำขอที่อนุมัติแล้วใน `AdminRequestCard` / `AdminRequestsPage`
   * ส่งแจ้งเตือนกลับไปยังพนักงานผู้ขอ และตัดรายการที่จัดซื้อแล้วออกจากแท็บ "รายการซื้อ" ในหน้ารายงานอัตโนมัติ
2. **เชื่อมกระดิ่งแจ้งเตือนกับ API `/api/notifications` แบบเรียลไทม์**
   * สร้าง `frontend/src/services/notificationService.ts` เชื่อม `GET /notifications`, `PATCH /:id/read`, `PATCH /read-all` และซิงก์ผ่าน SSE topic `'notifications'`
   * อัปเดตกระดิ่งทั้งฝั่งพนักงาน (`UserHeader` + `NotificationPopover`) และฝั่งแอดมิน (`AdminLayout` + `AdminNotificationPopover`) ให้แสดงรายการจริง, จุดสถานะยังไม่อ่าน, ปุ่ม **"อ่านทั้งหมด"** และคลิกแล้วพาไปหน้าที่เกี่ยวข้อง
3. **เก็บรูปโปรไฟล์ (`avatar_url`) ลง PostgreSQL**
   * เพิ่มคอลัมน์ `avatar_url` ในตาราง `users` พร้อม Drizzle migration (`20261207120917_add_user_avatar_url`)
   * ตรวจขนาดและรูปแบบรูปใน `auth.schemas.ts` (รับเฉพาะ PNG/JPEG/WebP/GIF base64 หรือ HTTP(S) URL เพื่อกัน SVG/XSS)
   * ย้ายฝั่ง Frontend จาก `localStorage` มาอ่าน/บันทึกผ่าน `PATCH /api/auth/me` โดยตรง
4. **แอดมินแก้ไขชื่อและสิทธิ์พนักงาน (`PATCH /api/users/:id`)**
   * เพิ่ม API `PATCH /api/users/:id` ใน Backend พร้อมกฎกันแอดมินลดสิทธิ์ตัวเองและกันระบบไม่เหลือแอดมิน
   * เพิ่ม `EditUserModal.tsx` และปุ่ม **"แก้ไขข้อมูล"** ในหน้า `AdminUsersPage`

---

## กลุ่มที่ 3: ประสิทธิภาพ ความแม่นยำข้อมูล และความสะอาดของโค้ด

1. **กรองและล้างประวัติสต็อก (`stock-logs`) ผ่าน Backend**
   * ปรับ `historyService.ts` และ `AdminReportsPage.tsx` ให้ส่ง `start`, `end`, `user_id` ไปกรองจาก PostgreSQL โดยตรง
   * เพิ่มปุ่ม **"ล้างประวัติ"** + `ClearStockLogsModal` เรียก `DELETE /api/stock-logs` ตามช่วงวันที่ที่เลือก
2. **ลบสินค้าหลายรายการใน Transaction เดียว (`POST /api/products/bulk-delete`)**
   * เพิ่ม `POST /api/products/bulk-delete` (Admin เท่านั้น) บันทึก `DELETE_PRODUCT` log และลบทั้งหมดใน transaction เดียว ยิง SSE แค่ครั้งเดียว แล้วเชื่อม `deleteProductsApi()` ฝั่ง Frontend
3. **ปรับความถูกต้องของข้อมูลคำขอสินค้า**
   * แก้ไม่ให้ช่องรายละเอียดถูกส่งและแสดงซ้ำเป็นทั้ง `reason` และ `note`
   * ตัดค่า `department: 'พนักงาน'` ที่ฮาร์ดโค้ดออก และปรับป้ายบน `RequestCard` ฝั่งพนักงานให้แสดง **"จัดซื้อแล้ว"** ตรงตามสถานะจริง
4. **เก็บกวาดไฟล์และจัดระเบียบโครงสร้างโค้ด**
   * ลบไฟล์ mock/placeholder ที่ไม่ได้ใช้งาน (`frontend/src/data/mock*.ts`, `AdminPlaceholderPage`, `UserPlaceholderPage`) และถอด `@nestjs/schedule`, `@nestjs/serve-static` ที่ไม่ได้ใช้ออกจาก `backend/package.json`
   * แยกคอมโพเนนต์ขนาดใหญ่ใน `AdminReportsPage` และ `AdminLayout` ออกเป็นโมดูลย่อย (`ReportIcons`, `ClearStockLogsModal`, `TextReportModal`, `AdminNavIcons`, `AdminNotificationPopover`)
   * จัดหมวดหมู่โค้ดและฟอร์แมตฝั่ง Backend ด้วย Prettier (`npm run format`) พร้อมเพิ่ม `*.tsbuildinfo` ลงใน `.gitignore`
