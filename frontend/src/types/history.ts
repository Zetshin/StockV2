import type { StockStatus } from './product';

export type HistoryActionType =
  | 'adjust_qty'
  | 'update_status'
  | 'add_product'
  | 'edit_product'
  | 'delete_product'
  | 'hide_product'
  | 'unhide_product';

export type DateRangePreset = 'all' | 'today' | '7d' | '30d' | 'custom';

export interface StockHistoryEntry {
  id: string;
  actorName: string;
  productId: string;
  productName: string;
  actionType: HistoryActionType;
  actionLabel: string;
  /** ISO date string YYYY-MM-DD for accurate filtering & grouping */
  dateKey: string;
  /** Time string e.g. "09:58 น." */
  timeLabel: string;
  /** ISO timestamp for sorting newest first */
  createdAt: string;
  /** For quantity changes */
  previousQuantity?: number;
  newQuantity?: number;
  unit?: string;
  /** For status changes */
  previousStatus?: StockStatus;
  newStatus?: StockStatus;
  /** Optional summary note for add/edit product */
  detailNote?: string;
}

export const DATE_PRESET_LABELS: Record<Exclude<DateRangePreset, 'custom'>, string> = {
  all: 'ทั้งหมด',
  today: 'วันนี้',
  '7d': '7 วันล่าสุด',
  '30d': '30 วันล่าสุด',
};
