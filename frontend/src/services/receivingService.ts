import { getProductStatus, STATUS_LABELS, type Product } from '../types/product';
import type {
  NewReceivingItemInput,
  ReceivingChecklistItem,
} from '../types/receiving';
import {
  createProductApi,
  updateProductQuantityApi,
  updateProductStatusApi,
} from './productService';
import { formatThaiTimestamp } from './requestService';

const STORAGE_KEY = 'siamit_stock_receiving_v1';

export function loadReceivingItems(): ReceivingChecklistItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as ReceivingChecklistItem[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to empty checklist when storage is unavailable
  }
  return [];
}

export function saveReceivingItems(items: ReceivingChecklistItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function findMatchingProduct(
  products: Product[],
  target: { productId?: string; productName: string },
): Product | undefined {
  if (target.productId) {
    const byId = products.find((item) => item.id === target.productId);
    if (byId) return byId;
  }
  const normalizedName = target.productName.trim().toLowerCase();
  return products.find(
    (item) => item.name.trim().toLowerCase() === normalizedName,
  );
}

export function createReceivingItem(
  existing: ReceivingChecklistItem[],
  input: NewReceivingItemInput,
): ReceivingChecklistItem[] {
  const nextItem: ReceivingChecklistItem = {
    id: `rcv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    productId: input.productId,
    productName: input.productName.trim(),
    category: input.category,
    trackingType: input.trackingType,
    expectedQuantity: Math.max(1, Math.floor(input.expectedQuantity || 1)),
    minStock: Math.max(0, Math.floor(input.minStock || 0)),
    unit: input.unit.trim() || 'ชิ้น',
    targetStatus: input.targetStatus,
    note: input.note?.trim() || undefined,
    sourceType: input.sourceType ?? 'manual',
    sourceRequestId: input.sourceRequestId,
    status: 'pending_check',
    createdAtLabel: formatThaiTimestamp(new Date()),
  };

  const next = [nextItem, ...existing];
  saveReceivingItems(next);
  return next;
}

export function removeReceivingItem(
  existing: ReceivingChecklistItem[],
  itemId: string,
): ReceivingChecklistItem[] {
  const next = existing.filter((item) => item.id !== itemId);
  saveReceivingItems(next);
  return next;
}

export interface CheckInResult {
  nextItems: ReceivingChecklistItem[];
  nextProducts: Product[];
  summaryMessage: string;
}

export async function checkInReceivingItemAndSyncStock(
  existingItems: ReceivingChecklistItem[],
  currentProducts: Product[],
  itemId: string,
  actualQuantity: number,
  actorName: string,
): Promise<CheckInResult | null> {
  const target = existingItems.find((item) => item.id === itemId);
  if (!target || target.status === 'checked_in') {
    return null;
  }

  const safeActor = actorName.trim() || 'Staff';
  const safeQty = Math.max(1, Math.floor(actualQuantity || target.expectedQuantity || 1));
  const matchedProduct = findMatchingProduct(currentProducts, target);

  let nextProducts: Product[];
  let resultSummary: string;
  let resolvedProductId = target.productId;

  if (matchedProduct) {
    resolvedProductId = matchedProduct.id;
    const prevStatus = getProductStatus(matchedProduct);

    if (matchedProduct.trackingType === 'quantity') {
      const prevQty = matchedProduct.quantity;
      const nextQty = prevQty + safeQty;
      const updatedItem = await updateProductQuantityApi(matchedProduct.id, nextQty);
      nextProducts = currentProducts.map((p) =>
        p.id === matchedProduct.id ? updatedItem : p,
      );
      const nextStatus = getProductStatus(updatedItem);

      resultSummary = `อัปเดตคลังเดิม: ${prevQty} → ${updatedItem.quantity} ${updatedItem.unit} (${STATUS_LABELS[nextStatus]})`;
    } else {
      const nextStatus = target.targetStatus || 'in_stock';
      const updatedItem = await updateProductStatusApi(matchedProduct.id, nextStatus);
      nextProducts = currentProducts.map((p) =>
        p.id === matchedProduct.id ? updatedItem : p,
      );

      resultSummary = `อัปเดตสถานะคลังเดิม: ${STATUS_LABELS[prevStatus]} → ${STATUS_LABELS[nextStatus]}`;
    }
  } else {
    const created = await createProductApi({
      name: target.productName,
      category: target.category,
      trackingType: target.trackingType,
      quantity: safeQty,
      minStock: target.minStock,
      unit: target.unit,
      manualStatus: target.targetStatus || 'in_stock',
    });

    resolvedProductId = created.id;
    nextProducts = [created, ...currentProducts];

    resultSummary =
      target.trackingType === 'quantity'
        ? `สร้างสินค้าใหม่เข้าคลังแล้ว (${safeQty} ${target.unit})`
        : `สร้างสินค้าใหม่เข้าคลังแล้ว (${STATUS_LABELS[target.targetStatus || 'in_stock']})`;
  }

  const nowLabel = formatThaiTimestamp(new Date());
  const nextItems = existingItems.map((item) =>
    item.id === itemId
      ? {
          ...item,
          productId: resolvedProductId,
          expectedQuantity: safeQty,
          status: 'checked_in' as const,
          checkedAtLabel: nowLabel,
          checkedBy: safeActor,
          resultSummary,
        }
      : item,
  );
  saveReceivingItems(nextItems);

  return {
    nextItems,
    nextProducts,
    summaryMessage: `ตรวจรับ "${target.productName}" เรียบร้อย · ${resultSummary}`,
  };
}
