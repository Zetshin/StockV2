import type { CountMethod, StockStatus } from '../db/schema.js';

export interface StockStatusInput {
  countMethod: CountMethod;
  currentStatus: StockStatus | null;
  currentQty: number | null;
  minQty: number | null;
}

/** Computes effective stock status for both QUANTITY and STATUS products. */
export function computeStockStatus(p: StockStatusInput): StockStatus {
  if (p.countMethod === 'STATUS') {
    return p.currentStatus ?? 'NORMAL';
  }
  const qty = Number(p.currentQty ?? 0);
  const minQty = Number(p.minQty ?? 0);
  if (qty <= 0) return 'OUT_OF_STOCK';
  if (qty <= minQty) return 'LOW';
  return 'NORMAL';
}

export function needsRestock(p: StockStatusInput): boolean {
  return computeStockStatus(p) !== 'NORMAL';
}
