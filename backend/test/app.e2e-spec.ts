import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { resolveFrontendDir } from '../src/common/paths.js';

describe('StockSiamIT 6-Table API (e2e)', () => {
  let app: NestExpressApplication<App>;
  let dbFile: string;
  let adminToken: string;
  let staffToken: string;
  let createdProductId: string;
  let createdStatusProductId: string;

  beforeAll(async () => {
    dbFile = path.join(os.tmpdir(), `stocksiamit-e2e-${Date.now()}.db`);
    process.env.DATABASE_FILE = dbFile;

    const { AppModule } = await import('../src/app.module.js');

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    app.enableShutdownHooks();
    app.useBodyParser('json', { limit: '512kb' });
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    app.setGlobalPrefix('api', { exclude: ['health'] });
    app.useStaticAssets(resolveFrontendDir());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        fs.unlinkSync(dbFile + suffix);
      } catch {
        // ignore missing temp files
      }
    }
  });

  it('serves health check and rejects unauthenticated requests', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', service: 'stocksiamit-backend' });

    await request(app.getHttpServer()).get('/api/products').expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong-password' })
      .expect(401);
  });

  it('signs in seeded ADMIN and STAFF accounts via username', async () => {
    const adminRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin1234' })
      .expect(200);
    expect(adminRes.body.user.role).toBe('ADMIN');
    expect(adminRes.body.user.username).toBe('admin');
    adminToken = adminRes.body.accessToken;

    const staffRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'staff', password: 'staff1234' })
      .expect(200);
    expect(staffRes.body.user.role).toBe('STAFF');
    staffToken = staffRes.body.accessToken;
  });

  it('enforces RBAC between ADMIN and STAFF', async () => {
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/stock-logs')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/product-requests')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);
  });

  it('manages QUANTITY and STATUS products, enforces conditional unit validation, logs changes, and sends low-stock notifications', async () => {
    // QUANTITY without unit must fail validation (400)
    await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'สินค้าไม่มีหน่วย',
        count_method: 'QUANTITY',
        current_qty: 10,
        min_qty: 5,
      })
      .expect(400);

    const qtyRes = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'น้ำดื่ม 600 มล.',
        category: 'เครื่องดื่ม',
        count_method: 'QUANTITY',
        current_qty: 12,
        min_qty: 6,
        unit: 'ขวด',
      })
      .expect(201);
    createdProductId = qtyRes.body.id;
    expect(qtyRes.body.current_status).toBe('NORMAL');
    expect(qtyRes.body.unit).toBe('ขวด');

    // Clearing unit on a QUANTITY product must fail (400)
    await request(app.getHttpServer())
      .patch(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ unit: null })
      .expect(400);

    // STATUS without unit must succeed with unit = null
    const statusRes = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'ทิชชู่เช็ดหน้า',
        category: 'ของใช้',
        count_method: 'STATUS',
        current_status: 'NORMAL',
      })
      .expect(201);
    createdStatusProductId = statusRes.body.id;
    expect(statusRes.body.current_qty).toBeNull();
    expect(statusRes.body.min_qty).toBeNull();
    expect(statusRes.body.unit).toBeNull();

    // Staff reduces qty below min_qty -> status becomes LOW and admin gets notified
    const updatedQty = await request(app.getHttpServer())
      .patch(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ current_qty: 5 })
      .expect(200);
    expect(updatedQty.body.current_qty).toBe(5);
    expect(updatedQty.body.current_status).toBe('LOW');

    // Staff updates status product to OUT_OF_STOCK
    const updatedStatus = await request(app.getHttpServer())
      .patch(`/api/products/${createdStatusProductId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ current_status: 'OUT_OF_STOCK' })
      .expect(200);
    expect(updatedStatus.body.current_status).toBe('OUT_OF_STOCK');

    // Admin sees LOW_STOCK and OUT_OF_STOCK notifications
    const adminNotifs = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      adminNotifs.body.some(
        (n: { type: string }) => n.type === 'LOW_STOCK',
      ),
    ).toBe(true);
    expect(
      adminNotifs.body.some(
        (n: { type: string }) => n.type === 'OUT_OF_STOCK',
      ),
    ).toBe(true);
  });

  it('handles product requests (multiple new items), admin review, notifications, and preserves history after deleting product & user', async () => {
    // Create a temporary staff user
    const tempUserRes = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'oil_temp',
        password: 'password123',
        full_name: 'Oil',
        role: 'STAFF',
      })
      .expect(201);
    const tempUserId = tempUserRes.body.id;

    // Duplicate username returns 409
    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'oil_temp',
        password: 'password123',
        full_name: 'Oil Duplicate',
        role: 'STAFF',
      })
      .expect(409);

    const tempLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'oil_temp', password: 'password123' })
      .expect(200);
    const tempToken = tempLogin.body.accessToken;

    // Temp user updates stock (creates stock_log with user_name = 'Oil')
    await request(app.getHttpServer())
      .patch(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${tempToken}`)
      .send({ current_qty: 4 })
      .expect(200);

    // Temp user submits a multi-item new-product request
    const reqRes = await request(app.getHttpServer())
      .post('/api/product-requests')
      .set('Authorization', `Bearer ${tempToken}`)
      .send({
        reason: 'ใช้รับรองลูกค้า',
        note: 'ขอรสช็อกโกแลตครับ',
        items: [
          {
            item_name: 'โอรีโอ้',
            quantity: 2,
            unit: 'ห่อ',
            item_detail: 'รสช็อกโกแลต',
          },
          {
            item_name: 'โค้ก',
            quantity: 3,
            unit: 'กระป๋อง',
          },
        ],
      })
      .expect(201);
    expect(reqRes.body.status).toBe('PENDING');
    expect(reqRes.body.requester_name).toBe('Oil');
    expect(reqRes.body.items).toHaveLength(2);

    // Admin approves request -> temp user receives notification
    const reviewed = await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        admin_note: 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ',
      })
      .expect(200);
    expect(reviewed.body.status).toBe('APPROVED');
    expect(reviewed.body.reviewer_name).toBe('แอดมิน');

    const tempNotifs = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', `Bearer ${tempToken}`)
      .expect(200);
    expect(tempNotifs.body).toHaveLength(1);
    expect(tempNotifs.body[0].type).toBe('REQUEST_APPROVED');

    // Mark notification as read
    await request(app.getHttpServer())
      .patch(`/api/notifications/${tempNotifs.body[0].id}/read`)
      .set('Authorization', `Bearer ${tempToken}`)
      .expect(200);

    // Hard-delete the product -> stock_logs must KEEP product_name with product_id = null
    await request(app.getHttpServer())
      .delete(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    // Hard-delete temp user -> stock_logs & product_requests must KEEP user_name / requester_name with FK = null
    await request(app.getHttpServer())
      .delete(`/api/users/${tempUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const allLogs = await request(app.getHttpServer())
      .get('/api/stock-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const oilLog = allLogs.body.find(
      (l: { user_name: string; new_qty: number | null }) =>
        l.user_name === 'Oil' && l.new_qty === 4,
    );
    expect(oilLog).toBeDefined();
    expect(oilLog.product_id).toBeNull();
    expect(oilLog.product_name).toBe('น้ำดื่ม 600 มล.');
    expect(oilLog.user_id).toBeNull();
    expect(oilLog.user_name).toBe('Oil');

    const allRequests = await request(app.getHttpServer())
      .get('/api/product-requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const oilRequest = allRequests.body.find(
      (r: { id: string }) => r.id === reqRes.body.id,
    );
    expect(oilRequest).toBeDefined();
    expect(oilRequest.requester_id).toBeNull();
    expect(oilRequest.requester_name).toBe('Oil');
    expect(oilRequest.items).toHaveLength(2);
  });
});
