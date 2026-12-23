import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  normalizeProductNameExact,
  type ProductNameCandidate,
} from '../../services/productNameMatchService';
import type { ExtraPendingProductInput } from '../../services/purchaseListService';
import { loadUnits, type UnitOption } from '../../services/unitService';
import {
  CATEGORY_LABELS,
  getDisplayCategoryLabel,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type TrackingType,
} from '../../types/product';
import CustomSelect, { type CustomSelectOption } from '../CustomSelect';
import ProductNameCombobox from '../ProductNameCombobox';
import UnitCombobox from '../UnitCombobox';
import './ReceivePurchaseModal.css';
import './ExtraReceiveModal.css';

const MAX_EXTRA_ITEMS = 50;

interface DraftNewReceiveItem extends ExtraPendingProductInput {
  localId: string;
}

interface FieldErrors {
  productName?: string;
  quantity?: string;
  minStock?: string;
  unit?: string;
  category?: string;
}

interface ExtraReceiveModalProps {
  isOpen: boolean;
  products: Product[];
  isSubmitting: boolean;
  progress: { done: number; total: number } | null;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (items: ExtraPendingProductInput[]) => Promise<void> | void;
}

const TRACKING_OPTIONS: CustomSelectOption<TrackingType>[] = [
  { value: 'quantity', label: 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)' },
  { value: 'status', label: 'เลือกสถานะ (มีพอ / ใกล้หมด / หมด)' },
];

const CATEGORY_OPTIONS: CustomSelectOption<ProductCategory>[] = [
  { value: 'uncategorized', label: 'เลือกประเภทสินค้า', isPlaceholder: true },
  ...PRODUCT_CATEGORY_OPTIONS.map((cat) => ({
    value: cat,
    label: CATEGORY_LABELS[cat],
  })),
];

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

function stripLocalId({
  localId: _localId,
  ...rest
}: DraftNewReceiveItem): ExtraPendingProductInput {
  return rest;
}

export default function ExtraReceiveModal({
  isOpen,
  products,
  isSubmitting,
  progress,
  errorMessage,
  onClose,
  onConfirm,
}: ExtraReceiveModalProps) {
  const [productName, setProductName] = useState('');
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [plannedQtyInput, setPlannedQtyInput] = useState('1');
  const [minStockInput, setMinStockInput] = useState('1');
  const [unit, setUnit] = useState('');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [category, setCategory] = useState<ProductCategory>('uncategorized');

  const [draftItems, setDraftItems] = useState<DraftNewReceiveItem[]>([]);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const draftListRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setProductName('');
    setTrackingType('quantity');
    setPlannedQtyInput('1');
    setMinStockInput('1');
    setUnit('');
    setUnitOptions(loadUnits());
    setCategory('uncategorized');
    setDraftItems([]);
    setEditingDraftId(null);
    setFieldErrors({});
    setLocalError(null);
  }, [isOpen]);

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

  const productNameCandidates = useMemo<ProductNameCandidate[]>(() => {
    const items: ProductNameCandidate[] = [];

    for (const draft of draftItems) {
      if (draft.localId === editingDraftId) continue;
      items.push({
        id: draft.localId,
        name: draft.productName,
        subtitle:
          draft.trackingType === 'quantity'
            ? `${CATEGORY_LABELS[draft.category]} · ${draft.plannedQuantity} ${draft.unit}`
            : `${CATEGORY_LABELS[draft.category]} · เลือกสถานะ`,
        badge: 'เตรียมเพิ่ม',
        source: 'draft',
      });
    }

    for (const prod of products) {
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
  }, [draftItems, editingDraftId, products]);

  if (!isOpen) return null;

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
  };

  const resetCurrentItemForm = () => {
    setProductName('');
    setTrackingType('quantity');
    setPlannedQtyInput('1');
    setMinStockInput('1');
    setUnit('');
    setCategory('uncategorized');
    setFieldErrors({});
    setLocalError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const editingDraftIndex = editingDraftId
    ? draftItems.findIndex((d) => d.localId === editingDraftId)
    : -1;
  const editingDraftItem =
    editingDraftIndex >= 0 ? draftItems[editingDraftIndex] : null;

  const hasPendingFormItem = !editingDraftId && productName.trim().length > 0;

  const validateCurrentItem = (): DraftNewReceiveItem | null => {
    const errors: FieldErrors = {};
    const trimmedName = productName.trim();

    if (!trimmedName) {
      errors.productName = 'กรุณากรอกชื่อสินค้า';
    } else {
      const normalized = normalizeProductNameExact(trimmedName);
      const dupInStock = products.find(
        (prod) => normalizeProductNameExact(prod.name) === normalized,
      );
      if (dupInStock) {
        errors.productName = dupInStock.isHidden
          ? `มีสินค้า "${dupInStock.name}" อยู่ในระบบแล้ว (ตั้งเป็นไม่ใช้งาน)`
          : `มีสินค้า "${dupInStock.name}" อยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น`;
      } else {
        const dupInDraft = draftItems.find(
          (draft) =>
            draft.localId !== editingDraftId &&
            normalizeProductNameExact(draft.productName) === normalized,
        );
        if (dupInDraft) {
          errors.productName = `มีสินค้า "${dupInDraft.productName}" อยู่ในรายการที่เตรียมเพิ่มแล้ว`;
        }
      }
    }

    let parsedQty = 1;
    let parsedMin = 0;
    const trimmedUnit = unit.trim();

    if (trackingType === 'quantity') {
      parsedQty = Number.parseFloat(plannedQtyInput);
      if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
        errors.quantity = 'กรุณาระบุจำนวนที่ซื้อ/รอรับเข้ามากกว่า 0';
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
      productName: trimmedName,
      category,
      trackingType,
      plannedQuantity:
        trackingType === 'quantity' ? Number(parsedQty.toFixed(2)) : 1,
      minStock: trackingType === 'quantity' ? Number(parsedMin.toFixed(2)) : 0,
      unit: trackingType === 'quantity' ? trimmedUnit : 'ชิ้น',
    };
  };

  const handleAddOrUpdateDraft = () => {
    if (isSubmitting) return;
    if (!editingDraftId && draftItems.length >= MAX_EXTRA_ITEMS) {
      setLocalError(`เพิ่มได้สูงสุดครั้งละ ${MAX_EXTRA_ITEMS} รายการ`);
      return;
    }

    const valid = validateCurrentItem();
    if (!valid) return;

    if (editingDraftId) {
      setDraftItems((prev) =>
        prev.map((item) => (item.localId === editingDraftId ? valid : item)),
      );
      setEditingDraftId(null);
    } else {
      setDraftItems((prev) => [...prev, valid]);
      window.requestAnimationFrame(() => {
        if (draftListRef.current) {
          draftListRef.current.scrollTop = draftListRef.current.scrollHeight;
        }
      });
    }

    resetCurrentItemForm();
  };

  const handleEditDraft = (item: DraftNewReceiveItem) => {
    if (isSubmitting) return;
    setEditingDraftId(item.localId);
    setProductName(item.productName);
    setTrackingType(item.trackingType);
    setPlannedQtyInput(String(item.plannedQuantity || 1));
    setMinStockInput(String(item.minStock));
    setUnit(item.unit);
    setCategory(item.category);
    setFieldErrors({});
    setLocalError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleCancelEditDraft = () => {
    setEditingDraftId(null);
    resetCurrentItemForm();
  };

  const handleRemoveDraft = (localId: string) => {
    if (isSubmitting) return;
    setDraftItems((prev) => prev.filter((item) => item.localId !== localId));
    if (editingDraftId === localId) {
      setEditingDraftId(null);
      resetCurrentItemForm();
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    let finalDrafts: DraftNewReceiveItem[];

    if (editingDraftId) {
      const valid = validateCurrentItem();
      if (!valid) return;
      finalDrafts = draftItems.map((item) =>
        item.localId === editingDraftId ? valid : item,
      );
    } else if (draftItems.length === 0) {
      const valid = validateCurrentItem();
      if (!valid) return;
      finalDrafts = [valid];
    } else if (hasPendingFormItem) {
      if (draftItems.length >= MAX_EXTRA_ITEMS) {
        setLocalError(`เพิ่มได้สูงสุดครั้งละ ${MAX_EXTRA_ITEMS} รายการ`);
        return;
      }
      const valid = validateCurrentItem();
      if (!valid) return;
      finalDrafts = [...draftItems, valid];
    } else {
      finalDrafts = draftItems;
    }

    if (finalDrafts.length === 0) {
      setLocalError('กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ');
      return;
    }

    await onConfirm(finalDrafts.map(stripLocalId));
  };

  const totalToAdd = draftItems.length + (hasPendingFormItem ? 1 : 0);

  const submitLabel = (() => {
    if (isSubmitting) {
      if (progress && progress.total > 1) {
        return `กำลังเพิ่ม (${progress.done}/${progress.total})...`;
      }
      return 'กำลังเพิ่มรายการ...';
    }
    if (totalToAdd > 1) {
      return `+ เพิ่มลงรายการรับเข้า (${totalToAdd} รายการ)`;
    }
    return '+ เพิ่มลงรายการรับเข้า';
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
            <h2 id="extra-receive-title">เพิ่มสินค้าใหม่รอรับเข้าคลัง</h2>
            {draftItems.length > 0 && (
              <span className="receive-modal__count-badge">
                เตรียมเพิ่ม {draftItems.length} รายการ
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
          สำหรับสินค้าใหม่ที่ซื้อมาเพิ่มนอกรายการที่เสนอไว้ รายการที่เพิ่มจะแสดงในหน้ารับเข้าคลังให้แก้ไขข้อมูล ปรับยอด หรือกดรับเข้าคลังได้ตามปกติ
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

          <div className="receive-field">
            <label htmlFor="extra-new-name">
              ชื่อสินค้า <span className="extra-receive-required">*</span>
            </label>
            <ProductNameCombobox
              id="extra-new-name"
              inputRef={nameInputRef}
              value={productName}
              candidates={productNameCandidates}
              placeholder="ค้นหาหรือพิมพ์ชื่อสินค้าใหม่ เช่น น้ำดื่ม 600 มล."
              hasError={Boolean(fieldErrors.productName)}
              disabled={isSubmitting}
              autoFocus
              variant="outlined"
              existingActionVerb="edit"
              createNewLabel="สร้างสินค้าใหม่"
              confirmedSuffix="เป็นสินค้าใหม่"
              canPickExisting={(candidate) => candidate.source === 'draft'}
              onPickExisting={(candidate) => {
                if (candidate.source !== 'draft') return;
                const target = draftItems.find((d) => d.localId === candidate.id);
                if (target) handleEditDraft(target);
              }}
              onChange={(nextVal) => {
                setProductName(nextVal);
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
                    จำนวนที่ซื้อ/รอรับเข้า <span className="extra-receive-required">*</span>
                  </label>
                  <input
                    id="extra-new-qty"
                    type="number"
                    min={1}
                    step="any"
                    inputMode="decimal"
                    placeholder="เช่น 10"
                    value={plannedQtyInput}
                    onChange={(e) => {
                      setPlannedQtyInput(e.target.value);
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
            <div className="receive-modal__banner receive-modal__banner--new">
              สินค้าแบบเลือกสถานะจะเพิ่มเข้ารายการรอรับเข้าคลัง (สถานะเริ่มต้น: <strong>หมด</strong>) เพื่อให้กดรับเข้าและเปลี่ยนเป็น <strong>มีพอ</strong> ได้จากหน้ารับเข้าคลัง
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
                + เพิ่มลงรายการ (เพิ่มได้หลายรายการ)
              </button>
            )}
          </div>

          {/* Queued Items List */}
          {draftItems.length > 0 && (
            <div
              className="extra-receive-draft-box"
              aria-label="รายการสินค้าใหม่ที่เตรียมเพิ่ม"
            >
              <div className="extra-receive-draft-box__head">
                <span>รายการที่เตรียมเพิ่ม ({draftItems.length} รายการ)</span>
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
                    item.trackingType === 'quantity'
                      ? `รอรับเข้า ${item.plannedQuantity} ${item.unit} · ขั้นต่ำ ${item.minStock} · ${CATEGORY_LABELS[item.category]}`
                      : `เลือกสถานะ · ${CATEGORY_LABELS[item.category]}`;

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
                          <span className="extra-receive-kind-pill extra-receive-kind-pill--new">
                            สินค้าใหม่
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
