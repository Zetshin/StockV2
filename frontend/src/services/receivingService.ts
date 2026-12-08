import { INITIAL_MOCK_RECEIVING } from '../data/mockReceiving';
import { getProductStatus, STATUS_LABELS, type Product } from '../types/product';
import type {
  NewReceivingItemInput,
  ReceivingChecklistItem,
} from '../types/receiving';
import { recordStockHistory } from './historyService';
import {
  createProduct,
  loadProducts,
  updateProductQuantity,
  updateProductStatus,
} from './productService';
import { formatThaiTimestamp } from './requestService';

const STORAGE_KEY = 'siamit_stock_receiving_v1';

export function loadReceivingItems(): ReceivingChecklistItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_RECEIVING));
      return INITIAL_MOCK_RECEIVING;
    }
    const parsed = JSON.parse(raw) as ReceivingChecklistItem[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to initial mock receiving list
  }
  return INITIAL_MOCK_RECEIVING;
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

export function checkInReceivingItemAndSyncStock(
  existingItems: ReceivingChecklistItem[],
  itemId: string,
  actualQuantity: number,
  actorName: string,
): CheckInResult | null {
  const target = existingItems.find((item) => item.id === itemId);
  if (!target || target.status === 'checked_in') {
    return null;
  }

  const safeActor = actorName.trim() || 'Staff';
  const safeQty = Math.max(1, Math.floor(actualQuantity || target.expectedQuantity || 1));
  const currentProducts = loadProducts();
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
      nextProducts = updateProductQuantity(currentProducts, matchedProduct.id, nextQty);
      const updatedItem = nextProducts.find((p) => p.id === matchedProduct.id);
      const nextStatus = updatedItem ? getProductStatus(updatedItem) : prevStatus;

      recordStockHistory({
        actorName: safeActor,
        productId: matchedProduct.id,
        productName: matchedProduct.name,
        actionType: 'adjust_qty',
        actionLabel: 'ตรวจรับเข้าสต๊อก',
        previousQuantity: prevQty,
        newQuantity: nextQty,
        unit: matchedProduct.unit,
        previousStatus: prevStatus,
        newStatus: nextStatus,
        detailNote: `ตรวจรับ +${safeQty} ${matchedProduct.unit} (อัปเดตจากของเดิม)`,
      });

      resultSummary = `อัปเดตคลังเดิม: ${prevQty} → ${nextQty} ${matchedProduct.unit} (${STATUS_LABELS[nextStatus]})`;
    } else {
      const nextStatus = target.targetStatus || 'in_stock';
      nextProducts = updateProductStatus(currentProducts, matchedProduct.id, nextStatus);

      recordStockHistory({
        actorName: safeActor,
        productId: matchedProduct.id,
        productName: matchedProduct.name,
        actionType: 'update_status',
        actionLabel: 'ตรวจรับเข้าสต๊อก',
        previousStatus: prevStatus,
        newStatus: nextStatus,
        detailNote: `ตรวจรับของตรง · อัปเดตสถานะเป็น ${STATUS_LABELS[nextStatus]}`,
      });

      resultSummary = `อัปเดตสถานะคลังเดิม: ${STATUS_LABELS[prevStatus]} → ${STATUS_LABELS[nextStatus]}`;
    }
  } else {
    nextProducts = createProduct(currentProducts, {
      name: target.productName,
      category: target.category,
      trackingType: target.trackingType,
      quantity: safeQty,
      minStock: target.minStock,
      unit: target.unit,
      manualStatus: target.targetStatus || 'in_stock',
    });

    const created = nextProducts[0];
    if (created) {
      resolvedProductId = created.id;
      recordStockHistory({
        actorName: safeActor,
        productId: created.id,
        productName: created.name,
        actionType: 'add_product',
        actionLabel: 'สร้างสินค้าจากตรวจรับ',
        newQuantity: created.trackingType === 'quantity' ? created.quantity : undefined,
        unit: created.unit,
        detailNote:
          created.trackingType === 'quantity'
            ? `เพิ่มสินค้าใหม่เข้าคลัง · ${created.quantity} ${created.unit}`
            : `เพิ่มสินค้าใหม่เข้าคลัง · สถานะ ${STATUS_LABELS[created.manualStatus ?? 'in_stock']}`,
      });
    }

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
