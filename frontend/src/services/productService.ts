import {
  CATEGORY_LABELS,
  type Product,
  type ProductCategory,
  type ProductFormValues,
  type StockStatus,
} from '../types/product';
import { apiRequest } from './apiClient';
import { syncUnitsFromProducts } from './unitService';

export type BackendCountMethod = 'QUANTITY' | 'STATUS';
export type BackendStockStatus = 'NORMAL' | 'LOW' | 'OUT_OF_STOCK';

export interface BackendProductDto {
  id: string;
  name: string;
  category: string | null;
  count_method: BackendCountMethod;
  current_qty: number | null;
  min_qty: number | null;
  unit: string | null;
  current_status: BackendStockStatus | null;
  created_at: string;
  updated_at: string;
}

const HIDDEN_PRODUCTS_STORAGE_KEY = 'siamit_hidden_product_ids_v1';
export const HIDDEN_PRODUCTS_CHANGE_EVENT = 'siamit:hidden-products-changed';

export function loadHiddenProductIds(): Set<string> {
  try {
    const raw = localStorage.getItem(HIDDEN_PRODUCTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0));
    }
  } catch {
    // Ignore storage read errors
  }
  return new Set();
}

function saveHiddenProductIds(ids: Set<string>): void {
  try {
    localStorage.setItem(HIDDEN_PRODUCTS_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage write errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(HIDDEN_PRODUCTS_CHANGE_EVENT));
  }
}

export function setProductsHidden(
  existing: Product[],
  productIds: string[],
  hidden: boolean,
): Product[] {
  const targetSet = new Set(productIds.filter(Boolean));
  if (targetSet.size === 0) return existing;

  const hiddenIds = loadHiddenProductIds();
  for (const id of targetSet) {
    if (hidden) hiddenIds.add(id);
    else hiddenIds.delete(id);
  }
  saveHiddenProductIds(hiddenIds);

  const now = new Date().toISOString();
  return existing.map((item) =>
    targetSet.has(item.id)
      ? {
          ...item,
          isHidden: hidden,
          updatedAt: now,
        }
      : item,
  );
}

export function filterVisibleProducts(products: Product[]): Product[] {
  return products.filter((item) => !item.isHidden);
}

export function mapApiStatusToFrontend(status: BackendStockStatus | null | undefined): StockStatus {
  if (status === 'OUT_OF_STOCK') return 'out';
  if (status === 'LOW') return 'low';
  return 'in_stock';
}

export function mapFrontendStatusToApi(status: StockStatus): BackendStockStatus {
  if (status === 'out') return 'OUT_OF_STOCK';
  if (status === 'low') return 'LOW';
  return 'NORMAL';
}

export function mapApiCategoryToFrontend(raw: string | null | undefined): {
  category: ProductCategory;
  categoryLabel?: string;
} {
  const clean = (raw ?? '').trim();
  if (!clean) {
    return { category: 'uncategorized' };
  }

  const lower = clean.toLowerCase();
  if (lower === 'drink' || clean === 'เครื่องดื่ม') {
    return { category: 'drink' };
  }
  if (lower === 'supply' || clean === 'ของใช้') {
    return { category: 'supply' };
  }
  if (clean.includes('ของใช้')) {
    return { category: 'supply', categoryLabel: clean };
  }
  if (lower === 'snack' || clean === 'ขนม') {
    return { category: 'snack' };
  }
  if (lower === 'food' || clean === 'อาหาร') {
    return { category: 'food' };
  }
  if (lower === 'uncategorized' || clean === 'ไม่ระบุหมวดหมู่' || clean === 'ไม่ระบุหมวด') {
    return { category: 'uncategorized' };
  }

  return { category: 'uncategorized', categoryLabel: clean };
}

export function mapFrontendCategoryToApi(
  category: ProductCategory,
  categoryLabel?: string,
): string | null {
  const custom = categoryLabel?.trim();
  if (category === 'uncategorized') {
    return custom || null;
  }
  return CATEGORY_LABELS[category] ?? null;
}

export function mapBackendProduct(dto: BackendProductDto): Product {
  const { category, categoryLabel } = mapApiCategoryToFrontend(dto.category);
  const trackingType = dto.count_method === 'STATUS' ? 'status' : 'quantity';
  const status = mapApiStatusToFrontend(dto.current_status);
  const hiddenIds = loadHiddenProductIds();

  return {
    id: dto.id,
    name: dto.name,
    category,
    categoryLabel,
    trackingType,
    quantity: trackingType === 'quantity' ? Math.max(0, Number(dto.current_qty ?? 0)) : 0,
    minStock: trackingType === 'quantity' ? Math.max(0, Number(dto.min_qty ?? 0)) : 0,
    unit: dto.unit?.trim() || 'ชิ้น',
    manualStatus: trackingType === 'status' ? status : undefined,
    statusOverride: undefined,
    isHidden: hiddenIds.has(dto.id),
    updatedAt: dto.updated_at || dto.created_at,
  };
}

export async function fetchProducts(signal?: AbortSignal): Promise<Product[]> {
  const rows = await apiRequest<BackendProductDto[]>('/products', { signal });
  const mapped = (Array.isArray(rows) ? rows : []).map(mapBackendProduct);
  syncUnitsFromProducts(mapped);
  return mapped;
}

function buildCreateProductPayload(values: ProductFormValues, note?: string) {
  const isQuantity = values.trackingType === 'quantity';
  const cleanNote = note?.trim();
  return {
    name: values.name.trim(),
    category: mapFrontendCategoryToApi(values.category, values.categoryLabel),
    count_method: isQuantity ? ('QUANTITY' as const) : ('STATUS' as const),
    current_qty: isQuantity ? Math.max(0, Number(values.quantity) || 0) : null,
    min_qty: isQuantity ? Math.max(0, Number(values.minStock) || 0) : null,
    unit: isQuantity ? values.unit.trim() || 'ชิ้น' : null,
    current_status: isQuantity ? null : mapFrontendStatusToApi(values.manualStatus),
    ...(cleanNote ? { note: cleanNote } : {}),
  };
}

export async function createProductApi(
  values: ProductFormValues,
  note?: string,
): Promise<Product> {
  const body = buildCreateProductPayload(values, note);

  const created = await apiRequest<BackendProductDto>('/products', {
    method: 'POST',
    body,
  });

  const mapped = mapBackendProduct(created);
  syncUnitsFromProducts([mapped]);
  return mapped;
}

export async function createProductsBulkApi(
  items: ProductFormValues[],
  note?: string,
): Promise<Product[]> {
  if (items.length === 0) return [];
  if (items.length === 1) {
    const single = await createProductApi(items[0], note);
    return [single];
  }

  const createdRows = await apiRequest<BackendProductDto[]>('/products/bulk', {
    method: 'POST',
    body: {
      items: items.map((item) => buildCreateProductPayload(item, note)),
    },
  });

  const mapped = (Array.isArray(createdRows) ? createdRows : []).map(mapBackendProduct);
  syncUnitsFromProducts(mapped);
  return mapped;
}

export async function updateProductApi(
  productId: string,
  values: ProductFormValues,
  options?: { isAdmin?: boolean },
): Promise<Product> {
  const isQuantity = values.trackingType === 'quantity';
  const isAdmin = options?.isAdmin ?? true;

  const body: Record<string, unknown> = {
    name: values.name.trim(),
    category: mapFrontendCategoryToApi(values.category, values.categoryLabel),
  };

  if (isAdmin) {
    body.count_method = isQuantity ? 'QUANTITY' : 'STATUS';
  }

  if (isQuantity) {
    body.current_qty = Math.max(0, Number(values.quantity) || 0);
    body.unit = values.unit.trim() || 'ชิ้น';
    if (isAdmin) {
      body.min_qty = Math.max(0, Number(values.minStock) || 0);
    }
  } else {
    body.current_status = mapFrontendStatusToApi(values.manualStatus);
  }

  const updated = await apiRequest<BackendProductDto>(`/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body,
  });

  const mapped = mapBackendProduct(updated);
  syncUnitsFromProducts([mapped]);
  return mapped;
}

export async function updateProductQuantityApi(
  productId: string,
  quantity: number,
  note?: string,
): Promise<Product> {
  const safeQty = Math.max(0, Number(quantity) || 0);
  const cleanNote = note?.trim();
  const updated = await apiRequest<BackendProductDto>(`/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body: {
      current_qty: safeQty,
      ...(cleanNote ? { note: cleanNote } : {}),
    },
  });
  return mapBackendProduct(updated);
}

export async function updateProductStatusApi(
  productId: string,
  status: StockStatus,
  note?: string,
): Promise<Product> {
  const cleanNote = note?.trim();
  const updated = await apiRequest<BackendProductDto>(`/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body: {
      current_status: mapFrontendStatusToApi(status),
      ...(cleanNote ? { note: cleanNote } : {}),
    },
  });
  return mapBackendProduct(updated);
}

export async function deleteProductApi(productId: string): Promise<void> {
  await apiRequest<void>(`/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
  const hiddenIds = loadHiddenProductIds();
  if (hiddenIds.delete(productId)) {
    saveHiddenProductIds(hiddenIds);
  }
}

export async function deleteProductsApi(productIds: string[]): Promise<{ deleted: number }> {
  const ids = Array.from(new Set(productIds.filter(Boolean)));
  if (ids.length === 0) return { deleted: 0 };
  const result = await apiRequest<{ deleted: number }>('/products/bulk-delete', {
    method: 'POST',
    body: { ids },
  });
  const hiddenIds = loadHiddenProductIds();
  let changed = false;
  for (const id of ids) {
    if (hiddenIds.delete(id)) changed = true;
  }
  if (changed) {
    saveHiddenProductIds(hiddenIds);
  }
  return result;
}
