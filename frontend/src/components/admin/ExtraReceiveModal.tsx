import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  normalizeProductNameExact,
  type ProductNameCandidate,
} from '../../services/productNameMatchService';
import type { ExtraReceiveItemInput } from '../../services/purchaseListService';
import { loadUnits, type UnitOption } from '../../services/unitService';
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
import CustomSelect, { type CustomSelectOption } from '../CustomSelect';
import ProductNameCombobox from '../ProductNameCombobox';
import UnitCombobox from '../UnitCombobox';
import type { PurchaseListItem } from './ReceivePurchaseModal';
import './ReceivePurchaseModal.css';
import './ExtraReceiveModal.css';

const MAX_EXTRA_ITEMS = 50;

type ItemMode = 'existing' | 'new';

type DraftExtraItem = ExtraReceiveItemInput & {
  localId: string;
  /** Snapshot unit for display in the queued list */
  displayUnit: string;
  /** Snapshot category label for display */
  displayCategory: string;
  /** Snapshot existing qty before this receive (for existing quantity items) */
  baseQuantity?: number;
};

interface FieldErrors {
  productId?: string;
  productName?: string;
  quantity?: string;
  minStock?: string;
  unit?: string;
  category?: string;
}

interface ExtraReceiveModalProps {
  isOpen: boolean;
  products: Product[];
  pendingPurchaseItems: PurchaseListItem[];
  isSubmitting: boolean;
  progress: { done: number; total: number } | null;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (items: ExtraReceiveItemInput[], sharedNote: string) => Promise<void> | void;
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
  { value: 'uncategorized', label: 'เลือกประเภทสินค้า', isPlaceholder: true },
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

function EditPencilIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function stripDraftMeta(item: DraftExtraItem): ExtraReceiveItemInput {
  if (item.kind === 'existing') {
    return {
      kind: 'existing',
      productId: item.productId,
      productName: item.productName,
      trackingType: item.trackingType,
      receivedQuantity: item.receivedQuantity,
      targetStatus: item.targetStatus,
    };
  }
  return {
    kind: 'new',
    productName: item.productName,
    category: item.category,
    trackingType: item.trackingType,
    receivedQuantity: item.receivedQuantity,
    minStock: item.minStock,
    unit: item.unit,
    targetStatus: item.targetStatus,
  };
}

export default function ExtraReceiveModal({
  isOpen,
  products,
  pendingPurchaseItems,
  isSubmitting,
  progress,
  errorMessage,
  onClose,
  onConfirm,
}: ExtraReceiveModalProps) {
  const [itemMode, setItemMode] = useState<ItemMode>('existing');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [newProductName, setNewProductName] = useState('');
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [receivedQtyInput, setReceivedQtyInput] = useState('1');
  const [minStockInput, setMinStockInput] = useState('1');
  const [unit, setUnit] = useState('');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [category, setCategory] = useState<ProductCategory>('uncategorized');
  const [targetStatus, setTargetStatus] = useState<StockStatus>('in_stock');
  const [sharedNote, setSharedNote] = useState('รับสินค้าเพิ่มเติมเข้าคลัง');

  const [draftItems, setDraftItems] = useState<DraftExtraItem[]>([]);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const draftListRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setItemMode(products.length > 0 ? 'existing' : 'new');
    setSelectedProductId('');
    setNewProductName('');
    setTrackingType('quantity');
    setReceivedQtyInput('1');
    setMinStockInput('1');
    setUnit('');
    setUnitOptions(loadUnits());
    setCategory('uncategorized');
    setTargetStatus('in_stock');
    setSharedNote('รับสินค้าเพิ่มเติมเข้าคลัง');
    setDraftItems([]);
    setEditingDraftId(null);
    setFieldErrors({});
    setLocalError(null);
  }, [isOpen, products.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  const sortedProducts = useMemo(
    () =>
      [...products].sort((a, b) => {
        if (Boolean(a.isHidden) !== Boolean(b.isHidden)) {
          return a.isHidden ? 1 : -1;
        }
        return a.name.localeCompare(b.name, 'th');
      }),
    [products],
  );

  const existingProductOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      { value: '', label: 'ค้นหาและเลือกสินค้าในคลัง', isPlaceholder: true },
      ...sortedProducts.map((prod) => {
        const st = getProductStatus(prod);
        const stockText =
          prod.trackingType === 'quantity'
            ? `เหลือ ${prod.quantity} ${prod.unit} · ${STATUS_LABELS[st]}`
            : STATUS_LABELS[st];
        const hiddenSuffix = prod.isHidden ? ' · ไม่ใช้งาน' : '';
        return {
          value: prod.id,
          label: `${prod.name} (${stockText}${hiddenSuffix})`,
          searchText: `${prod.name} ${getDisplayCategoryLabel(prod)} ${prod.unit} ${STATUS_LABELS[st]}`,
        };
      }),
    ],
    [sortedProducts],
  );

  const productNameCandidates = useMemo<ProductNameCandidate[]>(() => {
    const items: ProductNameCandidate[] = [];

    for (const draft of draftItems) {
      if (draft.localId === editingDraftId) continue;
      if (draft.kind === 'new') {
        items.push({
          id: draft.localId,
          name: draft.productName,
          subtitle:
            draft.trackingType === 'quantity'
              ? `${draft.displayCategory} · +${draft.receivedQuantity} ${draft.displayUnit}`
              : `${draft.displayCategory} · ${STATUS_LABELS[draft.targetStatus]}`,
          badge: 'เตรียมรับเข้า',
          source: 'draft',
        });
      }
    }

    for (const prod of sortedProducts) {
      const categoryText = getDisplayCategoryLabel(prod);
      const stockText =
        prod.trackingType === 'quantity'
          ? `คงเหลือ ${prod.quantity} ${prod.unit}`
          : STATUS_LABELS[getProductStatus(prod)];
      items.push({
        id: prod.id,
        name: prod.name,
        subtitle: `${categoryText} · ${stockText}`,
        badge: prod.isHidden ? 'ไม่ใช้งาน' : undefined,
        source: 'stock',
        isHidden: prod.isHidden,
      });
    }

    return items;
  }, [draftItems, editingDraftId, sortedProducts]);

  const selectedExistingProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );

  const pendingMatchForSelected = useMemo(() => {
    if (!selectedExistingProduct) return null;
    return (
      pendingPurchaseItems.find(
        (pending) =>
          (pending.sourceType === 'restock' &&
            pending.product?.id === selectedExistingProduct.id) ||
          (pending.sourceType === 'request' &&
            pending.matchedProduct?.id === selectedExistingProduct.id),
      ) ?? null
    );
  }, [pendingPurchaseItems, selectedExistingProduct]);

  const queuedQtyForSelected = useMemo(() => {
    if (!selectedExistingProduct) return 0;
    return draftItems.reduce((sum, draft) => {
      if (
        draft.localId !== editingDraftId &&
        draft.kind === 'existing' &&
        draft.productId === selectedExistingProduct.id &&
        draft.trackingType === 'quantity'
      ) {
        return sum + draft.receivedQuantity;
      }
      return sum;
    }, 0);
  }, [draftItems, editingDraftId, selectedExistingProduct]);

  if (!isOpen) return null;

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
  };

  const resetCurrentItemForm = (nextMode: ItemMode = itemMode) => {
    setItemMode(nextMode);
    setSelectedProductId('');
    setNewProductName('');
    setTrackingType('quantity');
    setReceivedQtyInput('1');
    setMinStockInput('1');
    setUnit('');
    setCategory('uncategorized');
    setTargetStatus('in_stock');
    setFieldErrors({});
    setLocalError(null);
  };

  const editingDraftIndex = editingDraftId
    ? draftItems.findIndex((d) => d.localId === editingDraftId)
    : -1;
  const editingDraftItem =
    editingDraftIndex >= 0 ? draftItems[editingDraftIndex] : null;

  const hasPendingFormItem =
    !editingDraftId &&
    (itemMode === 'existing'
      ? Boolean(selectedProductId)
      : Boolean(newProductName.trim()));

  const validateCurrentItem = (): DraftExtraItem | null => {
    const errors: FieldErrors = {};

    if (itemMode === 'existing') {
      if (!selectedExistingProduct) {
        errors.productId = 'กรุณาเลือกสินค้าเดิมในคลัง';
        setFieldErrors(errors);
        setLocalError(null);
        return null;
      }

      if (selectedExistingProduct.trackingType === 'quantity') {
        const parsedQty = Number.parseFloat(receivedQtyInput);
        if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
          errors.quantity = 'กรุณาระบุจำนวนที่รับเข้ามากกว่า 0';
          setFieldErrors(errors);
          setLocalError(null);
          return null;
        }
        setFieldErrors({});
        setLocalError(null);
        return {
          localId:
            editingDraftId ??
            `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'existing',
          productId: selectedExistingProduct.id,
          productName: selectedExistingProduct.name,
          trackingType: 'quantity',
          receivedQuantity: Number(parsedQty.toFixed(2)),
          targetStatus: 'in_stock',
          displayUnit: selectedExistingProduct.unit || 'ชิ้น',
          displayCategory: getDisplayCategoryLabel(selectedExistingProduct),
          baseQuantity: selectedExistingProduct.quantity,
        };
      }

      setFieldErrors({});
      setLocalError(null);
      return {
        localId:
          editingDraftId ??
          `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'existing',
        productId: selectedExistingProduct.id,
        productName: selectedExistingProduct.name,
        trackingType: 'status',
        receivedQuantity: 1,
        targetStatus,
        displayUnit: selectedExistingProduct.unit || 'ชิ้น',
        displayCategory: getDisplayCategoryLabel(selectedExistingProduct),
      };
    }

    // New product mode
    const trimmedName = newProductName.trim();
    if (!trimmedName) {
      errors.productName = 'กรุณากรอกชื่อสินค้า';
    } else {
      const normalized = normalizeProductNameExact(trimmedName);
      const dupInStock = products.find(
        (prod) => normalizeProductNameExact(prod.name) === normalized,
      );
      if (dupInStock) {
        errors.productName = dupInStock.isHidden
          ? `มีสินค้า "${dupInStock.name}" อยู่ในระบบแล้ว (ไม่ใช้งาน) กรุณาเลือกจากแท็บ "สินค้าเดิมในคลัง"`
          : `มีสินค้า "${dupInStock.name}" อยู่ในคลังแล้ว กรุณากดใช้สินค้าเดิมแทน`;
      } else {
        const dupInDraft = draftItems.find(
          (draft) =>
            draft.localId !== editingDraftId &&
            normalizeProductNameExact(draft.productName) === normalized,
        );
        if (dupInDraft) {
          errors.productName = `มีสินค้า "${dupInDraft.productName}" อยู่ในรายการที่เตรียมรับเข้าแล้ว`;
        }
      }
    }

    let parsedQty = 1;
    let parsedMin = 0;
    const trimmedUnit = unit.trim();

    if (trackingType === 'quantity') {
      parsedQty = Number.parseFloat(receivedQtyInput);
      if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
        errors.quantity = 'กรุณาระบุจำนวนที่รับเข้ามากกว่า 0';
      }
      parsedMin = Number.parseFloat(minStockInput);
      if (!Number.isFinite(parsedMin) || parsedMin < 0) {
        errors.minStock = 'กรุณาระบุขั้นต่ำตั้งแต่ 0 ขึ้นไป';
      }
      if (!trimmedUnit) {
        errors.unit = 'กรุณาเลือกหรือเพิ่มหน่วยนับ';
      }
    }

    if (category === 'uncategorized') {
      errors.category = 'กรุณาเลือกประเภทสินค้า';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setLocalError(null);
      return null;
    }

    setLocalError(null);
    return {
      localId:
        editingDraftId ??
        `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'new',
      productName: trimmedName,
      category,
      trackingType,
      receivedQuantity: trackingType === 'quantity' ? Number(parsedQty.toFixed(2)) : 0,
      minStock: trackingType === 'quantity' ? Number(parsedMin.toFixed(2)) : 0,
      unit: trackingType === 'quantity' ? trimmedUnit : 'ชิ้น',
      targetStatus,
      displayUnit: trackingType === 'quantity' ? trimmedUnit : 'ชิ้น',
      displayCategory: CATEGORY_LABELS[category],
    };
  };

  const mergeOrAppendDraft = (
    list: DraftExtraItem[],
    nextItem: DraftExtraItem,
  ): DraftExtraItem[] => {
    if (editingDraftId) {
      return list.map((item) =>
        item.localId === editingDraftId ? nextItem : item,
      );
    }

    if (nextItem.kind === 'existing') {
      const existingIdx = list.findIndex(
        (item) =>
          item.kind === 'existing' && item.productId === nextItem.productId,
      );
      if (existingIdx >= 0) {
        return list.map((item, idx) => {
          if (idx !== existingIdx || item.kind !== 'existing') return item;
          if (item.trackingType === 'quantity') {
            return {
              ...item,
              receivedQuantity: Number(
                (item.receivedQuantity + nextItem.receivedQuantity).toFixed(2),
              ),
            };
          }
          return { ...item, targetStatus: nextItem.targetStatus };
        });
      }
    }

    return [...list, nextItem];
  };

  const handleAddOrUpdateDraft = () => {
    if (isSubmitting) return;
    if (!editingDraftId && draftItems.length >= MAX_EXTRA_ITEMS) {
      setLocalError(`เพิ่มได้สูงสุดครั้งละ ${MAX_EXTRA_ITEMS} รายการ`);
      return;
    }

    const valid = validateCurrentItem();
    if (!valid) return;

    setDraftItems((prev) => mergeOrAppendDraft(prev, valid));
    setEditingDraftId(null);
    resetCurrentItemForm(itemMode);

    window.requestAnimationFrame(() => {
      if (draftListRef.current) {
        draftListRef.current.scrollTop = draftListRef.current.scrollHeight;
      }
    });
  };

  const handleEditDraft = (item: DraftExtraItem) => {
    if (isSubmitting) return;
    setEditingDraftId(item.localId);
    setFieldErrors({});
    setLocalError(null);

    if (item.kind === 'existing') {
      setItemMode('existing');
      setSelectedProductId(item.productId);
      setReceivedQtyInput(String(item.receivedQuantity));
      setTargetStatus(item.targetStatus);
    } else {
      setItemMode('new');
      setNewProductName(item.productName);
      setTrackingType(item.trackingType);
      setReceivedQtyInput(String(item.receivedQuantity || 1));
      setMinStockInput(String(item.minStock));
      setUnit(item.unit);
      setCategory(item.category);
      setTargetStatus(item.targetStatus);
    }
  };

  const handleCancelEditDraft = () => {
    setEditingDraftId(null);
    resetCurrentItemForm(itemMode);
  };

  const handleRemoveDraft = (localId: string) => {
    if (isSubmitting) return;
    setDraftItems((prev) => prev.filter((item) => item.localId !== localId));
    if (editingDraftId === localId) {
      setEditingDraftId(null);
      resetCurrentItemForm(itemMode);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    let finalDrafts: DraftExtraItem[];

    if (editingDraftId) {
      const valid = validateCurrentItem();
      if (!valid) return;
      finalDrafts = mergeOrAppendDraft(draftItems, valid);
    } else if (draftItems.length === 0) {
      const valid = validateCurrentItem();
      if (!valid) return;
      finalDrafts = [valid];
    } else if (hasPendingFormItem) {
      if (draftItems.length >= MAX_EXTRA_ITEMS) {
        setLocalError(`รับเข้าได้สูงสุดครั้งละ ${MAX_EXTRA_ITEMS} รายการ`);
        return;
      }
      const valid = validateCurrentItem();
      if (!valid) return;
      finalDrafts = mergeOrAppendDraft(draftItems, valid);
    } else {
      finalDrafts = draftItems;
    }

    if (finalDrafts.length === 0) {
      setLocalError('กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ');
      return;
    }

    await onConfirm(
      finalDrafts.map(stripDraftMeta),
      sharedNote.trim() || 'รับสินค้าเพิ่มเติมเข้าคลัง',
    );
  };

  // Live preview for selected existing quantity product
  const parsedExistingQty = Number.parseFloat(receivedQtyInput);
  const validExistingDelta =
    Number.isFinite(parsedExistingQty) && parsedExistingQty > 0
      ? parsedExistingQty
      : 0;
  const existingBaseQty = selectedExistingProduct
    ? Number((selectedExistingProduct.quantity + queuedQtyForSelected).toFixed(2))
    : 0;
  const previewNextQty = Number((existingBaseQty + validExistingDelta).toFixed(2));
  const previewStatus = selectedExistingProduct
    ? computePreviewStatus(previewNextQty, selectedExistingProduct.minStock)
    : 'in_stock';

  const totalToReceive =
    draftItems.length + (hasPendingFormItem ? 1 : 0);

  const submitLabel = (() => {
    if (isSubmitting) {
      if (progress && progress.total > 1) {
        return `กำลังรับเข้า (${progress.done}/${progress.total})...`;
      }
      return 'กำลังบันทึก...';
    }
    if (totalToReceive > 1) {
      return `✓ ยืนยันรับเข้าคลังทั้งหมด (${totalToReceive} รายการ)`;
    }
    return '✓ ยืนยันรับเข้าคลัง';
  })();

  return (
    <div
      className="receive-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="extra-receive-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="receive-modal receive-modal--bulk extra-receive-modal">
        <div className="receive-modal__header">
          <div className="receive-modal__title-wrap">
            <h2 id="extra-receive-title">รับสินค้าเพิ่มเติมเข้าคลัง</h2>
            {draftItems.length > 0 && (
              <span className="receive-modal__count-badge">
                เตรียมรับเข้า {draftItems.length} รายการ
              </span>
            )}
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
        </div>

        <p className="extra-receive-modal__desc">
          สำหรับของที่ซื้อมาเพิ่มนอกรายการที่เสนอไว้ เลือกรับเข้าสินค้าเดิมหรือเพิ่มสินค้าใหม่พร้อมกันได้หลายรายการ
        </p>

        <form className="receive-modal__form" onSubmit={handleSubmit} noValidate>
          {editingDraftItem && (
            <div className="extra-receive-editing-banner" role="status">
              <span>
                กำลังแก้ไขรายการที่ {editingDraftIndex + 1}: &ldquo;
                {editingDraftItem.productName}&rdquo;
              </span>
              <button
                type="button"
                className="extra-receive-editing-banner__cancel"
                onClick={handleCancelEditDraft}
                disabled={isSubmitting}
              >
                ยกเลิกแก้ไข
              </button>
            </div>
          )}

          {/* Mode Switcher: Existing Stock vs New Product */}
          <div
            className="extra-receive-mode-switch"
            role="tablist"
            aria-label="เลือกประเภทสินค้าที่ซื้อมาเพิ่ม"
          >
            <button
              type="button"
              role="tab"
              aria-selected={itemMode === 'existing'}
              className={`extra-receive-mode-btn ${
                itemMode === 'existing' ? 'extra-receive-mode-btn--active' : ''
              }`}
              disabled={isSubmitting}
              onClick={() => {
                setItemMode('existing');
                setFieldErrors({});
                setLocalError(null);
              }}
            >
              สินค้าเดิมในคลัง
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={itemMode === 'new'}
              className={`extra-receive-mode-btn ${
                itemMode === 'new' ? 'extra-receive-mode-btn--active' : ''
              }`}
              disabled={isSubmitting}
              onClick={() => {
                setItemMode('new');
                setFieldErrors({});
                setLocalError(null);
              }}
            >
              + สินค้าใหม่
            </button>
          </div>

          {itemMode === 'existing' ? (
            <>
              <div className="receive-field">
                <label htmlFor="extra-existing-product">
                  เลือกสินค้าเดิมในคลัง <span className="extra-receive-required">*</span>
                </label>
                <CustomSelect
                  id="extra-existing-product"
                  value={selectedProductId}
                  options={existingProductOptions}
                  onChange={(nextId) => {
                    setSelectedProductId(nextId);
                    clearFieldError('productId');
                    setLocalError(null);
                    const picked = products.find((p) => p.id === nextId);
                    if (picked && picked.trackingType === 'status') {
                      setTargetStatus('in_stock');
                    }
                  }}
                  ariaLabel="เลือกสินค้าเดิมในคลัง"
                  variant="outlined"
                  hasError={Boolean(fieldErrors.productId)}
                  disabled={isSubmitting}
                  searchable
                  searchPlaceholder="พิมพ์ค้นหาชื่อสินค้า..."
                  emptySearchText="ไม่พบสินค้าที่ค้นหา"
                />
                {fieldErrors.productId && (
                  <span className="extra-receive-field-error" role="alert">
                    {fieldErrors.productId}
                  </span>
                )}
              </div>

              {selectedExistingProduct && (
                <>
                  {selectedExistingProduct.isHidden && (
                    <div className="receive-modal__banner receive-modal__banner--muted">
                      สินค้านี้อยู่ในรายการไม่ใช้งาน ระบบจะนำกลับมาใช้งานอัตโนมัติเมื่อยืนยันรับเข้าคลัง
                    </div>
                  )}

                  {pendingMatchForSelected && (
                    <div className="receive-modal__banner receive-modal__banner--existing">
                      สินค้านี้อยู่ในรายการรอรับเข้าคลังอยู่แล้ว เมื่อบันทึก ระบบจะอัปเดตสต๊อกและปิดรายการรอรับเข้าให้โดยอัตโนมัติ
                    </div>
                  )}

                  {selectedExistingProduct.trackingType === 'quantity' ? (
                    <>
                      <div className="receive-field">
                        <label htmlFor="extra-existing-qty">
                          จำนวนที่รับเข้าเพิ่ม ({selectedExistingProduct.unit}){' '}
                          <span className="extra-receive-required">*</span>
                        </label>
                        <input
                          id="extra-existing-qty"
                          type="number"
                          min={1}
                          step="any"
                          inputMode="decimal"
                          value={receivedQtyInput}
                          onChange={(e) => {
                            setReceivedQtyInput(e.target.value);
                            clearFieldError('quantity');
                            setLocalError(null);
                          }}
                          className={
                            fieldErrors.quantity ? 'extra-receive-input--error' : ''
                          }
                          disabled={isSubmitting}
                        />
                        {fieldErrors.quantity && (
                          <span className="extra-receive-field-error" role="alert">
                            {fieldErrors.quantity}
                          </span>
                        )}
                      </div>

                      <div className="receive-preview">
                        <div className="receive-preview__flow">
                          <span className="receive-preview__label">ยอดหลังรับเข้า</span>
                          <strong className="receive-preview__numbers">
                            {existingBaseQty} → {previewNextQty}{' '}
                            {selectedExistingProduct.unit}
                          </strong>
                          {validExistingDelta > 0 && (
                            <span className="receive-preview__delta">
                              +{validExistingDelta}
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
                      <label htmlFor="extra-existing-status">
                        สถานะหลังรับเข้าคลัง (ปัจจุบัน:{' '}
                        {STATUS_LABELS[getProductStatus(selectedExistingProduct)]})
                      </label>
                      <CustomSelect
                        id="extra-existing-status"
                        value={targetStatus}
                        options={TARGET_STATUS_OPTIONS}
                        onChange={setTargetStatus}
                        ariaLabel="สถานะหลังรับเข้าคลัง"
                        variant="outlined"
                        disabled={isSubmitting}
                      />
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <div className="receive-field">
                <label htmlFor="extra-new-name">
                  ชื่อสินค้า <span className="extra-receive-required">*</span>
                </label>
                <ProductNameCombobox
                  id="extra-new-name"
                  value={newProductName}
                  candidates={productNameCandidates}
                  placeholder="ค้นหาหรือพิมพ์ชื่อสินค้า เช่น น้ำดื่ม 600 มล."
                  hasError={Boolean(fieldErrors.productName)}
                  disabled={isSubmitting}
                  variant="outlined"
                  existingActionVerb="use"
                  createNewLabel="สร้างสินค้าใหม่"
                  confirmedSuffix="เป็นสินค้าใหม่"
                  selectListItemDirectly
                  canPickExisting={(candidate) => candidate.source === 'stock'}
                  onPickExisting={(candidate) => {
                    if (candidate.source !== 'stock') return;
                    setItemMode('existing');
                    setSelectedProductId(candidate.id);
                    setNewProductName('');
                    setFieldErrors({});
                    setLocalError(null);
                  }}
                  onChange={(nextVal) => {
                    setNewProductName(nextVal);
                    clearFieldError('productName');
                    setLocalError(null);
                  }}
                />
                {fieldErrors.productName && (
                  <span className="extra-receive-field-error" role="alert">
                    {fieldErrors.productName}
                  </span>
                )}
              </div>

              <div className="receive-field">
                <label htmlFor="extra-tracking-type">วิธีนับสินค้า</label>
                <CustomSelect
                  id="extra-tracking-type"
                  value={trackingType}
                  options={TRACKING_OPTIONS}
                  onChange={(next) => {
                    setTrackingType(next);
                    if (next === 'status') {
                      setFieldErrors((prev) => ({
                        ...prev,
                        quantity: undefined,
                        minStock: undefined,
                        unit: undefined,
                      }));
                    }
                  }}
                  ariaLabel="วิธีนับสินค้า"
                  variant="outlined"
                  disabled={isSubmitting}
                />
              </div>

              {trackingType === 'quantity' ? (
                <>
                  <div className="receive-field-row">
                    <div className="receive-field">
                      <label htmlFor="extra-new-qty">
                        จำนวนที่รับเข้า <span className="extra-receive-required">*</span>
                      </label>
                      <input
                        id="extra-new-qty"
                        type="number"
                        min={1}
                        step="any"
                        inputMode="decimal"
                        placeholder="เช่น 10"
                        value={receivedQtyInput}
                        onChange={(e) => {
                          setReceivedQtyInput(e.target.value);
                          clearFieldError('quantity');
                          setLocalError(null);
                        }}
                        className={
                          fieldErrors.quantity ? 'extra-receive-input--error' : ''
                        }
                        disabled={isSubmitting}
                      />
                      {fieldErrors.quantity && (
                        <span className="extra-receive-field-error" role="alert">
                          {fieldErrors.quantity}
                        </span>
                      )}
                    </div>

                    <div className="receive-field">
                      <label htmlFor="extra-new-min">
                        ขั้นต่ำที่ต้องมี <span className="extra-receive-required">*</span>
                      </label>
                      <input
                        id="extra-new-min"
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        placeholder="เช่น 5"
                        value={minStockInput}
                        onChange={(e) => {
                          setMinStockInput(e.target.value);
                          clearFieldError('minStock');
                          setLocalError(null);
                        }}
                        className={
                          fieldErrors.minStock ? 'extra-receive-input--error' : ''
                        }
                        disabled={isSubmitting}
                      />
                      {fieldErrors.minStock && (
                        <span className="extra-receive-field-error" role="alert">
                          {fieldErrors.minStock}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="receive-field">
                    <label htmlFor="extra-new-unit">
                      หน่วยนับ <span className="extra-receive-required">*</span>
                    </label>
                    <UnitCombobox
                      id="extra-new-unit"
                      value={unit}
                      units={unitOptions}
                      hasError={Boolean(fieldErrors.unit)}
                      onChange={(nextUnit) => {
                        setUnit(nextUnit);
                        clearFieldError('unit');
                        setLocalError(null);
                      }}
                      onUnitsChange={setUnitOptions}
                    />
                    {fieldErrors.unit && (
                      <span className="extra-receive-field-error" role="alert">
                        {fieldErrors.unit}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="receive-field">
                  <label htmlFor="extra-new-status">สถานะเริ่มต้นในคลัง</label>
                  <CustomSelect
                    id="extra-new-status"
                    value={targetStatus}
                    options={TARGET_STATUS_OPTIONS}
                    onChange={setTargetStatus}
                    ariaLabel="สถานะเริ่มต้นในคลัง"
                    variant="outlined"
                    disabled={isSubmitting}
                  />
                </div>
              )}

              <div className="receive-field">
                <label htmlFor="extra-new-category">
                  ประเภทสินค้า <span className="extra-receive-required">*</span>
                </label>
                <CustomSelect
                  id="extra-new-category"
                  value={category}
                  options={CATEGORY_OPTIONS}
                  onChange={(nextCat) => {
                    setCategory(nextCat);
                    clearFieldError('category');
                    setLocalError(null);
                  }}
                  ariaLabel="ประเภทสินค้า"
                  variant="outlined"
                  hasError={Boolean(fieldErrors.category)}
                  disabled={isSubmitting}
                  preferredPlacement="top"
                />
                {fieldErrors.category && (
                  <span className="extra-receive-field-error" role="alert">
                    {fieldErrors.category}
                  </span>
                )}
              </div>
            </>
          )}

          {/* Add to Multi-Item Queue Button */}
          <div className="extra-receive-queue-controls">
            {editingDraftId ? (
              <div className="extra-receive-edit-actions">
                <button
                  type="button"
                  className="extra-receive-subbtn extra-receive-subbtn--muted"
                  onClick={handleCancelEditDraft}
                  disabled={isSubmitting}
                >
                  ยกเลิกแก้ไข
                </button>
                <button
                  type="button"
                  className="extra-receive-subbtn extra-receive-subbtn--primary"
                  onClick={handleAddOrUpdateDraft}
                  disabled={isSubmitting}
                >
                  อัปเดตรายการนี้
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="extra-receive-add-draft-btn"
                onClick={handleAddOrUpdateDraft}
                disabled={isSubmitting}
              >
                + เพิ่มลงรายการรับเข้า (เพิ่มได้หลายรายการ)
              </button>
            )}
          </div>

          {/* Queued Items List */}
          {draftItems.length > 0 && (
            <div
              className="extra-receive-draft-box"
              aria-label="รายการสินค้าที่เตรียมรับเข้าคลัง"
            >
              <div className="extra-receive-draft-box__head">
                <span>รายการที่เตรียมรับเข้า ({draftItems.length} รายการ)</span>
                <button
                  type="button"
                  className="extra-receive-draft-box__clear"
                  onClick={() => {
                    setDraftItems([]);
                    setEditingDraftId(null);
                  }}
                  disabled={isSubmitting}
                >
                  ล้างทั้งหมด
                </button>
              </div>

              <ul className="extra-receive-draft-list" ref={draftListRef}>
                {draftItems.map((item, idx) => {
                  const isEditing = editingDraftId === item.localId;
                  const detailText =
                    item.kind === 'existing'
                      ? item.trackingType === 'quantity'
                        ? `+${item.receivedQuantity} ${item.displayUnit}${
                            item.baseQuantity !== undefined
                              ? ` (${item.baseQuantity} → ${Number(
                                  (item.baseQuantity + item.receivedQuantity).toFixed(2),
                                )} ${item.displayUnit})`
                              : ''
                          }`
                        : `อัปเดตสถานะเป็น ${STATUS_LABELS[item.targetStatus]}`
                      : item.trackingType === 'quantity'
                        ? `เพิ่มใหม่ ${item.receivedQuantity} ${item.displayUnit} · ขั้นต่ำ ${item.minStock} · ${item.displayCategory}`
                        : `เพิ่มใหม่ (${STATUS_LABELS[item.targetStatus]}) · ${item.displayCategory}`;

                  return (
                    <li
                      key={item.localId}
                      className={`extra-receive-draft-item ${
                        isEditing ? 'extra-receive-draft-item--editing' : ''
                      }`}
                    >
                      <div className="extra-receive-draft-item__info">
                        <div className="extra-receive-draft-item__title">
                          <span className="extra-receive-draft-item__num">
                            {idx + 1}.
                          </span>
                          <strong>{item.productName}</strong>
                          <span
                            className={`extra-receive-kind-pill extra-receive-kind-pill--${item.kind}`}
                          >
                            {item.kind === 'existing' ? 'สินค้าเดิม' : 'สินค้าใหม่'}
                          </span>
                        </div>
                        <span className="extra-receive-draft-item__meta">
                          {detailText}
                        </span>
                      </div>

                      <div className="extra-receive-draft-item__actions">
                        <button
                          type="button"
                          className="extra-receive-draft-edit-btn"
                          onClick={() => handleEditDraft(item)}
                          disabled={isSubmitting}
                          aria-label={`แก้ไข ${item.productName}`}
                          title="แก้ไขรายการนี้"
                        >
                          <EditPencilIcon />
                        </button>
                        <button
                          type="button"
                          className="extra-receive-draft-remove-btn"
                          onClick={() => handleRemoveDraft(item.localId)}
                          disabled={isSubmitting}
                          aria-label={`ลบ ${item.productName}`}
                          title="ลบออกจากรายการ"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Shared Note */}
          <div className="receive-field">
            <label htmlFor="extra-receive-note">หมายเหตุประวัติสต๊อก (ไม่บังคับ)</label>
            <input
              id="extra-receive-note"
              type="text"
              value={sharedNote}
              onChange={(e) => setSharedNote(e.target.value)}
              placeholder="เช่น ซื้อเพิ่มหน้างาน / ซื้อมาเกินจากที่เสนอ"
              disabled={isSubmitting}
            />
          </div>

          {(localError || errorMessage) && (
            <p className="receive-modal__error" role="alert">
              {localError || errorMessage}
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
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
