import { INITIAL_MOCK_HISTORY } from '../data/mockHistory';
import type { HistoryActionType, StockHistoryEntry } from '../types/history';
import type { StockStatus } from '../types/product';

const STORAGE_KEY = 'siamit_stock_history_v1';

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
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} น.`;
}

export function loadStockHistory(): StockHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_HISTORY));
      return INITIAL_MOCK_HISTORY;
    }
    const parsed = JSON.parse(raw) as StockHistoryEntry[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to initial mock data
  }
  return INITIAL_MOCK_HISTORY;
}

export function saveStockHistory(entries: StockHistoryEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export interface RecordHistoryInput {
  actorName: string;
  productId: string;
  productName: string;
  actionType: HistoryActionType;
  actionLabel: string;
  previousQuantity?: number;
  newQuantity?: number;
  unit?: string;
  previousStatus?: StockStatus;
  newStatus?: StockStatus;
  detailNote?: string;
}

export function recordStockHistory(input: RecordHistoryInput): StockHistoryEntry[] {
  const now = new Date();
  const entry: StockHistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: input.actorName.trim() || 'Donut',
    productId: input.productId,
    productName: input.productName,
    actionType: input.actionType,
    actionLabel: input.actionLabel,
    dateKey: toDateKey(now),
    timeLabel: formatThaiTime(now),
    createdAt: now.toISOString(),
    previousQuantity: input.previousQuantity,
    newQuantity: input.newQuantity,
    unit: input.unit,
    previousStatus: input.previousStatus,
    newStatus: input.newStatus,
    detailNote: input.detailNote,
  };

  const existing = loadStockHistory();
  const next = [entry, ...existing];
  saveStockHistory(next);
  return next;
}
