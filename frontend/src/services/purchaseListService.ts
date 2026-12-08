import type {
  PurchaseListItem,
  ReceivePurchasePayload,
} from '../components/admin/ReceivePurchaseModal';
import { getProductStatus, STATUS_LABELS, type Product } from '../types/product';
import type { ProductRequest } from '../types/request';
import {
  createProductApi,
  filterVisibleProducts,
  setProductsHidden,
  updateProductQuantityApi,
  updateProductStatusApi,
} from './productService';
import { markProductRequestPurchasedApi } from './requestService';
import { incrementUnitUsage, loadUnits } from './unitService';

/**
 * Builds the unified, deduplicated list of items to purchase / receive into stock:
 * 1. Visible products with status 'out' or 'low' (merged with any approved unpurchased requests of the same name)
 * 2. Remaining approved unpurchased employee requests not already covered in (1)
 */
export function buildPurchaseList(
  products: Product[],
  requests: ProductRequest[],
): PurchaseListItem[] {
  const list: PurchaseListItem[] = [];
  const approvedByName = new Map<string, ProductRequest[]>();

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
          stockSummary = `บวกคลังเดิม +${payload.receivedQuantity} ${matched.unit} (คงเหลือ ${nextQty})`;
        } else {
          await updateProductStatusApi(matched.id, payload.targetStatus, logNote);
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
