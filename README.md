# StockV2

ระบบจัดการสต็อกสินค้า (NestJS + Drizzle ORM + PostgreSQL)

## การตั้งค่าฐานข้อมูล PostgreSQL

### 1. รัน PostgreSQL ด้วย Docker Compose (แนะนำสำหรับเครื่องพัฒนา)

```bash
docker compose up -d
```

หรือใช้ PostgreSQL server ที่มีอยู่แล้ว (สร้างฐานข้อมูลชื่อ `stocksiamit` หรือกำหนดใน `DATABASE_URL`)

### 2. ตั้งค่าไฟล์ Environment

คัดลอกไฟล์ตัวอย่างในโฟลเดอร์ `backend/`:

```bash
cp backend/.env.example backend/.env
```

ปรับค่า `DATABASE_URL` ให้ตรงกับ PostgreSQL ของคุณ เช่น:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/stocksiamit
```

### 3. รัน Backend

```bash
cd backend
npm install
npm run start:dev
```

ระบบจะรัน Drizzle migrations อัตโนมัติตอนเริ่มต้น (หรือรันเองด้วย `npm run db:migrate`)

## การทดสอบ

```bash
cd backend
npm test           # Unit tests
npm run test:e2e   # E2E tests (รันบน PGlite หรือใช้ TEST_DATABASE_URL สำหรับ PostgreSQL จริง)
```
