import type {
  PurchaseListItem,
  ReceivePurchasePayload,
} from '../components/admin/ReceivePurchaseModal';
import {
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type StockStatus,
} from '../types/product';
import type { ProductRequest } from '../types/request';
import {
  createProductApi,
  deleteProductApi,
  filterVisibleProducts,
  setProductsHidden,
  updateProductQuantityApi,
  updateProductStatusApi,
} from './productService';
import {
  cancelProductRequestApi,
  markProductRequestPurchasedApi,
} from './requestService';
import { incrementUnitUsage, loadUnits } from './unitService';

const SKIPPED_RESTOCK_STORAGE_KEY = 'siamit_skipped_restock_v1';
export const SKIPPED_RESTOCK_CHANGE_EVENT = 'siamit:skipped-restock-changed';

interface SkippedRestockSnapshot {
  qty: number;
  status: StockStatus;
}

type SkippedRestockMap = Record<string, SkippedRestockSnapshot>;

export function loadSkippedRestockMap(): SkippedRestockMap {
  try {
    const raw = localStorage.getItem(SKIPPED_RESTOCK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as SkippedRestockMap;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function saveSkippedRestockMap(map: SkippedRestockMap): void {
  try {
    localStorage.setItem(SKIPPED_RESTOCK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SKIPPED_RESTOCK_CHANGE_EVENT));
  }
}

export function skipRestockProduct(product: Product): void {
  const map = loadSkippedRestockMap();
  map[product.id] = {
    qty: product.quantity,
    status: getProductStatus(product),
  };
  saveSkippedRestockMap(map);
}

export function restoreSkippedRestockProduct(productId: string): void {
  const map = loadSkippedRestockMap();
  if (productId in map) {
    delete map[productId];
    saveSkippedRestockMap(map);
  }
}

export function restoreAllSkippedRestockProducts(): void {
  saveSkippedRestockMap({});
}

export function isRestockProductSkipped(
  product: Product,
  skippedMap: SkippedRestockMap,
): boolean {
  const snap = skippedMap[product.id];
  if (!snap) return false;
  // Auto-unskip if product's stock/status changed since it was skipped
  return snap.qty === product.quantity && snap.status === getProductStatus(product);
}

/**
 * Builds the unified, deduplicated list of items to purchase / receive into stock:
 * 1. Visible products with status 'out' or 'low' (merged with any approved unpurchased requests of the same name)
 * 2. Remaining approved unpurchased employee requests not already covered in (1)
 */
export function buildPurchaseList(
  products: Product[],
  requests: ProductRequest[],
  options?: { includeSkipped?: boolean },
): PurchaseListItem[] {
  const list: PurchaseListItem[] = [];
  const approvedByName = new Map<string, ProductRequest[]>();
  const skippedMap = options?.includeSkipped ? {} : loadSkippedRestockMap();

  for (const req of requests) {
    if (
      req.status === 'approved' &&
      !req.isPurchased &&
      req.approvedStatusText !== 'จัดซื้อแล้ว'
    ) {
      const key = req.productName.trim().toLowerCase();
      const bucket = approvedByName.get(key);
      if (bucket) bucket.push(req);
      else approvedByName.set(key, [req]);
    }
  }

  const consumedRequestNames = new Set<string>();

  for (const prod of filterVisibleProducts(products)) {
    const st = getProductStatus(prod);
    if (st === 'out' || st === 'low') {
      const key = prod.name.trim().toLowerCase();
      const linkedRequests = approvedByName.get(key) ?? [];

      // If skipped AND no active approved request is linked, skip from active list
      if (
        !options?.includeSkipped &&
        linkedRequests.length === 0 &&
        isRestockProductSkipped(prod, skippedMap)
      ) {
        continue;
      }

      if (linkedRequests.length > 0) {
        consumedRequestNames.add(key);
      }

      const restockNeeded =
        prod.trackingType === 'quantity'
          ? Math.max(1, prod.minStock - prod.quantity)
          : 1;
      const requestQtySum = linkedRequests.reduce(
        (sum, r) => sum + Math.max(1, r.quantity || 1),
        0,
      );
      const needed =
        prod.trackingType === 'quantity'
          ? Math.max(restockNeeded, requestQtySum)
          : 1;

      const baseStockDetail =
        prod.trackingType === 'quantity'
          ? `คงเหลือ ${prod.quantity} / ขั้นต่ำ ${prod.minStock} ${prod.unit} · ${STATUS_LABELS[st]}`
          : `สถานะปัจจุบัน: ${STATUS_LABELS[st]}`;
      const requesterNames = Array.from(
        new Set(linkedRequests.map((r) => r.requesterName)),
      ).join(', ');
      const subDetail =
        linkedRequests.length > 0
          ? `จากคำขอของ ${requesterNames} · ${baseStockDetail}`
          : baseStockDetail;

      list.push({
        id: `restock-${prod.id}`,
        sourceType: 'restock',
        productName: prod.name,
        sourceLabel: 'เติมสต๊อก',
        quantityText:
          prod.trackingType === 'quantity'
            ? `${needed} ${prod.unit}`
            : STATUS_LABELS[st],
        suggestedQuantity: needed,
        unit: prod.unit,
        subDetail,
        product: prod,
        linkedRequests: linkedRequests.length > 0 ? linkedRequests : undefined,
      });
    }
  }

  for (const req of requests) {
    if (
      req.status === 'approved' &&
      !req.isPurchased &&
      req.approvedStatusText !== 'จัดซื้อแล้ว'
    ) {
      const normalizedReqName = req.productName.trim().toLowerCase();
      if (consumedRequestNames.has(normalizedReqName)) {
        continue;
      }
      const matchedProduct = products.find(
        (prod) => prod.name.trim().toLowerCase() === normalizedReqName,
      );
      list.push({
        id: `req-${req.id}`,
        sourceType: 'request',
        productName: req.productName,
        sourceLabel: 'คำขอพนักงาน',
        quantityText: `${req.quantity} ${req.unit}`,
        suggestedQuantity: Math.max(1, req.quantity || 1),
        unit: req.unit,
        subDetail: `ขอโดย ${req.requesterName}${req.reason ? ` · ${req.reason}` : ''}`,
        request: req,
        matchedProduct,
      });
    }
  }

  return list;
}

/** Returns existing out/low products that were skipped/cancelled for this purchase round */
export function getSkippedRestockProducts(
  products: Product[],
  requests: ProductRequest[],
): Product[] {
  const skippedMap = loadSkippedRestockMap();
  const approvedNames = new Set(
    requests
      .filter(
        (r) =>
          r.status === 'approved' &&
          !r.isPurchased &&
          r.approvedStatusText !== 'จัดซื้อแล้ว',
      )
      .map((r) => r.productName.trim().toLowerCase()),
  );

  return filterVisibleProducts(products).filter((prod) => {
    const st = getProductStatus(prod);
    if (st !== 'out' && st !== 'low') return false;
    if (approvedNames.has(prod.name.trim().toLowerCase())) return false;
    return isRestockProductSkipped(prod, skippedMap);
  });
}

/**
 * Executes receive-to-stock for either an Admin or an assigned Staff member:
 * - Updates existing product quantity/status (or creates a new product) with audit note
 * - Marks any linked approved employee requests as PURCHASED
 */
export async function receivePurchaseItemAndSync(
  item: PurchaseListItem,
  payload: ReceivePurchasePayload,
  allProducts: Product[],
): Promise<{ toastMessage: string }> {
  if (item.sourceType === 'restock' && item.product) {
    const prod = item.product;
    const logNote = payload.note || 'รับเข้าคลังจากรายการซื้อ';
    const linked = item.linkedRequests ?? [];

    if (prod.trackingType === 'quantity') {
      const nextQty = Number((prod.quantity + payload.receivedQuantity).toFixed(2));
      await updateProductQuantityApi(prod.id, nextQty, logNote);
      restoreSkippedRestockProduct(prod.id);
      if (linked.length > 0) {
        await Promise.all(
          linked.map((req) =>
            markProductRequestPurchasedApi(
              req.id,
              payload.note || 'จัดซื้อและรับสินค้าเข้าคลังเรียบร้อยแล้ว',
            ),
          ),
        );
      }
      return {
        toastMessage:
          linked.length > 0
            ? `รับ "${prod.name}" เข้าคลังแล้ว (+${payload.receivedQuantity} ${prod.unit} · คงเหลือ ${nextQty} ${prod.unit}) และปิดคำขอจัดซื้อแล้ว`
            : `รับ "${prod.name}" เข้าคลังแล้ว (+${payload.receivedQuantity} ${prod.unit} · คงเหลือ ${nextQty} ${prod.unit})`,
      };
    }

    await updateProductStatusApi(prod.id, payload.targetStatus, logNote);
    restoreSkippedRestockProduct(prod.id);
    if (linked.length > 0) {
      await Promise.all(
        linked.map((req) =>
          markProductRequestPurchasedApi(
            req.id,
            payload.note || 'จัดซื้อและรับสินค้าเข้าคลังเรียบร้อยแล้ว',
          ),
        ),
      );
    }
    return {
      toastMessage:
        linked.length > 0
          ? `รับ "${prod.name}" เข้าคลังแล้ว (สถานะ: ${STATUS_LABELS[payload.targetStatus]}) และปิดคำขอจัดซื้อแล้ว`
          : `รับ "${prod.name}" เข้าคลังแล้ว (สถานะ: ${STATUS_LABELS[payload.targetStatus]})`,
    };
  }

  if (item.sourceType === 'request' && item.request) {
    const req = item.request;
    const logNote =
      payload.note || `รับเข้าคลังจากคำขอพนักงาน (${req.requesterName})`;
    let stockSummary = '';

    if (payload.syncToInventory) {
      const matched = item.matchedProduct;
      if (matched) {
        if (matched.isHidden) {
          setProductsHidden(allProducts, [matched.id], false);
        }
        if (matched.trackingType === 'quantity') {
          const nextQty = Number(
            (matched.quantity + payload.receivedQuantity).toFixed(2),
          );
          await updateProductQuantityApi(matched.id, nextQty, logNote);
          restoreSkippedRestockProduct(matched.id);
          stockSummary = `บวกคลังเดิม +${payload.receivedQuantity} ${matched.unit} (คงเหลือ ${nextQty})`;
        } else {
          await updateProductStatusApi(matched.id, payload.targetStatus, logNote);
          restoreSkippedRestockProduct(matched.id);
          stockSummary = `อัปเดตสถานะเป็น ${STATUS_LABELS[payload.targetStatus]}`;
        }
      } else {
        await createProductApi(
          {
            name: payload.productName,
            category: payload.category,
            trackingType: payload.trackingType,
            quantity: payload.receivedQuantity,
            minStock: payload.minStock,
            unit: payload.unit,
            manualStatus: payload.targetStatus,
          },
          logNote,
        );
        if (payload.trackingType === 'quantity' && payload.unit.trim()) {
          incrementUnitUsage(loadUnits(), payload.unit.trim());
        }
        stockSummary =
          payload.trackingType === 'quantity'
            ? `เพิ่มสินค้าใหม่ ${payload.receivedQuantity} ${payload.unit}`
            : `เพิ่มสินค้าใหม่ (${STATUS_LABELS[payload.targetStatus]})`;
      }
    }

    await markProductRequestPurchasedApi(
      req.id,
      payload.note || 'จัดซื้อและรับสินค้าเข้าคลังเรียบร้อยแล้ว',
    );

    return {
      toastMessage: stockSummary
        ? `รับ "${req.productName}" เข้าคลัง (${stockSummary}) และปิดคำขอแล้ว`
        : `ปิดคำขอ "${req.productName}" เป็นจัดซื้อแล้ว`,
    };
  }

  return { toastMessage: 'บันทึกข้อมูลเรียบร้อยแล้ว' };
}

/**
 * Cancels an unpurchased item from the receive / purchase list:
 * - Cancels linked/source approved requests in backend
 * - Optionally removes the product from inventory (e.g. newly approved 0-stock item), or skips it for this round
 */
export async function cancelPurchaseItemAndSync(
  item: PurchaseListItem,
  options: { removeProductFromStock: boolean },
): Promise<{ toastMessage: string }> {
  if (item.sourceType === 'request' && item.request) {
    await cancelProductRequestApi(item.request.id);
    return {
      toastMessage: `ยกเลิกรายการ "${item.productName}" แล้ว (ไม่ได้จัดซื้อ)`,
    };
  }

  if (item.sourceType === 'restock' && item.product) {
    const linked = item.linkedRequests ?? [];
    if (linked.length > 0) {
      await Promise.all(linked.map((req) => cancelProductRequestApi(req.id)));
    }

    if (options.removeProductFromStock) {
      await deleteProductApi(item.product.id);
      restoreSkippedRestockProduct(item.product.id);
      return {
        toastMessage:
          linked.length > 0
            ? `ยกเลิกคำขอและนำสินค้า "${item.productName}" ออกจากคลังแล้ว`
            : `ยกเลิกและนำสินค้า "${item.productName}" ออกจากคลังแล้ว`,
      };
    }

    skipRestockProduct(item.product);
    return {
      toastMessage:
        linked.length > 0
          ? `ยกเลิกคำขอและข้ามรายการ "${item.productName}" รอบนี้แล้ว`
          : `ยกเลิก/ข้ามรายการ "${item.productName}" รอบนี้แล้ว (เก็บสินค้าเดิมในคลัง)`,
    };
  }

  return { toastMessage: 'ยกเลิกรายการเรียบร้อยแล้ว' };
}

export function buildDefaultReceivePayload(
  item: PurchaseListItem,
  sharedNote?: string,
): ReceivePurchasePayload {
  const existingProduct =
    item.sourceType === 'restock' ? item.product : item.matchedProduct;
  const qty = Math.max(1, item.suggestedQuantity || 1);
  const defaultMinStock = existingProduct
    ? existingProduct.minStock
    : qty <= 1
      ? 0
      : Math.max(1, Math.min(5, Math.floor(qty / 2)));

  let note = sharedNote?.trim() || '';
  if (!note) {
    if (item.sourceType === 'request' && item.request) {
      note = `รับเข้าคลังทั้งหมด (คำขอของ ${item.request.requesterName})`;
    } else if (item.linkedRequests && item.linkedRequests.length > 0) {
      const names = Array.from(
        new Set(item.linkedRequests.map((r) => r.requesterName)),
      ).join(', ');
      note = `รับเข้าคลังทั้งหมด (คำขอของ ${names})`;
    } else {
      note = 'รับเข้าคลังทั้งหมดจากรายการซื้อ';
    }
  }

  return {
    syncToInventory: true,
    productName: existingProduct?.name ?? item.productName,
    trackingType: existingProduct?.trackingType ?? 'quantity',
    receivedQuantity: qty,
    minStock: defaultMinStock,
    unit: existingProduct?.unit || item.unit || 'ชิ้น',
    category:
      existingProduct?.category ?? item.request?.category ?? 'uncategorized',
    targetStatus: 'in_stock',
    note,
  };
}

export interface BulkReceiveResult {
  succeeded: number;
  failed: Array<{ name: string; reason: string }>;
}

export async function receivePurchaseItemsBulk(
  items: PurchaseListItem[],
  sharedNote: string,
  allProducts: Product[],
  onProgress?: (completed: number, total: number) => void,
): Promise<BulkReceiveResult> {
  let succeeded = 0;
  const failed: Array<{ name: string; reason: string }> = [];
  const total = items.length;

  for (let i = 0; i < total; i += 1) {
    const item = items[i];
    try {
      const payload = buildDefaultReceivePayload(item, sharedNote);
      await receivePurchaseItemAndSync(item, payload, allProducts);
      succeeded += 1;
    } catch (err) {
      failed.push({
        name: item.productName,
        reason: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด',
      });
    }
    onProgress?.(i + 1, total);
  }

  return { succeeded, failed };
}
