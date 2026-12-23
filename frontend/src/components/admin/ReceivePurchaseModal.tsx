import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CATEGORY_LABELS,
  getDisplayCategoryLabel,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type StockStatus,
  type TrackingType,
} from '../../types/product';
import type { ProductRequest, ProductRequestLineItem } from '../../types/request';
import {
  normalizeProductNameExact,
  type ProductNameCandidate,
} from '../../services/productNameMatchService';
import { loadUnits, type UnitOption } from '../../services/unitService';
import CustomSelect, { type CustomSelectOption } from '../CustomSelect';
import ProductNameCombobox from '../ProductNameCombobox';
import UnitCombobox from '../UnitCombobox';
import './ReceivePurchaseModal.css';

export interface LinkedRequestLineRef {
  request: ProductRequest;
  lineItem: ProductRequestLineItem;
}

export interface PurchaseListItem {
  id: string;
  sourceType: 'restock' | 'request';
  productName: string;
  sourceLabel: 'เติมสต๊อก' | 'คำขอพนักงาน';
  quantityText: string;
  suggestedQuantity: number;
  unit: string;
  subDetail: string;
  product?: Product;
  request?: ProductRequest;
  requestLineItem?: ProductRequestLineItem;
  matchedProduct?: Product;
  /** True when added via "+ เพิ่มสินค้า" directly on the Receive page (0-stock pending item) */
  isAddedFromReceive?: boolean;
  /** Approved employee requests linked to an existing out/low product */
  linkedRequests?: ProductRequest[];
  /** Line-item references for linked requests (supports multi-item requests) */
  linkedRequestLines?: LinkedRequestLineRef[];
}

export interface ReceivePurchasePayload {
  syncToInventory: boolean;
  productName: string;
  trackingType: TrackingType;
  receivedQuantity: number;
  minStock: number;
  unit: string;
  category: ProductCategory;
  targetStatus: StockStatus;
  note: string;
  hasEditedProductDetails?: boolean;
}

interface ReceivePurchaseModalProps {
  item: PurchaseListItem | null;
  existingProducts?: Product[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (payload: ReceivePurchasePayload) => Promise<void> | void;
}

const TRACKING_OPTIONS: CustomSelectOption<TrackingType>[] = [
  { value: 'quantity', label: 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)' },
  { value: 'status', label: 'เลือกสถานะ (มีพอ / ใกล้หมด / หมด)' },
];

const TARGET_STATUS_OPTIONS: CustomSelectOption<StockStatus>[] = [
  { value: 'in_stock', label: STATUS_LABELS.in_stock },
  { value: 'low', label: STATUS_LABELS.low },
];

const CATEGORY_OPTIONS: CustomSelectOption<ProductCategory>[] = [
  { value: 'uncategorized', label: 'ไม่ระบุหมวดหมู่' },
  ...PRODUCT_CATEGORY_OPTIONS.map((cat) => ({
    value: cat,
    label: CATEGORY_LABELS[cat],
  })),
];

function computePreviewStatus(nextQty: number, minStock: number): StockStatus {
  if (nextQty <= 0) return 'out';
  if (nextQty <= minStock) return 'low';
  return 'in_stock';
}

export default function ReceivePurchaseModal({
  item,
  existingProducts = [],
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: ReceivePurchaseModalProps) {
  const [syncToInventory, setSyncToInventory] = useState(true);
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [productName, setProductName] = useState('');
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [receivedQtyInput, setReceivedQtyInput] = useState('1');
  const [minStockInput, setMinStockInput] = useState('1');
  const [unit, setUnit] = useState('ชิ้น');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [category, setCategory] = useState<ProductCategory>('uncategorized');
  const [targetStatus, setTargetStatus] = useState<StockStatus>('in_stock');
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;

    const existingProduct =
      item.sourceType === 'restock' ? item.product : item.matchedProduct;

    setSyncToInventory(true);
    setIsEditingDetails(false);
    setProductName(existingProduct?.name ?? item.productName);
    setTrackingType(existingProduct?.trackingType ?? 'quantity');
    setReceivedQtyInput(String(Math.max(1, item.suggestedQuantity || 1)));
    setMinStockInput(
      String(
        existingProduct
          ? existingProduct.minStock
          : Math.max(1, Math.min(5, Math.floor((item.suggestedQuantity || 1) / 2) || 1)),
      ),
    );
    setUnit(existingProduct?.unit || item.unit || 'ชิ้น');
    setUnitOptions(loadUnits());
    setCategory(
      existingProduct?.category ??
        item.requestLineItem?.category ??
        item.request?.category ??
        'uncategorized',
    );
    setTargetStatus('in_stock');
    if (item.sourceType === 'request' && item.request) {
      setNote(`รับเข้าคลังจากคำขอพนักงาน (${item.request.requesterName})`);
    } else if (item.linkedRequests && item.linkedRequests.length > 0) {
      const names = Array.from(
        new Set(item.linkedRequests.map((r) => r.requesterName)),
      ).join(', ');
      setNote(`รับเข้าคลังจากรายการซื้อ (คำขอของ ${names})`);
    } else if (item.isAddedFromReceive) {
      setNote('รับสินค้าที่ซื้อเพิ่มเติมเข้าคลัง');
    } else {
      setNote('รับเข้าคลังจากรายการซื้อ');
    }
    setLocalError(null);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [item, isSubmitting, onClose]);

  const currentExistingProductId = item
    ? item.sourceType === 'restock'
      ? item.product?.id
      : item.matchedProduct?.id
    : undefined;

  const productNameCandidates = useMemo<ProductNameCandidate[]>(() => {
    return existingProducts
      .filter((prod) => prod.id !== currentExistingProductId)
      .map((prod) => ({
        id: prod.id,
        name: prod.name,
        subtitle:
          prod.trackingType === 'quantity'
            ? `${getDisplayCategoryLabel(prod)} · คงเหลือ ${prod.quantity} ${prod.unit}`
            : `${getDisplayCategoryLabel(prod)} · ${STATUS_LABELS[getProductStatus(prod)]}`,
        badge: prod.isHidden ? 'ไม่ใช้งาน' : undefined,
        source: 'stock',
        isHidden: prod.isHidden,
      }));
  }, [existingProducts, currentExistingProductId]);

  if (!item) return null;

  const isRestock = item.sourceType === 'restock';
  const existingProduct = isRestock ? item.product : item.matchedProduct;
  const isCreatingNewProduct = !isRestock && !existingProduct;
  const showEditableProductFields =
    isCreatingNewProduct || (Boolean(existingProduct) && isEditingDetails);
  const effectiveTrackingType: TrackingType = showEditableProductFields
    ? trackingType
    : existingProduct
      ? existingProduct.trackingType
      : trackingType;
  const effectiveUnit = showEditableProductFields
    ? unit.trim() || existingProduct?.unit || 'ชิ้น'
    : existingProduct?.unit || unit.trim() || 'ชิ้น';

  const parsedReceivedQty = Number(receivedQtyInput);
  const validReceivedQty =
    Number.isFinite(parsedReceivedQty) && parsedReceivedQty > 0
      ? parsedReceivedQty
      : 0;
  const parsedMinStock = Number(minStockInput);
  const validMinStock =
    Number.isFinite(parsedMinStock) && parsedMinStock >= 0 ? parsedMinStock : 0;

  const existingQty =
    existingProduct && existingProduct.trackingType === 'quantity'
      ? existingProduct.quantity
      : 0;
  const effectiveMinStock = showEditableProductFields
    ? validMinStock
    : existingProduct?.minStock ?? validMinStock;
  const previewNextQty = Number((existingQty + validReceivedQty).toFixed(2));
  const previewStatus =
    effectiveTrackingType === 'quantity'
      ? computePreviewStatus(previewNextQty, effectiveMinStock)
      : targetStatus;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (syncToInventory) {
      if (showEditableProductFields && !productName.trim()) {
        setLocalError('กรุณากรอกชื่อสินค้าที่ต้องการบันทึกเข้าคลัง');
        return;
      }
      if (showEditableProductFields && existingProducts.length > 0) {
        const normalized = normalizeProductNameExact(productName);
        const dup = existingProducts.find(
          (prod) =>
            prod.id !== existingProduct?.id &&
            normalizeProductNameExact(prod.name) === normalized,
        );
        if (dup) {
          setLocalError(`มีสินค้าชื่อ "${dup.name}" อยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น`);
          return;
        }
      }
      if (effectiveTrackingType === 'quantity' && validReceivedQty <= 0) {
        setLocalError('กรุณาระบุจำนวนที่รับเข้าคลังมากกว่า 0');
        return;
      }
      if (
        showEditableProductFields &&
        effectiveTrackingType === 'quantity' &&
        !unit.trim()
      ) {
        setLocalError('กรุณาระบุหน่วยบรรจุภัณฑ์');
        return;
      }
    }

    const hasEditedProductDetails = Boolean(
      existingProduct &&
        isEditingDetails &&
        (productName.trim() !== existingProduct.name ||
          category !== existingProduct.category ||
          trackingType !== existingProduct.trackingType ||
          (trackingType === 'quantity' &&
            (validMinStock !== existingProduct.minStock ||
              effectiveUnit !== existingProduct.unit))),
    );

    setLocalError(null);
    void onConfirm({
      syncToInventory,
      productName: productName.trim() || item.productName,
      trackingType: effectiveTrackingType,
      receivedQuantity: validReceivedQty,
      minStock: effectiveMinStock,
      unit: effectiveUnit,
      category,
      targetStatus,
      note: note.trim(),
      hasEditedProductDetails,
    });
  };

  const displayError = localError || errorMessage;

  return (
    <div
      className="receive-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receive-purchase-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="receive-modal">
        <header className="receive-modal__header">
          <div className="receive-modal__title-wrap">
            <h2 id="receive-purchase-title">รับสินค้าเข้าคลัง</h2>
            <span
              className={`receive-modal__source-badge receive-modal__source-badge--${item.sourceType}`}
            >
              {item.sourceLabel}
            </span>
          </div>
          <button
            type="button"
            className="receive-modal__close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </header>

        {/* Item Summary Header */}
        <div className="receive-modal__summary">
          <div className="receive-modal__summary-top">
            <strong>{item.productName}</strong>
            <span className="receive-modal__summary-qty">
              แนะนำ/ขอซื้อ {item.quantityText}
            </span>
          </div>
          <div className="receive-modal__summary-foot">
            <p className="receive-modal__summary-sub">{item.subDetail}</p>
            {existingProduct && syncToInventory && (
              <button
                type="button"
                className={`receive-modal__edit-toggle ${
                  isEditingDetails ? 'receive-modal__edit-toggle--active' : ''
                }`}
                onClick={() => {
                  setIsEditingDetails((prev) => !prev);
                  setLocalError(null);
                }}
                disabled={isSubmitting}
              >
                {isEditingDetails ? 'ซ่อนการแก้ไขข้อมูล' : '✎ แก้ไขข้อมูลสินค้า'}
              </button>
            )}
          </div>
        </div>

        <form className="receive-modal__form" onSubmit={handleSubmit} noValidate>
          {/* Toggle for Request items: sync to inventory or close request only */}
          {!isRestock && (
            <label className="receive-modal__toggle">
              <input
                type="checkbox"
                checked={syncToInventory}
                onChange={(e) => {
                  setSyncToInventory(e.target.checked);
                  setLocalError(null);
                }}
              />
              <span>
                {existingProduct
                  ? 'อัปเดตยอดเข้าสินค้าเดิมในคลังด้วย'
                  : 'สร้างเป็นสินค้าใหม่เข้าคลังด้วย'}
              </span>
            </label>
          )}

          {/* Contextual Info Banner */}
          {isRestock && item.linkedRequests && item.linkedRequests.length > 0 ? (
            <div className="receive-modal__banner receive-modal__banner--existing">
              ผูกกับคำขอพนักงาน <strong>{item.linkedRequests.length} รายการ</strong> ·
              เมื่อยืนยันรับเข้าคลัง ระบบจะอัปเดตยอดสินค้าและปิดคำขอเป็น{' '}
              <strong>จัดซื้อแล้ว</strong> อัตโนมัติ
            </div>
          ) : !isRestock && !syncToInventory ? (
            <div className="receive-modal__banner receive-modal__banner--muted">
              จะเปลี่ยนเฉพาะสถานะคำขอเป็น <strong>จัดซื้อแล้ว</strong> โดยไม่เพิ่มหรือแก้ไขรายการในหน้าสินค้า
            </div>
          ) : !isRestock && existingProduct ? (
            <div className="receive-modal__banner receive-modal__banner--existing">
              พบสินค้าเดิมในคลัง <strong>"{existingProduct.name}"</strong>
              {existingProduct.isHidden ? ' (รายการที่ไม่ใช้งาน — จะนำกลับมาใช้งานให้อัตโนมัติ)' : ''}{' '}
              · ระบบจะอัปเดตสต๊อกและปิดคำขอเป็น <strong>จัดซื้อแล้ว</strong>
            </div>
          ) : isCreatingNewProduct && syncToInventory ? (
            <div className="receive-modal__banner receive-modal__banner--new">
              ยังไม่พบในคลังเดิม · ระบบจะสร้างเป็นสินค้าใหม่เข้าคลังและปิดคำขอเป็น{' '}
              <strong>จัดซื้อแล้ว</strong>
            </div>
          ) : null}

          {/* Inventory Sync Fields */}
          {syncToInventory && (
            <>
              {/* Editable product details (for new items or when toggling Edit Details) */}
              {showEditableProductFields && (
                <>
                  <div className="receive-field">
                    <label htmlFor="rcv-product-name">ชื่อสินค้าในคลัง</label>
                    <ProductNameCombobox
                      id="rcv-product-name"
                      value={productName}
                      candidates={productNameCandidates}
                      placeholder="ระบุชื่อสินค้า"
                      variant="outlined"
                      createNewLabel="ยืนยันใช้ชื่อนี้"
                      confirmedSuffix=""
                      disabled={isSubmitting}
                      onChange={(nextVal) => {
                        setProductName(nextVal);
                        setLocalError(null);
                      }}
                    />
                  </div>

                  <div className="receive-field">
                    <label htmlFor="rcv-tracking-type">วิธีนับสินค้า</label>
                    <CustomSelect
                      id="rcv-tracking-type"
                      value={trackingType}
                      options={TRACKING_OPTIONS}
                      onChange={setTrackingType}
                      ariaLabel="วิธีนับสินค้า"
                      variant="outlined"
                      disabled={isSubmitting}
                    />
                  </div>
                </>
              )}

              {effectiveTrackingType === 'quantity' ? (
                <>
                  <div
                    className={
                      showEditableProductFields
                        ? 'receive-field-row'
                        : 'receive-field'
                    }
                  >
                    <div className="receive-field">
                      <label htmlFor="rcv-qty">
                        จำนวนที่รับเข้าจริง ({effectiveUnit})
                      </label>
                      <input
                        id="rcv-qty"
                        type="number"
                        min={1}
                        step="any"
                        inputMode="decimal"
                        value={receivedQtyInput}
                        onChange={(e) => {
                          setReceivedQtyInput(e.target.value);
                          setLocalError(null);
                        }}
                      />
                    </div>

                    {showEditableProductFields && (
                      <div className="receive-field">
                        <label htmlFor="rcv-min-stock">ขั้นต่ำที่ต้องมี</label>
                        <input
                          id="rcv-min-stock"
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          value={minStockInput}
                          onChange={(e) => setMinStockInput(e.target.value)}
                        />
                      </div>
                    )}
                  </div>

                  {showEditableProductFields && (
                    <div className="receive-field">
                      <label htmlFor="rcv-unit">หน่วยบรรจุภัณฑ์</label>
                      <UnitCombobox
                        id="rcv-unit"
                        value={unit}
                        units={unitOptions}
                        onChange={setUnit}
                        onUnitsChange={setUnitOptions}
                      />
                    </div>
                  )}

                  {/* Live Stock Preview */}
                  <div className="receive-preview">
                    <div className="receive-preview__flow">
                      <span className="receive-preview__label">ยอดหลังรับเข้า</span>
                      <strong className="receive-preview__numbers">
                        {existingQty} → {previewNextQty} {effectiveUnit}
                      </strong>
                      {validReceivedQty > 0 && (
                        <span className="receive-preview__delta">
                          +{validReceivedQty}
                        </span>
                      )}
                    </div>
                    <span
                      className={`receive-preview__status receive-preview__status--${previewStatus}`}
                    >
                      {STATUS_LABELS[previewStatus]}
                    </span>
                  </div>
                </>
              ) : (
                <div className="receive-field">
                  <label htmlFor="rcv-target-status">
                    {isCreatingNewProduct
                      ? 'สถานะเริ่มต้นในคลัง'
                      : `สถานะหลังรับเข้าคลัง (ปัจจุบัน: ${
                          existingProduct
                            ? STATUS_LABELS[getProductStatus(existingProduct)]
                            : '-'
                        })`}
                  </label>
                  <CustomSelect
                    id="rcv-target-status"
                    value={targetStatus}
                    options={TARGET_STATUS_OPTIONS}
                    onChange={setTargetStatus}
                    ariaLabel="สถานะหลังรับเข้าคลัง"
                    variant="outlined"
                  />
                </div>
              )}

              {showEditableProductFields && (
                <div className="receive-field">
                  <label htmlFor="rcv-category">หมวดหมู่สินค้า</label>
                  <CustomSelect
                    id="rcv-category"
                    value={category}
                    options={CATEGORY_OPTIONS}
                    onChange={setCategory}
                    ariaLabel="หมวดหมู่สินค้า"
                    variant="outlined"
                    disabled={isSubmitting}
                  />
                </div>
              )}
            </>
          )}

          {/* Note recorded into stock log / request comment */}
          <div className="receive-field">
            <label htmlFor="rcv-note">หมายเหตุ (บันทึกในประวัติ)</label>
            <input
              id="rcv-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น รับเข้าคลังจากรายการซื้อ"
              maxLength={250}
            />
          </div>

          {displayError && (
            <p className="receive-modal__error" role="alert">
              {displayError}
            </p>
          )}

          <div className="receive-modal__actions">
            <button
              type="button"
              className="receive-modal__btn receive-modal__btn--cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="receive-modal__btn receive-modal__btn--confirm"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'กำลังบันทึก...'
                : syncToInventory
                  ? 'ยืนยันรับเข้าคลัง'
                  : 'ปิดเป็นจัดซื้อแล้ว'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
