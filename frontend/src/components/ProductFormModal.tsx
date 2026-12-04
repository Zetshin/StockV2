import { useEffect, useState, type FormEvent } from 'react';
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
import UnitCombobox from './UnitCombobox';
import './ProductFormModal.css';

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  defaultCategory?: ProductCategory;
  canEditAdminFields?: boolean;
  onClose: () => void;
  onSubmit: (values: ProductFormValues) => Promise<void> | void;
  onDelete?: (productId: string) => Promise<void> | void;
}

const STATUS_SELECT_OPTIONS: StockStatus[] = ['in_stock', 'low', 'out'];

function SelectChevron() {
  return (
    <svg
      className="modal-select__chevron"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export default function ProductFormModal({
  isOpen,
  editingProduct,
  defaultCategory = 'uncategorized',
  canEditAdminFields = true,
  onClose,
  onSubmit,
  onDelete,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>(defaultCategory);
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [quantity, setQuantity] = useState('0');
  const [minStock, setMinStock] = useState('0');
  const [unit, setUnit] = useState('ชิ้น');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [manualStatus, setManualStatus] = useState<StockStatus>('in_stock');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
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
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEditMode = Boolean(editingProduct);
  const lockAdminFields = isEditMode && !canEditAdminFields;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!name.trim()) {
      setError('กรุณากรอกชื่อสินค้า');
      return;
    }
    const existingCustomLabel =
      editingProduct && category === 'uncategorized'
        ? editingProduct.categoryLabel
        : undefined;
    if (category === 'uncategorized' && !existingCustomLabel) {
      setError('กรุณาเลือกประเภทสินค้า');
      return;
    }

    const finalUnit = unit.trim() || 'ชิ้น';
    if (trackingType === 'quantity') {
      setUnitOptions((prev) => incrementUnitUsage(prev, finalUnit));
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        category,
        categoryLabel: existingCustomLabel,
        trackingType,
        quantity: Math.max(0, Number.parseInt(quantity || '0', 10) || 0),
        minStock: Math.max(0, Number.parseInt(minStock || '0', 10) || 0),
        unit: finalUnit,
        manualStatus,
      });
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

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h2 id="product-modal-title" className="modal-title">
            {isEditMode ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}
          </h2>
          {isEditMode && editingProduct && onDelete && (
            <button
              type="button"
              className="modal-delete-link"
              onClick={() => void handleDeleteClick()}
              disabled={isSubmitting}
            >
              ลบสินค้า
            </button>
          )}
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {/* ชื่อสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-name">ชื่อสินค้า</label>
            <input
              id="product-name"
              type="text"
              className="modal-input modal-input--highlight"
              placeholder="กรอกชื่อสินค้า"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              autoFocus
            />
          </div>

          {/* วิธีนับสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-tracking-type">วิธีนับสินค้า</label>
            <div className="modal-select-wrap">
              <select
                id="product-tracking-type"
                className="modal-select"
                value={trackingType}
                onChange={(e) => setTrackingType(e.target.value as TrackingType)}
                disabled={lockAdminFields || isSubmitting}
              >
                <option value="quantity">นับเป็นจำนวน (เทียบกับขั้นต่ำ)</option>
                <option value="status">เลือกสถานะ (มีในสต๊อก / ใกล้จะหมด / หมด)</option>
              </select>
              <SelectChevron />
            </div>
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
              <div className="modal-select-wrap">
                <select
                  id="product-status"
                  className="modal-select"
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value as StockStatus)}
                >
                  {STATUS_SELECT_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_DETAIL_LABELS[st]}
                    </option>
                  ))}
                </select>
                <SelectChevron />
              </div>
            </div>
          )}

          {/* ประเภทสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-category">
              ประเภทสินค้า <span className="modal-required">*</span>
            </label>
            <div className="modal-select-wrap">
              <select
                id="product-category"
                className="modal-select"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as ProductCategory;
                  setCategory(nextCat);
                  if (error) setError(null);
                }}
              >
                <option value="uncategorized">
                  {editingProduct?.categoryLabel
                    ? `${editingProduct.categoryLabel} (หมวดเดิม)`
                    : 'เลือกประเภทสินค้า'}
                </option>
                {PRODUCT_CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>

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
              {isSubmitting ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
