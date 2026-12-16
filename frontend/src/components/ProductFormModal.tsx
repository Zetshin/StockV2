import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  incrementUnitUsage,
  loadUnits,
  type UnitOption,
} from '../services/unitService';
import {
  CATEGORY_LABELS,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_DETAIL_LABELS,
  type Product,
  type ProductCategory,
  type ProductFormValues,
  type StockStatus,
  type TrackingType,
} from '../types/product';
import CustomSelect, { type CustomSelectOption } from './CustomSelect';
import UnitCombobox from './UnitCombobox';
import './ProductFormModal.css';

const MAX_BULK_ITEMS = 100;

interface DraftProductItem extends ProductFormValues {
  localId: string;
}

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  defaultCategory?: ProductCategory;
  canEditAdminFields?: boolean;
  onClose: () => void;
  onSubmit: (values: ProductFormValues) => Promise<void> | void;
  onSubmitMultiple?: (items: ProductFormValues[]) => Promise<void> | void;
  onDelete?: (productId: string) => Promise<void> | void;
  deleteLabel?: string;
  onToggleHide?: (productId: string, nextHidden: boolean) => void;
}

const TRACKING_TYPE_OPTIONS: CustomSelectOption<TrackingType>[] = [
  { value: 'quantity', label: 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)' },
  { value: 'status', label: 'เลือกสถานะ (มีในสต๊อก / ใกล้จะหมด / หมด)' },
];

const STATUS_SELECT_OPTIONS: CustomSelectOption<StockStatus>[] = [
  { value: 'in_stock', label: STATUS_DETAIL_LABELS.in_stock },
  { value: 'low', label: STATUS_DETAIL_LABELS.low },
  { value: 'out', label: STATUS_DETAIL_LABELS.out },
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

function stripLocalId({ localId: _localId, ...rest }: DraftProductItem): ProductFormValues {
  return rest;
}

export default function ProductFormModal({
  isOpen,
  editingProduct,
  defaultCategory = 'uncategorized',
  canEditAdminFields = true,
  onClose,
  onSubmit,
  onSubmitMultiple,
  onDelete,
  deleteLabel = 'ลบสินค้า',
  onToggleHide,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>(defaultCategory);
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [quantity, setQuantity] = useState('0');
  const [minStock, setMinStock] = useState('0');
  const [unit, setUnit] = useState('ชิ้น');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [manualStatus, setManualStatus] = useState<StockStatus>('in_stock');
  const [draftItems, setDraftItems] = useState<DraftProductItem[]>([]);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const draftListRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDraftItems([]);
    setEditingDraftId(null);
    setUnitOptions(loadUnits());

    if (editingProduct) {
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setTrackingType(editingProduct.trackingType);
      setQuantity(String(editingProduct.quantity));
      setMinStock(String(editingProduct.minStock));
      setUnit(editingProduct.unit || 'ชิ้น');
      setManualStatus(editingProduct.manualStatus ?? 'in_stock');
    } else {
      const initialTracking: TrackingType =
        defaultCategory === 'supply' ? 'status' : 'quantity';
      setName('');
      setCategory(defaultCategory);
      setTrackingType(initialTracking);
      setQuantity('0');
      setMinStock('0');
      setUnit('ชิ้น');
      setManualStatus('in_stock');
    }
  }, [isOpen, editingProduct, defaultCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const isEditMode = Boolean(editingProduct);
  const isMultiAddEnabled = !isEditMode && Boolean(onSubmitMultiple);
  const lockAdminFields = isEditMode && !canEditAdminFields;
  const editingDraftIndex = editingDraftId
    ? draftItems.findIndex((item) => item.localId === editingDraftId)
    : -1;
  const editingDraftItem = editingDraftIndex >= 0 ? draftItems[editingDraftIndex] : null;

  const categorySelectOptions: CustomSelectOption<ProductCategory>[] = [
    {
      value: 'uncategorized',
      label: editingProduct?.categoryLabel
        ? `${editingProduct.categoryLabel} (หมวดเดิม)`
        : 'เลือกประเภทสินค้า',
    },
    ...PRODUCT_CATEGORY_OPTIONS.map((cat) => ({
      value: cat,
      label: CATEGORY_LABELS[cat],
    })),
  ];

  const validateCurrentForm = (checkDuplicateInDrafts: boolean): ProductFormValues | null => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('กรุณากรอกชื่อสินค้า');
      return null;
    }

    const existingCustomLabel =
      editingProduct && category === 'uncategorized'
        ? editingProduct.categoryLabel
        : undefined;
    if (category === 'uncategorized' && !existingCustomLabel) {
      setError('กรุณาเลือกประเภทสินค้า');
      return null;
    }

    if (checkDuplicateInDrafts) {
      const normalized = trimmedName.toLowerCase();
      const duplicate = draftItems.find(
        (item) =>
          item.localId !== editingDraftId &&
          item.name.trim().toLowerCase() === normalized,
      );
      if (duplicate) {
        setError(`มีสินค้า "${trimmedName}" อยู่ในรายการที่เตรียมเพิ่มแล้ว`);
        return null;
      }
    }

    const finalUnit = unit.trim() || 'ชิ้น';
    return {
      name: trimmedName,
      category,
      categoryLabel: existingCustomLabel,
      trackingType,
      quantity: Math.max(0, Number.parseInt(quantity || '0', 10) || 0),
      minStock: Math.max(0, Number.parseInt(minStock || '0', 10) || 0),
      unit: finalUnit,
      manualStatus,
    };
  };

  const resetFormForNextItem = () => {
    setName('');
    setQuantity('0');
    setMinStock('0');
    setManualStatus('in_stock');
    setError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleAddOrUpdateDraft = () => {
    if (isSubmitting || !isMultiAddEnabled) return;
    if (!editingDraftId && draftItems.length >= MAX_BULK_ITEMS) {
      setError(`เพิ่มสินค้าได้สูงสุดครั้งละ ${MAX_BULK_ITEMS} รายการ`);
      return;
    }

    const validValues = validateCurrentForm(true);
    if (!validValues) return;

    if (validValues.trackingType === 'quantity') {
      setUnitOptions((prev) => incrementUnitUsage(prev, validValues.unit));
    }

    if (editingDraftId) {
      setDraftItems((prev) =>
        prev.map((item) =>
          item.localId === editingDraftId
            ? { ...validValues, localId: item.localId }
            : item,
        ),
      );
      setEditingDraftId(null);
    } else {
      const nextItem: DraftProductItem = {
        ...validValues,
        localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setDraftItems((prev) => [...prev, nextItem]);
      window.requestAnimationFrame(() => {
        if (draftListRef.current) {
          draftListRef.current.scrollTop = draftListRef.current.scrollHeight;
        }
      });
    }

    resetFormForNextItem();
  };

  const handleEditDraft = (item: DraftProductItem) => {
    if (isSubmitting) return;
    setEditingDraftId(item.localId);
    setName(item.name);
    setCategory(item.category);
    setTrackingType(item.trackingType);
    setQuantity(String(item.quantity));
    setMinStock(String(item.minStock));
    setUnit(item.unit || 'ชิ้น');
    setManualStatus(item.manualStatus);
    setError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleCancelEditDraft = () => {
    setEditingDraftId(null);
    resetFormForNextItem();
  };

  const handleRemoveDraft = (localId: string) => {
    if (isSubmitting) return;
    setDraftItems((prev) => prev.filter((item) => item.localId !== localId));
    if (editingDraftId === localId) {
      setEditingDraftId(null);
      resetFormForNextItem();
    } else {
      setError(null);
    }
  };

  const handleClearDrafts = () => {
    if (isSubmitting) return;
    setDraftItems([]);
    setEditingDraftId(null);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    // Single edit mode
    if (isEditMode) {
      const validValues = validateCurrentForm(false);
      if (!validValues) return;

      if (validValues.trackingType === 'quantity') {
        setUnitOptions((prev) => incrementUnitUsage(prev, validValues.unit));
      }

      setIsSubmitting(true);
      setError(null);
      try {
        await onSubmit(validValues);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Add mode (supports single or multiple items)
    let finalItems: ProductFormValues[];

    if (editingDraftId) {
      const validValues = validateCurrentForm(true);
      if (!validValues) return;
      finalItems = draftItems.map((item) =>
        item.localId === editingDraftId ? validValues : stripLocalId(item),
      );
    } else if (draftItems.length === 0) {
      const validValues = validateCurrentForm(false);
      if (!validValues) return;
      finalItems = [validValues];
    } else if (name.trim().length > 0) {
      if (draftItems.length >= MAX_BULK_ITEMS) {
        setError(`เพิ่มสินค้าได้สูงสุดครั้งละ ${MAX_BULK_ITEMS} รายการ`);
        return;
      }
      const validValues = validateCurrentForm(true);
      if (!validValues) return;
      finalItems = [...draftItems.map(stripLocalId), validValues];
    } else {
      finalItems = draftItems.map(stripLocalId);
    }

    setUnitOptions((prev) => {
      let next = prev;
      for (const item of finalItems) {
        if (item.trackingType === 'quantity') {
          next = incrementUnitUsage(next, item.unit);
        }
      }
      return next;
    });

    setIsSubmitting(true);
    setError(null);
    try {
      if (finalItems.length === 1) {
        await onSubmit(finalItems[0]);
      } else if (onSubmitMultiple) {
        await onSubmitMultiple(finalItems);
      } else {
        for (const item of finalItems) {
          await onSubmit(item);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!editingProduct || !onDelete || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await onDelete(editingProduct.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasPendingFormItem =
    isMultiAddEnabled && !editingDraftId && name.trim().length > 0;
  const totalToSave = draftItems.length + (hasPendingFormItem ? 1 : 0);

  const saveButtonLabel = (() => {
    if (isEditMode || draftItems.length === 0) {
      return isSubmitting ? 'กำลังบันทึก...' : 'บันทึก';
    }
    if (isSubmitting) {
      return `กำลังบันทึก (${totalToSave} รายการ)...`;
    }
    return `บันทึกทั้งหมด (${totalToSave} รายการ)`;
  })();

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className={`modal-sheet ${
          isMultiAddEnabled && draftItems.length > 0 ? 'modal-sheet--multi' : ''
        }`}
      >
        <div className="modal-header">
          <h2 id="product-modal-title" className="modal-title">
            {isEditMode ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}
          </h2>
          {!isEditMode && draftItems.length > 0 ? (
            <span className="modal-count-badge">
              เตรียมเพิ่ม {draftItems.length} รายการ
            </span>
          ) : isEditMode && editingProduct && onToggleHide ? (
            <button
              type="button"
              className={`modal-hide-link ${
                editingProduct.isHidden ? 'modal-hide-link--restore' : ''
              }`}
              onClick={() => onToggleHide(editingProduct.id, !editingProduct.isHidden)}
              disabled={isSubmitting}
            >
              {editingProduct.isHidden ? 'นำกลับมาแสดง' : 'ซ่อนรายการ'}
            </button>
          ) : (
            isEditMode &&
            editingProduct &&
            onDelete && (
              <button
                type="button"
                className="modal-delete-link"
                onClick={() => void handleDeleteClick()}
                disabled={isSubmitting}
              >
                {deleteLabel}
              </button>
            )
          )}
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {editingDraftItem && (
            <div className="modal-draft-editing-banner" role="status">
              <span>
                กำลังแก้ไขรายการที่ {editingDraftIndex + 1}: &ldquo;{editingDraftItem.name}&rdquo;
              </span>
              <button
                type="button"
                className="modal-draft-editing-banner__cancel"
                onClick={handleCancelEditDraft}
                disabled={isSubmitting}
              >
                ยกเลิกแก้ไข
              </button>
            </div>
          )}

          {/* ชื่อสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-name">ชื่อสินค้า</label>
            <input
              ref={nameInputRef}
              id="product-name"
              type="text"
              className="modal-input modal-input--highlight"
              placeholder="กรอกชื่อสินค้า"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          {/* วิธีนับสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-tracking-type">วิธีนับสินค้า</label>
            <CustomSelect
              id="product-tracking-type"
              value={trackingType}
              options={TRACKING_TYPE_OPTIONS}
              onChange={(next) => setTrackingType(next)}
              ariaLabel="วิธีนับสินค้า"
              variant="soft"
              disabled={lockAdminFields || isSubmitting}
              preferredPlacement="bottom"
            />
          </div>

          {/* จำนวนที่มีอยู่ + ขั้นต่ำที่ต้องมี หรือ สถานะเริ่มต้น */}
          {trackingType === 'quantity' ? (
            <>
              <div className="modal-grid-2">
                <div className="modal-field">
                  <label htmlFor="product-qty">จำนวนที่มีอยู่</label>
                  <input
                    id="product-qty"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    className="modal-input modal-input--soft"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="modal-field">
                  <label htmlFor="product-min">ขั้นต่ำที่ต้องมี</label>
                  <input
                    id="product-min"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    className="modal-input modal-input--soft"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    disabled={lockAdminFields || isSubmitting}
                  />
                </div>
              </div>

              <div className="modal-field">
                <label htmlFor="product-unit">
                  {isEditMode ? 'หน่วยบรรจุภัณฑ์' : 'หน่วยของสินค้า (หน่วยย่อย)'}
                </label>
                <UnitCombobox
                  id="product-unit"
                  value={unit}
                  units={unitOptions}
                  onChange={(nextUnit) => setUnit(nextUnit)}
                  onUnitsChange={setUnitOptions}
                />
              </div>
            </>
          ) : (
            <div className="modal-field">
              <label htmlFor="product-status">สถานะสินค้า</label>
              <CustomSelect
                id="product-status"
                value={manualStatus}
                options={STATUS_SELECT_OPTIONS}
                onChange={(next) => setManualStatus(next)}
                ariaLabel="สถานะสินค้า"
                variant="soft"
                disabled={isSubmitting}
                preferredPlacement="bottom"
              />
            </div>
          )}

          {/* ประเภทสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-category">
              ประเภทสินค้า <span className="modal-required">*</span>
            </label>
            <CustomSelect
              id="product-category"
              value={category}
              options={categorySelectOptions}
              onChange={(nextCat) => {
                setCategory(nextCat);
                if (error) setError(null);
              }}
              ariaLabel="ประเภทสินค้า"
              variant="soft"
              disabled={isSubmitting}
              preferredPlacement="top"
            />
          </div>

          {/* Add to Multi-Item Queue Button (Add Mode only) */}
          {isMultiAddEnabled && (
            <div className="modal-draft-controls">
              {editingDraftId ? (
                <div className="modal-draft-edit-actions">
                  <button
                    type="button"
                    className="modal-draft-subbtn modal-draft-subbtn--muted"
                    onClick={handleCancelEditDraft}
                    disabled={isSubmitting}
                  >
                    ยกเลิกแก้ไข
                  </button>
                  <button
                    type="button"
                    className="modal-draft-subbtn modal-draft-subbtn--primary"
                    onClick={handleAddOrUpdateDraft}
                    disabled={isSubmitting}
                  >
                    อัปเดตรายการนี้
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="modal-add-draft-btn"
                  onClick={handleAddOrUpdateDraft}
                  disabled={isSubmitting}
                >
                  + เพิ่มลงรายการ (เพิ่มได้หลายรายการ)
                </button>
              )}
            </div>
          )}

          {/* Queued Items Preview List */}
          {isMultiAddEnabled && draftItems.length > 0 && (
            <div className="modal-draft-box" aria-label="รายการสินค้าที่เตรียมเพิ่ม">
              <div className="modal-draft-box__head">
                <span>รายการที่เตรียมเพิ่ม ({draftItems.length} รายการ)</span>
                <button
                  type="button"
                  className="modal-draft-box__clear"
                  onClick={handleClearDrafts}
                  disabled={isSubmitting}
                >
                  ล้างทั้งหมด
                </button>
              </div>

              <ul className="modal-draft-list" ref={draftListRef}>
                {draftItems.map((item, index) => {
                  const isBeingEdited = editingDraftId === item.localId;
                  return (
                    <li
                      key={item.localId}
                      className={`modal-draft-item ${
                        isBeingEdited ? 'modal-draft-item--editing' : ''
                      }`}
                    >
                      <div className="modal-draft-item__info">
                        <div className="modal-draft-item__title">
                          <span className="modal-draft-item__num">{index + 1}.</span>
                          <strong>{item.name}</strong>
                          <span className="modal-draft-cat-pill">
                            {CATEGORY_LABELS[item.category]}
                          </span>
                        </div>
                        <span className="modal-draft-item__meta">
                          {item.trackingType === 'quantity'
                            ? `คงเหลือ ${item.quantity} ${item.unit} · ขั้นต่ำ ${item.minStock}`
                            : `เลือกสถานะ · ${STATUS_DETAIL_LABELS[item.manualStatus]}`}
                        </span>
                      </div>

                      <div className="modal-draft-item__actions">
                        <button
                          type="button"
                          className="modal-draft-edit-btn"
                          onClick={() => handleEditDraft(item)}
                          disabled={isSubmitting}
                          aria-label={`แก้ไข ${item.name}`}
                          title="แก้ไขรายการนี้"
                        >
                          <EditPencilIcon />
                        </button>
                        <button
                          type="button"
                          className="modal-draft-remove-btn"
                          onClick={() => handleRemoveDraft(item.localId)}
                          disabled={isSubmitting}
                          aria-label={`ลบ ${item.name}`}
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

          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn modal-btn--cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn--save"
              disabled={isSubmitting}
            >
              {saveButtonLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
