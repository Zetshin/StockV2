export type ProductCategory =
  | 'drink'
  | 'supply'
  | 'snack'
  | 'food'
  | 'uncategorized';

export type SelectableProductCategory = Exclude<ProductCategory, 'uncategorized'>;

export type CategoryFilter = 'all' | SelectableProductCategory;

export type TrackingType = 'quantity' | 'status';

export type StockStatus = 'in_stock' | 'low' | 'out';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  /** Optional display label override */
  categoryLabel?: string;
  trackingType: TrackingType;
  /** Used when trackingType === 'quantity' */
  quantity: number;
  /** Minimum threshold before status becomes 'low' */
  minStock: number;
  /** Unit label such as "ชิ้น", "แพ็ค", "ถุง", "ขวด" */
  unit: string;
  /** Used when trackingType === 'status' (e.g. supplies like tissues) */
  manualStatus?: StockStatus;
  /** Optional explicit status override saved from the Update Status page */
  statusOverride?: StockStatus;
  /** Optional product thumbnail/photo (data URL or HTTP(S) URL) */
  imageUrl?: string;
  /** Soft-hidden by admin so the item can be restored later without recreating */
  isHidden?: boolean;
  updatedAt: string;
}

export interface ProductFormValues {
  name: string;
  category: ProductCategory;
  categoryLabel?: string;
  trackingType: TrackingType;
  quantity: number;
  minStock: number;
  unit: string;
  manualStatus: StockStatus;
  /** Optional product photo; pass null on edit to remove existing photo */
  imageUrl?: string | null;
}

export const PRODUCT_CATEGORY_OPTIONS: SelectableProductCategory[] = [
  'drink',
  'supply',
  'snack',
  'food',
];

export const CATEGORY_FILTER_OPTIONS: CategoryFilter[] = [
  'all',
  ...PRODUCT_CATEGORY_OPTIONS,
];

export const CATEGORY_LABELS: Record<CategoryFilter | 'uncategorized', string> = {
  all: 'สินค้า',
  drink: 'เครื่องดื่ม',
  supply: 'ของใช้',
  snack: 'ขนม',
  food: 'อาหาร',
  uncategorized: 'ไม่ระบุ',
};

export const STATUS_LABELS: Record<StockStatus, string> = {
  in_stock: 'มีพอ',
  low: 'ใกล้หมด',
  out: 'หมด',
};

export const STATUS_DETAIL_LABELS: Record<StockStatus, string> = {
  out: 'หมด',
  low: 'ใกล้จะหมด',
  in_stock: 'มีในสต๊อก',
};

export const UNIT_OPTIONS: string[] = [
  'ชิ้น',
  'ขวด',
  'แพ็ค',
  'ถุง',
  'กล่อง',
  'ห่อ',
  'กระป๋อง',
  'ซอง',
  'ลัง',
  'ม้วน',
  'อัน',
];

export function getProductStatus(product: Product): StockStatus {
  if (product.trackingType === 'status') {
    return product.manualStatus ?? 'in_stock';
  }
  if (product.statusOverride) {
    return product.statusOverride;
  }
  if (product.quantity <= 0) {
    return 'out';
  }
  if (product.quantity <= product.minStock) {
    return 'low';
  }
  return 'in_stock';
}

export function getDisplayCategoryLabel(product: Product): string {
  if (product.categoryLabel && product.categoryLabel.trim()) {
    return product.categoryLabel.trim();
  }
  return CATEGORY_LABELS[product.category] ?? 'ไม่ระบุ';
}
