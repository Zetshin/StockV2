import type { ProductCategory } from './product';

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export type RequestStatusFilter = 'all' | RequestStatus;

export type AdminHistoryFilter = 'all' | 'approved' | 'rejected';

export interface ProductRequestLineItem {
  id: string;
  productName: string;
  quantity: number;
  unit: string;
  category?: ProductCategory;
  isExistingProduct?: boolean;
  itemDetail?: string;
}

export interface ProductRequest {
  id: string;
  requesterName: string;
  department?: string;
  productName: string;
  category?: ProductCategory;
  quantity: number;
  unit: string;
  items: ProductRequestLineItem[];
  reason?: string;
  extraNote?: string;
  status: RequestStatus;
  reviewedBy?: string;
  adminComment?: string;
  approvedStatusText?: string;
  isPurchased?: boolean;
  rejectReason?: string;
  createdAtLabel: string;
  updatedAtLabel?: string;
}

export interface NewProductRequestLineInput {
  productName: string;
  category?: ProductCategory;
  quantity: number;
  unit: string;
  isExistingProduct?: boolean;
}

export interface NewProductRequestValues {
  items?: NewProductRequestLineInput[];
  productName?: string;
  category?: ProductCategory;
  quantity?: number;
  unit?: string;
  extraNote?: string;
  reason?: string;
  department?: string;
}

export const REQUEST_STATUS_FILTER_LABELS: Record<RequestStatusFilter, string> = {
  all: 'ทั้งหมด',
  pending: 'รอตรวจสอบ',
  approved: 'อนุมัติแล้ว',
  rejected: 'ไม่อนุมัติ',
};

export const REQUEST_STATUS_BADGE_LABELS: Record<RequestStatus, string> = {
  pending: 'แอดมินกำลังตรวจสอบคำขอ',
  approved: 'อนุมัติแล้ว · รอจัดซื้อ',
  rejected: 'ไม่อนุมัติ',
};
