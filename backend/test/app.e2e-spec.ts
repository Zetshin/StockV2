import { PGlite } from '@electric-sql/pglite';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../src/common/configure-app.js';
import { resolveMigrationsDir } from '../src/common/paths.js';
import { DrizzleConfigService } from '../src/db/drizzle-config.service.js';
import { relations } from '../src/db/relations.js';

describe('StockSiamIT 6-Table API (e2e)', () => {
  let app: NestExpressApplication<App>;
  let adminToken: string;
  let staffToken: string;
  let createdProductId: string;
  let createdStatusProductId: string;

  beforeAll(async () => {
    const { AppModule } = await import('../src/app.module.js');

    const builder = Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }));

    if (process.env.TEST_DATABASE_URL) {
      process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    } else {
      const pglite = new PGlite();
      const testDb = drizzlePglite({ client: pglite, relations });
      await migratePglite(testDb, { migrationsFolder: resolveMigrationsDir() });
      builder.overrideProvider(DrizzleConfigService).useValue({
        createDrizzleOptions: () => ({ db: testDb }),
      });
    }

    const moduleFixture: TestingModule = await builder.compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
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

    // Staff sets qty equal to min_qty -> status stays NORMAL
    const equalMinQty = await request(app.getHttpServer())
      .patch(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ current_qty: 6 })
      .expect(200);
    expect(equalMinQty.body.current_qty).toBe(6);
    expect(equalMinQty.body.current_status).toBe('NORMAL');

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
      adminNotifs.body.some((n: { type: string }) => n.type === 'LOW_STOCK'),
    ).toBe(true);
    expect(
      adminNotifs.body.some((n: { type: string }) => n.type === 'OUT_OF_STOCK'),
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

    // Date-range filtering against PostgreSQL timestamptz columns
    const start = new Date(Date.now() - 60_000).toISOString();
    const end = new Date(Date.now() + 60_000).toISOString();
    const rangedLogs = await request(app.getHttpServer())
      .get('/api/stock-logs')
      .query({ start, end })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(rangedLogs.body.length).toBeGreaterThan(0);
    expect(typeof rangedLogs.body[0].created_at).toBe('string');

    const myLogs = await request(app.getHttpServer())
      .get('/api/stock-logs/mine')
      .query({ days: 7 })
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(myLogs.body.length).toBeGreaterThan(0);

    const deletedRange = await request(app.getHttpServer())
      .delete('/api/stock-logs')
      .query({ start, end })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(deletedRange.body.deleted).toBe(rangedLogs.body.length);
  });

  it('serves SPA fallback HTML for frontend routes while keeping API 404s intact', async () => {
    const spaRes = await request(app.getHttpServer())
      .get('/admin/overview')
      .expect(200);
    expect(spaRes.headers['content-type']).toMatch(/text\/html/);
    expect(spaRes.text).toMatch(/<!doctype html>/i);

    await request(app.getHttpServer())
      .get('/api/does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('allows authenticated users to update their own profile name and password via PATCH /api/auth/me and revokes old tokens', async () => {
    const previousStaffToken = staffToken;
    const updated = await request(app.getHttpServer())
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${previousStaffToken}`)
      .send({ full_name: 'พนักงานอัปเดต', password: 'newpassword123' })
      .expect(200);
    expect(updated.body.full_name).toBe('พนักงานอัปเดต');
    expect(typeof updated.body.accessToken).toBe('string');

    // Old token must be rejected immediately after password change
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${previousStaffToken}`)
      .expect(401);

    // Newly issued token from PATCH /api/auth/me works immediately
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${updated.body.accessToken}`)
      .expect(200);

    // Old password should no longer work; new password should work
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'staff', password: 'staff1234' })
      .expect(401);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'staff', password: 'newpassword123' })
      .expect(200);
    expect(loginRes.body.user.full_name).toBe('พนักงานอัปเดต');
    staffToken = loginRes.body.accessToken;
  });

  it('immediately revokes JWTs on logout and on admin password reset', async () => {
    const userRes = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'revoke_test',
        password: 'password123',
        full_name: 'Revoke Test',
        role: 'STAFF',
      })
      .expect(201);
    const userId = userRes.body.id;

    // 1. Logout invalidates token immediately
    const firstLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'revoke_test', password: 'password123' })
      .expect(200);
    const firstToken = firstLogin.body.accessToken;

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${firstToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${firstToken}`)
      .expect(401);

    // 2. Admin password reset invalidates existing token immediately
    const secondLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'revoke_test', password: 'password123' })
      .expect(200);
    const secondToken = secondLogin.body.accessToken;

    await request(app.getHttpServer())
      .patch(`/api/users/${userId}/password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'resetpass123' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${secondToken}`)
      .expect(401);

    // Logging in with the reset password succeeds
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'revoke_test', password: 'resetpass123' })
      .expect(200);
  });

  it('enforces a single active session per account, kicks out the previous login, and scopes logout to that session only', async () => {
    const userRes = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'single_session_user',
        password: 'password123',
        full_name: 'Single Session User',
        role: 'STAFF',
      })
      .expect(201);
    const userId = userRes.body.id as string;

    // Session A logs in
    const loginA = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'single_session_user', password: 'password123' })
      .expect(200);
    const tokenA = loginA.body.accessToken as string;

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    // Session B logs into the same account -> Session A is kicked immediately, Session B continues
    const loginB = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'single_session_user', password: 'password123' })
      .expect(200);
    const tokenB = loginB.body.accessToken as string;

    const kickedRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(401);
    expect(kickedRes.body.errorCode).toBe('session_replaced');
    expect(kickedRes.body.message).toMatch(/เข้าสู่ระบบจากอุปกรณ์หรือหน้าต่างอื่น/);

    // Stale token is also rejected on SSE endpoint
    await request(app.getHttpServer())
      .get('/api/events')
      .query({ token: tokenA })
      .expect(401);

    // Session B remains fully functional
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);

    // Stale Session A attempting logout must be rejected and MUST NOT kick Session B
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(401);

    // Even in an internal race where Session A's old tokenVersion reaches AuthService.logout after B logged in,
    // conditional version matching must keep Session B active.
    const { AuthService } = await import('../src/auth/auth.service.js');
    const authService = app.get(AuthService);
    const decodedA = JSON.parse(
      Buffer.from(tokenA.split('.')[1], 'base64url').toString('utf8'),
    ) as { ver: number };
    await authService.logout(userId, decodedA.ver);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);

    // Session B logging out invalidates ONLY Session B and does not affect other accounts
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('supports persisting and clearing avatar_url via PATCH /api/auth/me and rejects invalid avatar formats', async () => {
    const sampleAvatar =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    // Reject unsafe/invalid data URL (e.g. SVG)
    await request(app.getHttpServer())
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ avatar_url: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })
      .expect(400);

    // Save valid PNG data URL
    const saved = await request(app.getHttpServer())
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ avatar_url: sampleAvatar })
      .expect(200);
    expect(saved.body.avatar_url).toBe(sampleAvatar);

    // Persisted in GET /api/auth/me with no-store cache headers
    const meAfterSave = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(meAfterSave.headers['cache-control']).toBe('no-store');
    expect(meAfterSave.headers.vary).toMatch(/authorization/i);
    expect(meAfterSave.body.avatar_url).toBe(sampleAvatar);

    // Clear back to null
    const cleared = await request(app.getHttpServer())
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ avatar_url: null })
      .expect(200);
    expect(cleared.body.avatar_url).toBeNull();
  });

  it('allows admin to update user name & role via PATCH /api/users/:id while protecting self-demotion and last admin', async () => {
    const meAdmin = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Admin cannot demote themselves
    await request(app.getHttpServer())
      .patch(`/api/users/${meAdmin.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'STAFF' })
      .expect(400);

    // Create a staff user, promote to ADMIN, rename, then demote back to STAFF
    const created = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'editable_user',
        password: 'password123',
        full_name: 'ชื่อเดิม',
        role: 'STAFF',
      })
      .expect(201);

    const promoted = await request(app.getHttpServer())
      .patch(`/api/users/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ full_name: 'ชื่อใหม่', role: 'ADMIN' })
      .expect(200);
    expect(promoted.body.full_name).toBe('ชื่อใหม่');
    expect(promoted.body.role).toBe('ADMIN');

    const demoted = await request(app.getHttpServer())
      .patch(`/api/users/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'STAFF' })
      .expect(200);
    expect(demoted.body.role).toBe('STAFF');

    // Staff cannot call PATCH /api/users/:id
    await request(app.getHttpServer())
      .patch(`/api/users/${created.body.id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ full_name: 'แอบแก้' })
      .expect(403);
  });

  it('deactivates and reactivates accounts, revokes active JWTs, blocks login, and keeps stock logs filterable by user_id', async () => {
    const meAdmin = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(meAdmin.body.is_active).toBe(true);

    // Admin cannot deactivate themselves
    await request(app.getHttpServer())
      .patch(`/api/users/${meAdmin.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: false })
      .expect(400);

    // Create a staff account and a product for stock log verification
    const userRes = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'deactivate_target',
        password: 'password123',
        full_name: 'พนักงานทดสอบปิดบัญชี',
        role: 'STAFF',
      })
      .expect(201);
    expect(userRes.body.is_active).toBe(true);
    const targetId = userRes.body.id;

    const prodRes = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'สินค้าทดสอบปิดบัญชี',
        category: 'ของใช้',
        count_method: 'QUANTITY',
        current_qty: 10,
        min_qty: 2,
        unit: 'ชิ้น',
      })
      .expect(201);

    // Target user logs in and updates stock
    const loginBefore = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'deactivate_target', password: 'password123' })
      .expect(200);
    const targetToken = loginBefore.body.accessToken;

    await request(app.getHttpServer())
      .patch(`/api/products/${prodRes.body.id}`)
      .set('Authorization', `Bearer ${targetToken}`)
      .send({ current_qty: 7 })
      .expect(200);

    // Deactivate account
    const deactivated = await request(app.getHttpServer())
      .patch(`/api/users/${targetId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: false })
      .expect(200);
    expect(deactivated.body.is_active).toBe(false);

    // Existing token must be rejected immediately
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${targetToken}`)
      .expect(401);

    // Wrong password still returns 401 (does not leak deactivated status)
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'deactivate_target', password: 'wrong-password' })
      .expect(401);

    // Correct password is blocked with 403 and clear Thai message
    const blockedLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'deactivate_target', password: 'password123' })
      .expect(403);
    expect(blockedLogin.body.message).toMatch(/ปิดการใช้งาน/);

    // Historical stock logs remain intact AND filterable by user_id
    const targetLogs = await request(app.getHttpServer())
      .get('/api/stock-logs')
      .query({ user_id: targetId })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      targetLogs.body.some(
        (l: { user_id: string | null; user_name: string; new_qty: number | null }) =>
          l.user_id === targetId &&
          l.user_name === 'พนักงานทดสอบปิดบัญชี' &&
          l.new_qty === 7,
      ),
    ).toBe(true);

    // Reactivate account -> old token remains invalid, fresh login succeeds
    const reactivated = await request(app.getHttpServer())
      .patch(`/api/users/${targetId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_active: true })
      .expect(200);
    expect(reactivated.body.is_active).toBe(true);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${targetToken}`)
      .expect(401);

    const loginAfter = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'deactivate_target', password: 'password123' })
      .expect(200);
    expect(loginAfter.body.user.is_active).toBe(true);
  });

  it('marks an approved product request as PURCHASED and notifies the requester', async () => {
    const reqRes = await request(app.getHttpServer())
      .post('/api/product-requests')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        reason: 'ใกล้หมดออฟฟิศ',
        items: [{ item_name: 'กาแฟซอง', quantity: 5, unit: 'กล่อง' }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED', admin_note: 'อนุมัติแล้ว' })
      .expect(200);

    const purchased = await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PURCHASED', admin_note: 'จัดซื้อสินค้าเรียบร้อยแล้ว' })
      .expect(200);
    expect(purchased.body.status).toBe('PURCHASED');

    const staffNotifs = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(
      staffNotifs.body.some(
        (n: { reference_id: string | null; title: string }) =>
          n.reference_id === reqRes.body.id &&
          n.title.includes('จัดซื้อเรียบร้อยแล้ว'),
      ),
    ).toBe(true);
  });

  it('supports per-item approve/reject decisions on multi-item product requests and preserves rejected item history after purchase', async () => {
    const reqRes = await request(app.getHttpServer())
      .post('/api/product-requests')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        reason: 'ขอสินค้าจำนวน 2 รายการ',
        items: [
          { item_name: 'ชาไทยกระป๋อง', quantity: 4, unit: 'กระป๋อง' },
          { item_name: 'ขนมปังกรอบ', quantity: 2, unit: 'กล่อง' },
        ],
      })
      .expect(201);
    expect(reqRes.body.items).toHaveLength(2);
    expect(reqRes.body.items[0].status).toBe('PENDING');
    expect(reqRes.body.items[1].status).toBe('PENDING');

    const [firstItem, secondItem] = reqRes.body.items as Array<{
      id: string;
      item_name: string;
    }>;

    // Incomplete item_decisions must fail validation (400)
    await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        item_decisions: [{ id: firstItem.id, status: 'APPROVED' }],
      })
      .expect(400);

    // Approving with 0 approved items must fail (400)
    await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        item_decisions: [
          { id: firstItem.id, status: 'REJECTED' },
          { id: secondItem.id, status: 'REJECTED' },
        ],
      })
      .expect(400);

    // Partial approval: approve item 1, reject item 2 with reason
    const partialRes = await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        admin_note: 'อนุมัติ 1/2 รายการ · รอจัดซื้อเพิ่มเข้าคลัง',
        item_decisions: [
          { id: firstItem.id, status: 'APPROVED' },
          {
            id: secondItem.id,
            status: 'REJECTED',
            review_note: 'สินค้าในคลังมีเพียงพอแล้ว',
          },
        ],
      })
      .expect(200);

    expect(partialRes.body.status).toBe('APPROVED');
    expect(partialRes.body.items).toHaveLength(2);
    expect(partialRes.body.items[0].id).toBe(firstItem.id);
    expect(partialRes.body.items[0].status).toBe('APPROVED');
    expect(partialRes.body.items[0].review_note).toBeNull();
    expect(partialRes.body.items[1].id).toBe(secondItem.id);
    expect(partialRes.body.items[1].status).toBe('REJECTED');
    expect(partialRes.body.items[1].review_note).toBe(
      'สินค้าในคลังมีเพียงพอแล้ว',
    );

    // Requester receives partial approval notification mentioning both items
    const notifsAfterPartial = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    const partialNotif = notifsAfterPartial.body.find(
      (n: { reference_id: string | null; title: string }) =>
        n.reference_id === reqRes.body.id &&
        n.title === 'คำขอสินค้าได้รับการอนุมัติบางส่วน',
    );
    expect(partialNotif).toBeDefined();
    expect(partialNotif.message).toContain('ชาไทยกระป๋อง');
    expect(partialNotif.message).toContain('ขนมปังกรอบ');
    expect(partialNotif.message).toContain('สินค้าในคลังมีเพียงพอแล้ว');

    // Marking request as PURCHASED must keep item 2 REJECTED in history
    const purchasedRes = await request(app.getHttpServer())
      .patch(`/api/product-requests/${reqRes.body.id}/purchase`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ admin_note: 'รับชาไทยเข้าคลังเรียบร้อยแล้ว' })
      .expect(200);

    expect(purchasedRes.body.status).toBe('PURCHASED');
    expect(purchasedRes.body.items[0].id).toBe(firstItem.id);
    expect(purchasedRes.body.items[0].status).toBe('APPROVED');
    expect(purchasedRes.body.items[1].id).toBe(secondItem.id);
    expect(purchasedRes.body.items[1].status).toBe('REJECTED');
    expect(purchasedRes.body.items[1].review_note).toBe(
      'สินค้าในคลังมีเพียงพอแล้ว',
    );

    // Fetching from history still shows exact item order and statuses
    const historyRes = await request(app.getHttpServer())
      .get('/api/product-requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const saved = historyRes.body.find(
      (r: { id: string }) => r.id === reqRes.body.id,
    );
    expect(saved).toBeDefined();
    expect(saved.items.map((i: { status: string }) => i.status)).toEqual([
      'APPROVED',
      'REJECTED',
    ]);
  });

  it('bulk-deletes multiple products in one transaction and records DELETE_PRODUCT stock logs', async () => {
    const p1 = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'สินค้าลบกลุ่ม 1',
        category: 'ของใช้',
        count_method: 'STATUS',
        current_status: 'NORMAL',
      })
      .expect(201);

    const p2 = await request(app.getHttpServer())
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'สินค้าลบกลุ่ม 2',
        category: 'ขนม',
        count_method: 'QUANTITY',
        current_qty: 8,
        min_qty: 2,
        unit: 'ห่อ',
      })
      .expect(201);

    // Staff cannot bulk-delete products
    await request(app.getHttpServer())
      .post('/api/products/bulk-delete')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ ids: [p1.body.id, p2.body.id] })
      .expect(403);

    // Admin bulk-deletes both products in a single request
    const deletedRes = await request(app.getHttpServer())
      .post('/api/products/bulk-delete')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ids: [p1.body.id, p2.body.id] })
      .expect(200);
    expect(deletedRes.body.deleted).toBe(2);

    const productsAfter = await request(app.getHttpServer())
      .get('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      productsAfter.body.some(
        (p: { id: string }) => p.id === p1.body.id || p.id === p2.body.id,
      ),
    ).toBe(false);

    const deleteLogs = await request(app.getHttpServer())
      .get('/api/stock-logs')
      .query({ action_type: 'DELETE_PRODUCT', limit: 50 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      deleteLogs.body.some(
        (l: { product_name: string }) => l.product_name === 'สินค้าลบกลุ่ม 1',
      ),
    ).toBe(true);
    expect(
      deleteLogs.body.some(
        (l: { product_name: string }) => l.product_name === 'สินค้าลบกลุ่ม 2',
      ),
    ).toBe(true);
  });

  it('bulk-creates multiple products for both ADMIN and STAFF, logs ADD_PRODUCT, and rejects invalid batches atomically', async () => {
    // Empty batch must fail validation (400)
    await request(app.getHttpServer())
      .post('/api/products/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [] })
      .expect(400);

    // Invalid item inside batch must reject the entire request without inserting partial rows
    await request(app.getHttpServer())
      .post('/api/products/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [
          {
            name: 'สินค้าไม่ควรบันทึก',
            category: 'เครื่องดื่ม',
            count_method: 'QUANTITY',
            current_qty: 10,
            min_qty: 2,
            unit: 'ขวด',
          },
          {
            name: 'สินค้าขาดหน่วย',
            category: 'เครื่องดื่ม',
            count_method: 'QUANTITY',
            current_qty: 5,
            min_qty: 1,
          },
        ],
      })
      .expect(400);

    const afterInvalid = await request(app.getHttpServer())
      .get('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      afterInvalid.body.some(
        (p: { name: string }) => p.name === 'สินค้าไม่ควรบันทึก',
      ),
    ).toBe(false);

    // Admin bulk-creates QUANTITY + STATUS products
    const adminBulkRes = await request(app.getHttpServer())
      .post('/api/products/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [
          {
            name: 'ชาเขียว 500 มล.',
            category: 'เครื่องดื่ม',
            count_method: 'QUANTITY',
            current_qty: 15,
            min_qty: 5,
            unit: 'ขวด',
          },
          {
            name: 'กระดาษทิชชู่กล่อง',
            category: 'ของใช้',
            count_method: 'STATUS',
            current_status: 'LOW',
          },
        ],
      })
      .expect(201);
    expect(adminBulkRes.body).toHaveLength(2);
    expect(adminBulkRes.body[0].current_status).toBe('NORMAL');
    expect(adminBulkRes.body[1].current_status).toBe('LOW');
    expect(adminBulkRes.body[1].unit).toBeNull();

    // Staff (assigned staff) can also bulk-create products
    const staffBulkRes = await request(app.getHttpServer())
      .post('/api/products/bulk')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        items: [
          {
            name: 'เลย์รสดั้งเดิม',
            category: 'ขนม',
            count_method: 'QUANTITY',
            current_qty: 3,
            min_qty: 5,
            unit: 'ถุง',
          },
          {
            name: 'มาม่าต้มยำกุ้ง',
            category: 'อาหาร',
            count_method: 'QUANTITY',
            current_qty: 20,
            min_qty: 6,
            unit: 'ซอง',
          },
        ],
      })
      .expect(201);
    expect(staffBulkRes.body).toHaveLength(2);
    expect(staffBulkRes.body[0].current_status).toBe('LOW');
    expect(staffBulkRes.body[1].current_status).toBe('NORMAL');

    // ADD_PRODUCT logs should exist for all bulk-created products
    const addLogs = await request(app.getHttpServer())
      .get('/api/stock-logs')
      .query({ action_type: 'ADD_PRODUCT', limit: 50 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    for (const expectedName of [
      'ชาเขียว 500 มล.',
      'กระดาษทิชชู่กล่อง',
      'เลย์รสดั้งเดิม',
      'มาม่าต้มยำกุ้ง',
    ]) {
      expect(
        addLogs.body.some(
          (l: { product_name: string }) => l.product_name === expectedName,
        ),
      ).toBe(true);
    }

    // Admin should receive LOW_STOCK alert for low items created in bulk
    const adminNotifs = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      adminNotifs.body.some(
        (n: { type: string; title: string }) =>
          n.type === 'LOW_STOCK' && n.title.includes('เลย์รสดั้งเดิม'),
      ),
    ).toBe(true);
  });

  it('persists stock-management delegation (can_manage_stock) across login and /api/auth/me', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'delegate_tong',
        password: 'password123',
        full_name: 'น้องตอง',
        role: 'STAFF',
      })
      .expect(201);
    expect(created.body.can_manage_stock).toBe(false);
    const userId = created.body.id as string;

    const granted = await request(app.getHttpServer())
      .patch(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ can_manage_stock: true })
      .expect(200);
    expect(granted.body.can_manage_stock).toBe(true);

    const tongLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'delegate_tong', password: 'password123' })
      .expect(200);
    expect(tongLogin.body.user.can_manage_stock).toBe(true);

    const tongMe = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tongLogin.body.accessToken}`)
      .expect(200);
    expect(tongMe.body.can_manage_stock).toBe(true);

    // Renaming must preserve delegation
    const renamed = await request(app.getHttpServer())
      .patch(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ full_name: 'น้องตอง (สต๊อก)' })
      .expect(200);
    expect(renamed.body.can_manage_stock).toBe(true);

    // Revoking delegation persists immediately
    const revoked = await request(app.getHttpServer())
      .patch(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ can_manage_stock: false })
      .expect(200);
    expect(revoked.body.can_manage_stock).toBe(false);

    // Promoting to ADMIN clears can_manage_stock
    await request(app.getHttpServer())
      .patch(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ can_manage_stock: true })
      .expect(200);
    const promoted = await request(app.getHttpServer())
      .patch(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'ADMIN' })
      .expect(200);
    expect(promoted.body.can_manage_stock).toBe(false);
  });

  it('rate-limits repeated login attempts with HTTP 429 and Retry-After', async () => {
    for (let i = 0; i < 10; i += 1) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'bruteforce_target', password: 'wrong-password' })
        .expect(401);
    }

    const blocked = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'bruteforce_target', password: 'wrong-password' })
      .expect(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(blocked.body.message).toMatch(/มากเกินไป/);
  });
});
