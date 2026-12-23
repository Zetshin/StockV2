import type {
  LinkedRequestLineRef,
  PurchaseListItem,
  ReceivePurchasePayload,
} from '../components/admin/ReceivePurchaseModal';
import {
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type StockStatus,
  type TrackingType,
} from '../types/product';
import type { ProductRequest, ProductRequestLineItem } from '../types/request';
import { normalizeProductNameExact } from './productNameMatchService';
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
const PARTIAL_REQ_LINES_STORAGE_KEY = 'siamit_partial_req_lines_v1';
export const SKIPPED_RESTOCK_CHANGE_EVENT = 'siamit:skipped-restock-changed';

interface SkippedRestockSnapshot {
  qty: number;
  status: StockStatus;
}

type SkippedRestockMap = Record<string, SkippedRestockSnapshot>;
type PartialReqLinesMap = Record<string, Record<string, 'received' | 'cancelled'>>;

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

function loadPartialReqLinesMap(): PartialReqLinesMap {
  try {
    const raw = localStorage.getItem(PARTIAL_REQ_LINES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as PartialReqLinesMap;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function savePartialReqLinesMap(map: PartialReqLinesMap): void {
  try {
    localStorage.setItem(PARTIAL_REQ_LINES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SKIPPED_RESTOCK_CHANGE_EVENT));
  }
}

function isRequestLineHandled(
  requestId: string,
  lineId: string,
  partialMap: PartialReqLinesMap,
): boolean {
  return Boolean(partialMap[requestId]?.[lineId]);
}

async function settleRequestLineOutcome(
  request: ProductRequest,
  lineItem: ProductRequestLineItem,
  outcome: 'received' | 'cancelled',
  note?: string,
): Promise<boolean> {
  const totalLines = request.items.length;

  // Single-item request: update backend status directly
  if (totalLines <= 1) {
    if (outcome === 'received') {
      await markProductRequestPurchasedApi(
        request.id,
        note || 'จัดซื้อและรับสินค้าเข้าคลังเรียบร้อยแล้ว',
      );
    } else {
      await cancelProductRequestApi(request.id);
    }
    return true;
  }

  // Multi-item request: track per-line completion until all lines are settled
  const map = loadPartialReqLinesMap();
  const entry = { ...(map[request.id] ?? {}), [lineItem.id]: outcome };
  map[request.id] = entry;

  const allSettled = request.items.every((line) => Boolean(entry[line.id]));
  if (!allSettled) {
    savePartialReqLinesMap(map);
    return false;
  }

  const anyReceived = Object.values(entry).some((status) => status === 'received');
  if (anyReceived) {
    await markProductRequestPurchasedApi(
      request.id,
      note || 'จัดซื้อและรับสินค้าเข้าคลังครบตามคำขอแล้ว',
    );
  } else {
    await cancelProductRequestApi(request.id);
  }

  delete map[request.id];
  savePartialReqLinesMap(map);
  return true;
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
  return snap.qty === product.quantity && snap.status === getProductStatus(product);
}

/**
 * Builds the unified, deduplicated list of items to purchase / receive into stock:
 * 1. Visible products with status 'out' or 'low' (merged with any approved unpurchased request line items of the same name)
 * 2. Remaining approved unpurchased employee request line items not already covered in (1)
 */
export function buildPurchaseList(
  products: Product[],
  requests: ProductRequest[],
  options?: { includeSkipped?: boolean },
): PurchaseListItem[] {
  const list: PurchaseListItem[] = [];
  const approvedLinesByName = new Map<string, LinkedRequestLineRef[]>();
  const skippedMap = options?.includeSkipped ? {} : loadSkippedRestockMap();
  const partialMap = loadPartialReqLinesMap();

  for (const req of requests) {
    if (
      req.status === 'approved' &&
      !req.isPurchased &&
      req.approvedStatusText !== 'จัดซื้อแล้ว'
    ) {
      const lines = req.items.length > 0 ? req.items : [];
      for (const line of lines) {
        if (isRequestLineHandled(req.id, line.id, partialMap)) {
          continue;
        }
        const key = line.productName.trim().toLowerCase();
        const bucket = approvedLinesByName.get(key);
        const ref: LinkedRequestLineRef = { request: req, lineItem: line };
        if (bucket) bucket.push(ref);
        else approvedLinesByName.set(key, [ref]);
      }
    }
  }

  const consumedRequestNames = new Set<string>();

  for (const prod of filterVisibleProducts(products)) {
    const st = getProductStatus(prod);
    if (st === 'out' || st === 'low') {
      const key = prod.name.trim().toLowerCase();
      const linkedLines = approvedLinesByName.get(key) ?? [];

      if (
        !options?.includeSkipped &&
        linkedLines.length === 0 &&
        isRestockProductSkipped(prod, skippedMap)
      ) {
        continue;
      }

      if (linkedLines.length > 0) {
        consumedRequestNames.add(key);
      }

      const restockNeeded =
        prod.trackingType === 'quantity'
          ? Math.max(1, prod.minStock - prod.quantity)
          : 1;
      const requestQtySum = linkedLines.reduce(
        (sum, ref) => sum + Math.max(1, ref.lineItem.quantity || 1),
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
        new Set(linkedLines.map((ref) => ref.request.requesterName)),
      ).join(', ');
      const subDetail =
        linkedLines.length > 0
          ? `จากคำขอของ ${requesterNames} · ${baseStockDetail}`
          : baseStockDetail;

      const uniqueLinkedRequests = Array.from(
        new Map(linkedLines.map((ref) => [ref.request.id, ref.request])).values(),
      );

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
        linkedRequests:
          uniqueLinkedRequests.length > 0 ? uniqueLinkedRequests : undefined,
        linkedRequestLines: linkedLines.length > 0 ? linkedLines : undefined,
      });
    }
  }

  for (const req of requests) {
    if (
      req.status === 'approved' &&
      !req.isPurchased &&
      req.approvedStatusText !== 'จัดซื้อแล้ว'
    ) {
      const lines = req.items.length > 0 ? req.items : [];
      for (const line of lines) {
        if (isRequestLineHandled(req.id, line.id, partialMap)) {
          continue;
        }
        const normalizedLineName = line.productName.trim().toLowerCase();
        if (consumedRequestNames.has(normalizedLineName)) {
          continue;
        }
        const matchedProduct = products.find(
          (prod) => prod.name.trim().toLowerCase() === normalizedLineName,
        );
        list.push({
          id: `req-${req.id}-${line.id}`,
          sourceType: 'request',
          productName: line.productName,
          sourceLabel: 'คำขอพนักงาน',
          quantityText: `${line.quantity} ${line.unit}`,
          suggestedQuantity: Math.max(1, line.quantity || 1),
          unit: line.unit,
          subDetail: `ขอโดย ${req.requesterName}${req.reason ? ` · ${req.reason}` : ''}`,
          request: req,
          requestLineItem: line,
          matchedProduct,
        });
      }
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
  const partialMap = loadPartialReqLinesMap();
  const approvedNames = new Set<string>();

  for (const r of requests) {
    if (
      r.status === 'approved' &&
      !r.isPurchased &&
      r.approvedStatusText !== 'จัดซื้อแล้ว'
    ) {
      for (const line of r.items) {
        if (!isRequestLineHandled(r.id, line.id, partialMap)) {
          approvedNames.add(line.productName.trim().toLowerCase());
        }
      }
    }
  }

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
 * - Marks any linked approved employee request line items as received (and closes parent request when all lines are done)
 */
export async function receivePurchaseItemAndSync(
  item: PurchaseListItem,
  payload: ReceivePurchasePayload,
  allProducts: Product[],
): Promise<{ toastMessage: string }> {
  if (item.sourceType === 'restock' && item.product) {
    const prod = item.product;
    const logNote = payload.note || 'รับเข้าคลังจากรายการซื้อ';
    const linkedLines = item.linkedRequestLines ?? [];

    if (prod.trackingType === 'quantity') {
      const nextQty = Number((prod.quantity + payload.receivedQuantity).toFixed(2));
      await updateProductQuantityApi(prod.id, nextQty, logNote);
      restoreSkippedRestockProduct(prod.id);

      let closedAny = false;
      for (const ref of linkedLines) {
        const closed = await settleRequestLineOutcome(
          ref.request,
          ref.lineItem,
          'received',
          payload.note,
        );
        if (closed) closedAny = true;
      }

      return {
        toastMessage: closedAny
          ? `รับ "${prod.name}" เข้าคลังแล้ว (+${payload.receivedQuantity} ${prod.unit} · คงเหลือ ${nextQty} ${prod.unit}) และปิดคำขอจัดซื้อแล้ว`
          : `รับ "${prod.name}" เข้าคลังแล้ว (+${payload.receivedQuantity} ${prod.unit} · คงเหลือ ${nextQty} ${prod.unit})`,
      };
    }

    await updateProductStatusApi(prod.id, payload.targetStatus, logNote);
    restoreSkippedRestockProduct(prod.id);

    let closedAny = false;
    for (const ref of linkedLines) {
      const closed = await settleRequestLineOutcome(
        ref.request,
        ref.lineItem,
        'received',
        payload.note,
      );
      if (closed) closedAny = true;
    }

    return {
      toastMessage: closedAny
        ? `รับ "${prod.name}" เข้าคลังแล้ว (สถานะ: ${STATUS_LABELS[payload.targetStatus]}) และปิดคำขอจัดซื้อแล้ว`
        : `รับ "${prod.name}" เข้าคลังแล้ว (สถานะ: ${STATUS_LABELS[payload.targetStatus]})`,
    };
  }

  if (item.sourceType === 'request' && item.request) {
    const req = item.request;
    const lineItem: ProductRequestLineItem = item.requestLineItem ??
      req.items[0] ?? {
        id: `${req.id}-0`,
        productName: item.productName,
        quantity: item.suggestedQuantity,
        unit: item.unit,
      };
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

    const closedParent = await settleRequestLineOutcome(
      req,
      lineItem,
      'received',
      payload.note,
    );

    return {
      toastMessage: stockSummary
        ? closedParent
          ? `รับ "${item.productName}" เข้าคลัง (${stockSummary}) และปิดคำขอแล้ว`
          : `รับ "${item.productName}" เข้าคลังแล้ว (${stockSummary})`
        : closedParent
          ? `ปิดคำขอ "${item.productName}" เป็นจัดซื้อแล้ว`
          : `บันทึกจัดซื้อ "${item.productName}" แล้ว`,
    };
  }

  return { toastMessage: 'บันทึกข้อมูลเรียบร้อยแล้ว' };
}

/**
 * Cancels an unpurchased item from the receive / purchase list:
 * - Settles linked/source approved request line items as cancelled
 * - Optionally removes the product from inventory, or skips it for this round
 */
export async function cancelPurchaseItemAndSync(
  item: PurchaseListItem,
  options: { removeProductFromStock: boolean },
): Promise<{ toastMessage: string }> {
  if (item.sourceType === 'request' && item.request) {
    const lineItem: ProductRequestLineItem = item.requestLineItem ??
      item.request.items[0] ?? {
        id: `${item.request.id}-0`,
        productName: item.productName,
        quantity: item.suggestedQuantity,
        unit: item.unit,
      };
    await settleRequestLineOutcome(item.request, lineItem, 'cancelled');
    return {
      toastMessage: `ยกเลิกรายการ "${item.productName}" แล้ว (ไม่ได้จัดซื้อ)`,
    };
  }

  if (item.sourceType === 'restock' && item.product) {
    const linkedLines = item.linkedRequestLines ?? [];
    for (const ref of linkedLines) {
      await settleRequestLineOutcome(ref.request, ref.lineItem, 'cancelled');
    }

    if (options.removeProductFromStock) {
      await deleteProductApi(item.product.id);
      restoreSkippedRestockProduct(item.product.id);
      return {
        toastMessage:
          linkedLines.length > 0
            ? `ยกเลิกคำขอและนำสินค้า "${item.productName}" ออกจากคลังแล้ว`
            : `ยกเลิกและนำสินค้า "${item.productName}" ออกจากคลังแล้ว`,
      };
    }

    skipRestockProduct(item.product);
    return {
      toastMessage:
        linkedLines.length > 0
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
      existingProduct?.category ??
      item.requestLineItem?.category ??
      item.request?.category ??
      'uncategorized',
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

export interface BulkCancelOptions {
  removeAllRestockFromStock: boolean;
  autoRemoveZeroStockFromRequests?: boolean;
}

export async function cancelPurchaseItemsBulk(
  items: PurchaseListItem[],
  options: BulkCancelOptions,
  onProgress?: (completed: number, total: number) => void,
): Promise<BulkReceiveResult> {
  let succeeded = 0;
  const failed: Array<{ name: string; reason: string }> = [];
  const total = items.length;

  for (let i = 0; i < total; i += 1) {
    const item = items[i];
    try {
      const isZeroStockFromRequest =
        item.sourceType === 'restock' &&
        Boolean(item.product) &&
        Boolean(item.linkedRequestLines && item.linkedRequestLines.length > 0) &&
        (item.product!.trackingType === 'quantity'
          ? item.product!.quantity === 0
          : getProductStatus(item.product!) === 'out');

      const removeProductFromStock =
        item.sourceType === 'restock' &&
        (options.removeAllRestockFromStock ||
          (Boolean(options.autoRemoveZeroStockFromRequests) &&
            isZeroStockFromRequest));

      await cancelPurchaseItemAndSync(item, { removeProductFromStock });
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

export type ExtraReceiveItemInput =
  | {
      kind: 'existing';
      productId: string;
      productName: string;
      trackingType: TrackingType;
      receivedQuantity: number;
      targetStatus: StockStatus;
    }
  | {
      kind: 'new';
      productName: string;
      category: ProductCategory;
      trackingType: TrackingType;
      receivedQuantity: number;
      minStock: number;
      unit: string;
      targetStatus: StockStatus;
    };

export interface ExtraReceiveResult {
  succeeded: number;
  updatedCount: number;
  createdCount: number;
  failed: Array<{ name: string; reason: string }>;
}

/**
 * Receives extra purchased items directly into inventory from the Receive page
 * (for items bought on the spot in addition to the planned restock/request list).
 * - Existing products: increments quantity or updates status (restoring hidden items if needed),
 *   and automatically settles any matching pending purchase/request item.
 * - New products: creates the product in inventory with audit log note (and settles any matching
 *   pending employee request of the same name).
 */
export async function receiveExtraItemsAndSync(
  items: ExtraReceiveItemInput[],
  sharedNote: string,
  allProducts: Product[],
  pendingPurchaseItems: PurchaseListItem[],
  onProgress?: (completed: number, total: number) => void,
): Promise<ExtraReceiveResult> {
  const note = sharedNote.trim() || 'รับสินค้าเพิ่มเติมเข้าคลัง';
  let succeeded = 0;
  let updatedCount = 0;
  let createdCount = 0;
  const failed: Array<{ name: string; reason: string }> = [];
  const total = items.length;

  // Track latest quantities if the same product appears more than once
  const runningQtyById = new Map<string, number>();
  for (const prod of allProducts) {
    runningQtyById.set(prod.id, prod.quantity);
  }
  const settledPendingIds = new Set<string>();

  for (let i = 0; i < total; i += 1) {
    const item = items[i];
    try {
      if (item.kind === 'existing') {
        const prod = allProducts.find((p) => p.id === item.productId);
        if (!prod) {
          throw new Error('ไม่พบสินค้าเดิมในระบบ');
        }

        const latestQty = runningQtyById.get(prod.id) ?? prod.quantity;
        const effectiveProd: Product = { ...prod, quantity: latestQty };

        const pendingMatch = pendingPurchaseItems.find(
          (pending) =>
            !settledPendingIds.has(pending.id) &&
            ((pending.sourceType === 'restock' &&
              pending.product?.id === prod.id) ||
              (pending.sourceType === 'request' &&
                pending.matchedProduct?.id === prod.id)),
        );

        if (pendingMatch) {
          const syncedPending: PurchaseListItem =
            pendingMatch.sourceType === 'restock'
              ? { ...pendingMatch, product: effectiveProd }
              : { ...pendingMatch, matchedProduct: effectiveProd };

          await receivePurchaseItemAndSync(
            syncedPending,
            {
              syncToInventory: true,
              productName: effectiveProd.name,
              trackingType: effectiveProd.trackingType,
              receivedQuantity: item.receivedQuantity,
              minStock: effectiveProd.minStock,
              unit: effectiveProd.unit,
              category: effectiveProd.category,
              targetStatus: item.targetStatus,
              note,
            },
            allProducts,
          );
          settledPendingIds.add(pendingMatch.id);
          if (effectiveProd.trackingType === 'quantity') {
            runningQtyById.set(
              prod.id,
              Number((latestQty + item.receivedQuantity).toFixed(2)),
            );
          }
        } else {
          if (effectiveProd.isHidden) {
            setProductsHidden(allProducts, [effectiveProd.id], false);
          }
          if (effectiveProd.trackingType === 'quantity') {
            const nextQty = Number(
              (latestQty + item.receivedQuantity).toFixed(2),
            );
            await updateProductQuantityApi(effectiveProd.id, nextQty, note);
            restoreSkippedRestockProduct(effectiveProd.id);
            runningQtyById.set(prod.id, nextQty);
          } else {
            await updateProductStatusApi(
              effectiveProd.id,
              item.targetStatus,
              note,
            );
            restoreSkippedRestockProduct(effectiveProd.id);
          }
        }

        updatedCount += 1;
        succeeded += 1;
      } else {
        const normalizedNewName = normalizeProductNameExact(item.productName);
        const pendingReqMatch = pendingPurchaseItems.find(
          (pending) =>
            !settledPendingIds.has(pending.id) &&
            pending.sourceType === 'request' &&
            !pending.matchedProduct &&
            normalizeProductNameExact(pending.productName) === normalizedNewName,
        );

        if (pendingReqMatch) {
          await receivePurchaseItemAndSync(
            pendingReqMatch,
            {
              syncToInventory: true,
              productName: item.productName.trim(),
              trackingType: item.trackingType,
              receivedQuantity: item.receivedQuantity,
              minStock: item.minStock,
              unit: item.unit.trim() || 'ชิ้น',
              category: item.category,
              targetStatus: item.targetStatus,
              note,
            },
            allProducts,
          );
          settledPendingIds.add(pendingReqMatch.id);
        } else {
          await createProductApi(
            {
              name: item.productName.trim(),
              category: item.category,
              trackingType: item.trackingType,
              quantity: item.receivedQuantity,
              minStock: item.minStock,
              unit: item.trackingType === 'quantity' ? item.unit.trim() || 'ชิ้น' : 'ชิ้น',
              manualStatus: item.targetStatus,
            },
            note,
          );
          if (item.trackingType === 'quantity' && item.unit.trim()) {
            incrementUnitUsage(loadUnits(), item.unit.trim());
          }
        }

        createdCount += 1;
        succeeded += 1;
      }
    } catch (err) {
      failed.push({
        name: item.productName,
        reason: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด',
      });
    }
    onProgress?.(i + 1, total);
  }

  return { succeeded, updatedCount, createdCount, failed };
}
