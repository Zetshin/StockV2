import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export type UserRole = 'ADMIN' | 'STAFF';
export type CountMethod = 'QUANTITY' | 'STATUS';
export type StockStatus = 'NORMAL' | 'LOW' | 'OUT_OF_STOCK';
export type StockActionType =
  | 'UPDATE_QTY'
  | 'UPDATE_STATUS'
  | 'ADD_PRODUCT'
  | 'EDIT_PRODUCT'
  | 'DELETE_PRODUCT';
export type RequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'PURCHASED';
export type NotificationType =
  | 'REQUEST_SUBMITTED'
  | 'REQUEST_APPROVED'
  | 'REQUEST_REJECTED'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').$type<UserRole>().notNull().default('STAFF'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    category: text('category'),
    countMethod: text('count_method').$type<CountMethod>().notNull(),
    currentQty: real('current_qty'),
    minQty: real('min_qty'),
    unit: text('unit'),
    currentStatus: text('current_status').$type<StockStatus>(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_products_category').on(t.category)],
);

export const stockLogs = sqliteTable(
  'stock_logs',
  {
    id: text('id').primaryKey(),
    productId: text('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    productName: text('product_name').notNull(),
    userId: text('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    userName: text('user_name').notNull(),
    actionType: text('action_type').$type<StockActionType>().notNull(),
    previousQty: real('previous_qty'),
    newQty: real('new_qty'),
    previousStatus: text('previous_status').$type<StockStatus>(),
    newStatus: text('new_status').$type<StockStatus>(),
    unit: text('unit'),
    note: text('note'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_stock_logs_user_time').on(t.userId, t.createdAt),
    index('idx_stock_logs_product_time').on(t.productId, t.createdAt),
    index('idx_stock_logs_time').on(t.createdAt),
  ],
);

export const productRequests = sqliteTable(
  'product_requests',
  {
    id: text('id').primaryKey(),
    requesterId: text('requester_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    requesterName: text('requester_name').notNull(),
    reason: text('reason').notNull(),
    note: text('note'),
    status: text('status').$type<RequestStatus>().notNull().default('PENDING'),
    reviewedBy: text('reviewed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    reviewerName: text('reviewer_name'),
    adminNote: text('admin_note'),
    reviewedAt: text('reviewed_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_requests_requester').on(t.requesterId, t.status, t.createdAt),
    index('idx_requests_status').on(t.status, t.createdAt),
  ],
);

export const productRequestItems = sqliteTable(
  'product_request_items',
  {
    id: text('id').primaryKey(),
    requestId: text('request_id')
      .notNull()
      .references(() => productRequests.id, { onDelete: 'cascade' }),
    itemName: text('item_name').notNull(),
    quantity: real('quantity').notNull(),
    unit: text('unit').notNull(),
    itemDetail: text('item_detail'),
  },
  (t) => [index('idx_request_items_request').on(t.requestId)],
);

export const notifications = sqliteTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    recipientId: text('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<NotificationType>().notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    referenceId: text('reference_id'),
    isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_notifications_recipient').on(
      t.recipientId,
      t.isRead,
      t.createdAt,
    ),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type StockLogRow = typeof stockLogs.$inferSelect;
export type ProductRequestRow = typeof productRequests.$inferSelect;
export type ProductRequestItemRow = typeof productRequestItems.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
