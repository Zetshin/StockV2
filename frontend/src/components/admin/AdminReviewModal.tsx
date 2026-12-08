import { useEffect, useState, type FormEvent } from 'react';
import {
  CATEGORY_LABELS,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type TrackingType,
} from '../../types/product';
import type { ProductRequest } from '../../types/request';
import CustomSelect, { type CustomSelectOption } from '../CustomSelect';
import './AdminReviewModal.css';

export interface ApproveProductConfig {
  trackingType: TrackingType;
  minStock: number;
  category: ProductCategory;
}

interface AdminReviewModalProps {
  mode: 'approve' | 'reject' | null;
  request: ProductRequest | null;
  matchedProduct?: Product | null;
  onClose: () => void;
  onConfirm: (
    note: string,
    approveConfig?: ApproveProductConfig,
  ) => Promise<void> | void;
}

const REJECT_PRESETS = [
  'ไม่จำเป็น',
  'สินค้าในคลังมีเพียงพอแล้ว',
  'งบประมาณไม่เพียงพอในรอบนี้',
];

const TRACKING_OPTIONS: CustomSelectOption<TrackingType>[] = [
  { value: 'quantity', label: 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)' },
  { value: 'status', label: 'เลือกสถานะ (มีพอ / ใกล้หมด / หมด)' },
];

const CATEGORY_OPTIONS: CustomSelectOption<ProductCategory>[] = [
  { value: 'uncategorized', label: 'ไม่ระบุหมวดหมู่' },
  ...PRODUCT_CATEGORY_OPTIONS.map((cat) => ({
    value: cat,
    label: CATEGORY_LABELS[cat],
  })),
];

function computeDefaultMinStock(requestedQty: number): number {
  const safe = Math.max(1, Math.floor(requestedQty || 1));
  if (safe <= 1) return 0;
  return Math.max(1, Math.min(5, Math.floor(safe / 2)));
}

export default function AdminReviewModal({
  mode,
  request,
  matchedProduct = null,
  onClose,
  onConfirm,
}: AdminReviewModalProps) {
  const [note, setNote] = useState('');
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [minStockInput, setMinStockInput] = useState('1');
  const [category, setCategory] = useState<ProductCategory>('uncategorized');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!mode || !request) return;
    setError(null);
    setNote('');
    setTrackingType('quantity');
    setMinStockInput(String(computeDefaultMinStock(request.quantity)));
    setCategory(request.category ?? 'uncategorized');
  }, [mode, request]);

  useEffect(() => {
    if (!mode) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mode, isSubmitting, onClose]);

  if (!mode || !request) return null;

  const isApprove = mode === 'approve';
  const willCreateNewProduct = isApprove && !matchedProduct;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!isApprove && !note.trim()) {
      setError('กรุณาระบุเหตุผลที่ไม่อนุมัติ');
      return;
    }

    const parsedMinStock = Number(minStockInput);
    if (
      willCreateNewProduct &&
      trackingType === 'quantity' &&
      (!Number.isFinite(parsedMinStock) || parsedMinStock < 0)
    ) {
      setError('กรุณาระบุจำนวนขั้นต่ำตั้งแต่ 0 ขึ้นไป');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(
        isApprove ? '' : note.trim(),
        willCreateNewProduct
          ? {
              trackingType,
              minStock: trackingType === 'quantity' ? Math.max(0, parsedMinStock) : 0,
              category,
            }
          : undefined,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลการตรวจสอบได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="review-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="review-modal">
        <div className="review-modal__header">
          <h2 id="review-modal-title">
            {isApprove ? 'ยืนยันการอนุมัติคำขอ' : 'ปฏิเสธคำขอสินค้า'}
          </h2>
          <button
            type="button"
            className="review-modal__close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <div className="review-modal__summary">
          <strong>{request.productName}</strong> ({request.quantity} {request.unit}) ·
          โดย {request.requesterName}
        </div>

        <form className="review-modal__form" onSubmit={handleSubmit}>
          {isApprove ? (
            !matchedProduct ? (
              <>
                <div className="review-modal__info-box review-modal__info-box--new">
                  ระบบจะเพิ่ม <strong>"{request.productName}"</strong> เข้าหน้าสินค้าทันที
                  (คงเหลือ <strong>0 {request.unit}</strong> · สถานะ <strong>หมด</strong>)
                  และส่งรายการที่ต้องเติมไปแสดงที่หน้า{' '}
                  <strong>รายงาน › รายการซื้อ</strong> อัตโนมัติ
                </div>

                <div className="review-modal__field">
                  <label htmlFor="approve-tracking-type">วิธีนับสินค้า</label>
                  <CustomSelect
                    id="approve-tracking-type"
                    value={trackingType}
                    options={TRACKING_OPTIONS}
                    onChange={setTrackingType}
                    ariaLabel="วิธีนับสินค้า"
                    variant="outlined"
                  />
                </div>

                <div
                  className={
                    trackingType === 'quantity'
                      ? 'review-modal__field-row'
                      : 'review-modal__field'
                  }
                >
                  {trackingType === 'quantity' && (
                    <div className="review-modal__field">
                      <label htmlFor="approve-min-stock">
                        ขั้นต่ำแจ้งเตือน ({request.unit})
                      </label>
                      <input
                        id="approve-min-stock"
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        value={minStockInput}
                        onChange={(e) => {
                          setMinStockInput(e.target.value);
                          if (error) setError(null);
                        }}
                      />
                    </div>
                  )}

                  <div className="review-modal__field">
                    <label htmlFor="approve-category">หมวดหมู่สินค้า</label>
                    <CustomSelect
                      id="approve-category"
                      value={category}
                      options={CATEGORY_OPTIONS}
                      onChange={setCategory}
                      ariaLabel="หมวดหมู่สินค้า"
                      variant="outlined"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="review-modal__info-box review-modal__info-box--existing">
                พบสินค้า <strong>"{matchedProduct.name}"</strong> อยู่ในคลังแล้ว (
                {matchedProduct.trackingType === 'quantity'
                  ? `คงเหลือ ${matchedProduct.quantity} ${matchedProduct.unit}`
                  : `สถานะ: ${STATUS_LABELS[getProductStatus(matchedProduct)]}`}
                {matchedProduct.isHidden ? ' · ซ่อนอยู่ จะนำกลับมาแสดงให้' : ''}) ·
                เมื่ออนุมัติจะส่งรายการไปที่หน้า <strong>รายงาน › รายการซื้อ</strong>
              </div>
            )
          ) : (
            <>
              <div className="review-modal__field">
                <label htmlFor="review-note">เหตุผลที่ไม่อนุมัติ *</label>
                <textarea
                  id="review-note"
                  rows={3}
                  placeholder="ระบุเหตุผล เช่น ไม่จำเป็น หรือ สินค้าในคลังมีเพียงพอแล้ว"
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (error) setError(null);
                  }}
                  autoFocus
                />
              </div>

              <div className="review-modal__presets">
                {REJECT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="review-modal__preset-chip"
                    onClick={() => {
                      setNote(preset);
                      if (error) setError(null);
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </>
          )}

          {error && (
            <p className="review-modal__error" role="alert">
              {error}
            </p>
          )}

          <div className="review-modal__actions">
            <button
              type="button"
              className="review-modal__btn review-modal__btn--cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className={`review-modal__btn ${
                isApprove ? 'review-modal__btn--approve' : 'review-modal__btn--reject'
              }`}
              autoFocus={isApprove && !willCreateNewProduct}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'กำลังบันทึก...'
                : willCreateNewProduct
                  ? '✓ อนุมัติและเพิ่มเข้าสินค้า'
                  : isApprove
                    ? '✓ ยืนยันอนุมัติ'
                    : '✕ ยืนยันปฏิเสธ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
