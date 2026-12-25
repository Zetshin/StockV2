import { computeStockStatus } from '../common/stock-status.js';
import type {
  NotificationRow,
  ProductRequestItemRow,
  ProductRequestRow,
  ProductRow,
  StockLogRow,
  UserRow,
} from './schema.js';

export type PublicUser = {
  id: string;
  username: string;
  full_name: string;
  role: UserRow['role'];
  can_manage_stock: boolean;
  is_active: boolean;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    full_name: row.fullName,
    role: row.role,
    can_manage_stock: row.canManageStock,
    is_active: row.isActive,
    avatar_url: row.avatarUrl ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export function toProductDto(row: ProductRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    count_method: row.countMethod,
    current_qty: row.currentQty,
    min_qty: row.minQty,
    unit: row.unit,
    current_status: computeStockStatus(row),
    image_url: row.imageUrl ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export function toStockLogDto(row: StockLogRow) {
  return {
    id: row.id,
    product_id: row.productId,
    product_name: row.productName,
    user_id: row.userId,
    user_name: row.userName,
    action_type: row.actionType,
    previous_qty: row.previousQty,
    new_qty: row.newQty,
    previous_status: row.previousStatus,
    new_status: row.newStatus,
    unit: row.unit,
    note: row.note,
    created_at: row.createdAt.toISOString(),
  };
}

export function toProductRequestItemDto(row: ProductRequestItemRow) {
  return {
    id: row.id,
    request_id: row.requestId,
    item_name: row.itemName,
    quantity: row.quantity,
    unit: row.unit,
    item_detail: row.itemDetail,
    status: row.status,
    review_note: row.reviewNote ?? null,
  };
}

export function toProductRequestDto(
  row: ProductRequestRow,
  items: ProductRequestItemRow[] = [],
) {
  return {
    id: row.id,
    requester_id: row.requesterId,
    requester_name: row.requesterName,
    reason: row.reason,
    note: row.note,
    status: row.status,
    reviewed_by: row.reviewedBy,
    reviewer_name: row.reviewerName,
    admin_note: row.adminNote,
    reviewed_at: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    items: items.map(toProductRequestItemDto),
  };
}

export function toNotificationDto(row: NotificationRow) {
  return {
    id: row.id,
    recipient_id: row.recipientId,
    type: row.type,
    title: row.title,
    message: row.message,
    reference_id: row.referenceId,
    is_read: row.isRead,
    created_at: row.createdAt.toISOString(),
  };
}
