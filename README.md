# StockV2 (SiamIT Stock)

ระบบจัดการคลังสินค้าแบบเรียลไทม์ (**React + Vite + NestJS 12 + Drizzle ORM + PostgreSQL**)

## โครงสร้างโปรเจกต์

```text
StockV2/
├── docker-compose.yml            # PostgreSQL 17 สำหรับเครื่องพัฒนา
├── README.md                     # คู่มือติดตั้งและใช้งาน
├── CHANGELOG.md                  # สรุปการพัฒนาและปรับปรุงระบบ (กลุ่มที่ 1–3)
├── backend/                      # NestJS 12 REST API + SSE Real-time
│   ├── drizzle/                  # SQL Migrations (รันอัตโนมัติตอนเปิดเซิร์ฟเวอร์)
│   ├── src/
│   │   ├── auth/                 # Login, JWT + token_version revocation, Rate Limit
│   │   ├── common/               # configureApp (CORS, SPA fallback), paths, stock-status
│   │   ├── config/               # Zod env validation
│   │   ├── db/                   # Drizzle schema (6 ตาราง), relations, mappers
│   │   ├── events/               # Server-Sent Events (/api/events) + stream revocations
│   │   ├── notifications/        # แจ้งเตือนสต็อกและคำขอสินค้า (/api/notifications)
│   │   ├── product-requests/     # คำขอสั่งซื้อสินค้าและอนุมัติ/จัดซื้อแล้ว
│   │   ├── products/             # จัดการสต็อกสินค้า + bulk-delete transaction
│   │   ├── stock-logs/           # ประวัติการเปลี่ยนแปลงสต็อก + กรอง/ล้างตามช่วงวันที่
│   │   └── users/                # จัดการบัญชีพนักงาน/แอดมิน (CRUD + รีเซ็ตรหัส)
│   └── test/                     # E2E tests (PGlite / PostgreSQL)
└── frontend/                     # React 19 + TypeScript + Vite
    └── src/
        ├── components/           # UI ที่ใช้ซ้ำ (Header, Modals, Cards, Popovers)
        │   └── admin/            # คอมโพเนนต์ฝั่งแอดมิน (Layout, Charts, Modals, Icons)
        ├── context/              # AuthContext (JWT session + SSE sync)
        ├── pages/                # หน้าเว็บแยกตามสิทธิ์ (Login, user/*, admin/*)
        ├── services/             # API Client และ Service แยกตามโมดูล
        └── types/                # TypeScript Interfaces
```

## การเริ่มต้นใช้งาน

### 1. เปิดฐานข้อมูล PostgreSQL

รันผ่าน Docker Compose (แนะนำ):

```powershell
docker compose up -d
```

หรือเปิด PostgreSQL ที่ติดตั้งบนเครื่องเองแล้วสร้างฐานข้อมูลชื่อ `stocksiamit`

### 2. ตั้งค่าไฟล์ Environment

คัดลอกไฟล์ตัวอย่างในโฟลเดอร์ `backend/`:

```powershell
Copy-Item backend\.env.example backend\.env
```

ปรับ `DATABASE_URL` และสุ่ม `JWT_SECRET` (ความยาวอย่างน้อย 32 bytes):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### 3. รัน Backend (พอร์ต `3000`)

```powershell
cd backend
npm install
npm run start:dev
```

ระบบจะรัน Drizzle migrations และสร้างบัญชีเริ่มต้น (`SEED_ADMIN_*` / `SEED_STAFF_*`) อัตโนมัติเมื่อตาราง `users` ว่าง — ตรวจสถานะได้ที่ `http://localhost:3000/health`

### 4. รัน Frontend (พอร์ต `5173`)

```powershell
cd frontend
npm install
npm run dev
```

เปิดใช้งานที่ `http://localhost:5173` (หรือ build ด้วย `npm run build` แล้วเข้าผ่าน `http://localhost:3000` โดยตรงได้เช่นกัน)

## การทดสอบและตรวจสอบโค้ด

```powershell
cd backend
npm test           # Unit tests (Vitest)
npm run test:e2e   # E2E tests (PGlite หรือตั้ง TEST_DATABASE_URL สำหรับ PostgreSQL จริง)
npm run lint       # Type-aware lint (oxlint)
npm run build      # NestJS production build
```

```powershell
cd frontend
npm run build      # TypeScript check + Vite production build
```

## การ Deploy ฟรี 24 ชม. (Neon PostgreSQL + Render Node — ไม่ใช้ Docker)

1. สร้างฐานข้อมูลฟรีที่ **Neon** (https://neon.tech) แล้วคัดลอก Connection String (`DATABASE_URL`)
2. ที่ **Render** (https://render.com) สร้าง **Web Service** (หรือ Blueprint จาก `render.yaml`) เชื่อม GitHub repo นี้
3. ใช้คำสั่ง:
   * **Build Command:** `npm --prefix frontend ci --include=dev && npm --prefix frontend run build && npm --prefix backend ci --include=dev && npm --prefix backend run build`
   * **Start Command:** `npm --prefix backend run start:prod`
   * **Health Check Path:** `/health`
4. ตั้ง Environment Variables: `NODE_ENV=production`, `TRUST_PROXY=1`, `DATABASE_URL`, `JWT_SECRET` (≥ 32 ตัวอักษร), `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`

