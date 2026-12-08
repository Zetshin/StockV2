import type { ProductCategory, StockStatus, TrackingType } from './product';

export type ReceivingStatus = 'pending_check' | 'checked_in';

export type ReceivingStatusFilter = 'all' | ReceivingStatus;

export interface ReceivingChecklistItem {
  id: string;
  /** Optional link to an existing product in stock */
  productId?: string;
  productName: string;
  category: ProductCategory;
  trackingType: TrackingType;
  expectedQuantity: number;
  minStock: number;
  unit: string;
  targetStatus: StockStatus;
  note?: string;
  sourceType: 'manual' | 'approved_request';
  sourceRequestId?: string;
  status: ReceivingStatus;
  createdAtLabel: string;
  checkedAtLabel?: string;
  checkedBy?: string;
  resultSummary?: string;
}

export interface NewReceivingItemInput {
  productId?: string;
  productName: string;
  category: ProductCategory;
  trackingType: TrackingType;
  expectedQuantity: number;
  minStock: number;
  unit: string;
  targetStatus: StockStatus;
  note?: string;
  sourceType?: 'manual' | 'approved_request';
  sourceRequestId?: string;
}
