import type { HistoryActionType, StockHistoryEntry } from '../types/history';
import { apiRequest } from './apiClient';
import { mapApiStatusToFrontend, type BackendStockStatus } from './productService';

export type BackendStockActionType =
  | 'UPDATE_QTY'
  | 'UPDATE_STATUS'
  | 'ADD_PRODUCT'
  | 'EDIT_PRODUCT'
  | 'DELETE_PRODUCT';

export interface BackendStockLogDto {
  id: string;
  product_id: string | null;
  product_name: string;
  user_id: string | null;
  user_name: string;
  action_type: BackendStockActionType;
  previous_qty: number | null;
  new_qty: number | null;
  previous_status: BackendStockStatus | null;
  new_status: BackendStockStatus | null;
  unit: string | null;
  note: string | null;
  created_at: string;
}

const THAI_WEEKDAYS = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatThaiDateHeader(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  const weekday = THAI_WEEKDAYS[date.getDay()];
  const shortMonth = THAI_SHORT_MONTHS[m - 1];
  return `${weekday}ที่ ${d} ${shortMonth}`;
}

export function formatShortThaiDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const shortMonth = THAI_SHORT_MONTHS[m - 1];
  return `${d} ${shortMonth} ${y}`;
}

function formatThaiTime(date: Date): string {
  if (Number.isNaN(date.getTime())) return '-';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} น.`;
}

function mapActionType(actionType: BackendStockActionType): {
  actionType: HistoryActionType;
  actionLabel: string;
} {
  switch (actionType) {
    case 'UPDATE_QTY':
      return { actionType: 'adjust_qty', actionLabel: 'ปรับยอด' };
    case 'UPDATE_STATUS':
      return { actionType: 'update_status', actionLabel: 'เปลี่ยนสถานะ' };
    case 'ADD_PRODUCT':
      return { actionType: 'add_product', actionLabel: 'เพิ่มสินค้าใหม่' };
    case 'EDIT_PRODUCT':
      return { actionType: 'edit_product', actionLabel: 'แก้ไขสินค้า' };
    case 'DELETE_PRODUCT':
      return { actionType: 'delete_product', actionLabel: 'ลบสินค้า' };
    default:
      return { actionType: 'edit_product', actionLabel: 'แก้ไขสินค้า' };
  }
}

export function mapBackendStockLog(dto: BackendStockLogDto): StockHistoryEntry {
  const created = new Date(dto.created_at);
  const { actionType, actionLabel } = mapActionType(dto.action_type);

  return {
    id: dto.id,
    actorName: dto.user_name || 'ผู้ใช้งาน',
    productId: dto.product_id ?? '',
    productName: dto.product_name,
    actionType,
    actionLabel,
    dateKey: toDateKey(created),
    timeLabel: formatThaiTime(created),
    createdAt: dto.created_at,
    previousQuantity: dto.previous_qty ?? undefined,
    newQuantity: dto.new_qty ?? undefined,
    unit: dto.unit ?? undefined,
    previousStatus: dto.previous_status ? mapApiStatusToFrontend(dto.previous_status) : undefined,
    newStatus: dto.new_status ? mapApiStatusToFrontend(dto.new_status) : undefined,
    detailNote: dto.note?.trim() || undefined,
  };
}

export async function fetchMyStockHistory(
  options?: { days?: number; limit?: number; signal?: AbortSignal },
): Promise<StockHistoryEntry[]> {
  const days = Math.min(365, Math.max(1, options?.days ?? 365));
  const limit = Math.min(1000, Math.max(1, options?.limit ?? 1000));
  const rows = await apiRequest<BackendStockLogDto[]>(
    `/stock-logs/mine?days=${days}&limit=${limit}`,
    { signal: options?.signal },
  );
  return (Array.isArray(rows) ? rows : []).map(mapBackendStockLog);
}

export function dateKeyToStartIso(dateKey: string): string | undefined {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

export function dateKeyToEndExclusiveIso(dateKey: string): string | undefined {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d + 1, 0, 0, 0, 0).toISOString();
}

export async function fetchAllStockHistory(
  options?: {
    startDate?: string;
    endDate?: string;
    userId?: string;
    productId?: string;
    actionType?: BackendStockActionType;
    limit?: number;
    signal?: AbortSignal;
  },
): Promise<StockHistoryEntry[]> {
  const limit = Math.min(10000, Math.max(1, options?.limit ?? 1000));
  const params = new URLSearchParams({ limit: String(limit) });

  const startIso = options?.startDate ? dateKeyToStartIso(options.startDate) : undefined;
  const endIso = options?.endDate ? dateKeyToEndExclusiveIso(options.endDate) : undefined;
  if (startIso) params.set('start', startIso);
  if (endIso) params.set('end', endIso);
  if (options?.userId) params.set('user_id', options.userId);
  if (options?.productId) params.set('product_id', options.productId);
  if (options?.actionType) params.set('action_type', options.actionType);

  const rows = await apiRequest<BackendStockLogDto[]>(`/stock-logs?${params.toString()}`, {
    signal: options?.signal,
  });
  return (Array.isArray(rows) ? rows : []).map(mapBackendStockLog);
}

export async function deleteStockLogsByRangeApi(
  startDate: string,
  endDate: string,
): Promise<{ deleted: number }> {
  const startIso = dateKeyToStartIso(startDate);
  const endIso = dateKeyToEndExclusiveIso(endDate);
  if (!startIso || !endIso) {
    throw new Error('กรุณาระบุช่วงวันที่ให้ถูกต้อง');
  }
  const params = new URLSearchParams({ start: startIso, end: endIso });
  return apiRequest<{ deleted: number }>(`/stock-logs?${params.toString()}`, {
    method: 'DELETE',
  });
}
