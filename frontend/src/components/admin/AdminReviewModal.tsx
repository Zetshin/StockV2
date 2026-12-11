import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CATEGORY_LABELS,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type TrackingType,
} from '../../types/product';
import type { ProductRequest, ProductRequestLineItem } from '../../types/request';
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
  products?: Product[];
  onClose: () => void;
  onConfirm: (
    note: string,
    approveConfigs?: Record<string, ApproveProductConfig>,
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

interface DraftNewConfig {
  trackingType: TrackingType;
  minStockInput: string;
  category: ProductCategory;
}

export default function AdminReviewModal({
  mode,
  request,
  products = [],
  onClose,
  onConfirm,
}: AdminReviewModalProps) {
  const [note, setNote] = useState('');
  const [newConfigs, setNewConfigs] = useState<Record<string, DraftNewConfig>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const lineAnalysis = useMemo(() => {
    if (!request) {
      return {
        newLines: [] as ProductRequestLineItem[],
        existingLines: [] as Array<{ line: ProductRequestLineItem; product: Product }>,
      };
    }

    const lines = request.items.length > 0 ? request.items : [];
    const seenNewKeys = new Set<string>();
    const newLines: ProductRequestLineItem[] = [];
    const existingLines: Array<{ line: ProductRequestLineItem; product: Product }> = [];

    for (const line of lines) {
      const key = line.productName.trim().toLowerCase();
      const matched = products.find(
        (prod) => prod.name.trim().toLowerCase() === key,
      );
      if (matched) {
        existingLines.push({ line, product: matched });
      } else if (!seenNewKeys.has(key)) {
        seenNewKeys.add(key);
        newLines.push(line);
      }
    }

    return { newLines, existingLines };
  }, [request, products]);

  useEffect(() => {
    if (!mode || !request) return;
    setError(null);
    setNote('');

    const initial: Record<string, DraftNewConfig> = {};
    for (const line of lineAnalysis.newLines) {
      const key = line.productName.trim().toLowerCase();
      initial[key] = {
        trackingType: 'quantity',
        minStockInput: String(computeDefaultMinStock(line.quantity)),
        category: line.category ?? 'uncategorized',
      };
    }
    setNewConfigs(initial);
  }, [mode, request, lineAnalysis.newLines]);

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
  const { newLines, existingLines } = lineAnalysis;
  const hasNewProducts = isApprove && newLines.length > 0;

  const updateLineConfig = (
    key: string,
    patch: Partial<DraftNewConfig>,
  ) => {
    setNewConfigs((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {
          trackingType: 'quantity',
          minStockInput: '1',
          category: 'uncategorized',
        }),
        ...patch,
      },
    }));
    if (error) setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!isApprove && !note.trim()) {
      setError('กรุณาระบุเหตุผลที่ไม่อนุมัติ');
      return;
    }

    let resolvedConfigs: Record<string, ApproveProductConfig> | undefined;
    if (hasNewProducts) {
      resolvedConfigs = {};
      for (const line of newLines) {
        const key = line.productName.trim().toLowerCase();
        const cfg = newConfigs[key] ?? {
          trackingType: 'quantity' as const,
          minStockInput: String(computeDefaultMinStock(line.quantity)),
          category: line.category ?? ('uncategorized' as const),
        };
        const parsedMin = Number(cfg.minStockInput);
        if (
          cfg.trackingType === 'quantity' &&
          (!Number.isFinite(parsedMin) || parsedMin < 0)
        ) {
          setError(`กรุณาระบุจำนวนขั้นต่ำของ "${line.productName}" ตั้งแต่ 0 ขึ้นไป`);
          return;
        }
        resolvedConfigs[key] = {
          trackingType: cfg.trackingType,
          minStock: cfg.trackingType === 'quantity' ? Math.max(0, parsedMin) : 0,
          category: cfg.category,
        };
      }
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(isApprove ? '' : note.trim(), resolvedConfigs);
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
          {request.items.length > 1 ? (
            <>
              <strong>คำขอ {request.items.length} รายการ</strong> · โดย{' '}
              {request.requesterName}
              <ul className="review-modal__summary-list">
                {request.items.map((line, idx) => (
                  <li key={line.id}>
                    {idx + 1}. {line.productName} ({line.quantity} {line.unit})
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <strong>{request.productName}</strong> ({request.quantity}{' '}
              {request.unit}) · โดย {request.requesterName}
            </>
          )}
        </div>

        <form className="review-modal__form" onSubmit={handleSubmit}>
          {isApprove ? (
            <>
              {newLines.length > 0 && (
                <div className="review-modal__info-box review-modal__info-box--new">
                  ระบบจะเพิ่มสินค้าใหม่ <strong>{newLines.length} รายการ</strong>{' '}
                  เข้าหน้าสินค้าทันที (คงเหลือ <strong>0</strong> · สถานะ{' '}
                  <strong>หมด</strong>) และส่งรายการที่ต้องเติมไปหน้า{' '}
                  <strong>รายงาน › รายการซื้อ</strong>
                </div>
              )}

              {existingLines.length > 0 && (
                <div className="review-modal__info-box review-modal__info-box--existing">
                  พบในคลังเดิมแล้ว <strong>{existingLines.length} รายการ</strong>:{' '}
                  {existingLines
                    .map(
                      ({ product }) =>
                        `${product.name} (${
                          product.trackingType === 'quantity'
                            ? `เหลือ ${product.quantity} ${product.unit}`
                            : STATUS_LABELS[getProductStatus(product)]
                        })`,
                    )
                    .join(', ')}{' '}
                  · จะส่งต่อไปยังหน้า <strong>รายงาน › รายการซื้อ</strong>
                </div>
              )}

              {newLines.length > 0 && (
                <div className="review-modal__new-configs">
                  {newLines.map((line) => {
                    const key = line.productName.trim().toLowerCase();
                    const cfg = newConfigs[key] ?? {
                      trackingType: 'quantity' as const,
                      minStockInput: String(computeDefaultMinStock(line.quantity)),
                      category: line.category ?? ('uncategorized' as const),
                    };
                    return (
                      <div key={line.id} className="review-modal__new-item-card">
                        {newLines.length > 1 && (
                          <div className="review-modal__new-item-head">
                            <strong>{line.productName}</strong>
                            <span>
                              ขอ {line.quantity} {line.unit}
                            </span>
                          </div>
                        )}

                        <div className="review-modal__field">
                          <label htmlFor={`approve-tracking-${line.id}`}>
                            วิธีนับสินค้า
                          </label>
                          <CustomSelect
                            id={`approve-tracking-${line.id}`}
                            value={cfg.trackingType}
                            options={TRACKING_OPTIONS}
                            onChange={(next) =>
                              updateLineConfig(key, { trackingType: next })
                            }
                            ariaLabel={`วิธีนับสินค้า ${line.productName}`}
                            variant="outlined"
                          />
                        </div>

                        <div
                          className={
                            cfg.trackingType === 'quantity'
                              ? 'review-modal__field-row'
                              : 'review-modal__field'
                          }
                        >
                          {cfg.trackingType === 'quantity' && (
                            <div className="review-modal__field">
                              <label htmlFor={`approve-min-${line.id}`}>
                                ขั้นต่ำแจ้งเตือน ({line.unit})
                              </label>
                              <input
                                id={`approve-min-${line.id}`}
                                type="number"
                                min={0}
                                step="any"
                                inputMode="decimal"
                                value={cfg.minStockInput}
                                onChange={(e) =>
                                  updateLineConfig(key, {
                                    minStockInput: e.target.value,
                                  })
                                }
                              />
                            </div>
                          )}

                          <div className="review-modal__field">
                            <label htmlFor={`approve-cat-${line.id}`}>
                              หมวดหมู่สินค้า
                            </label>
                            <CustomSelect
                              id={`approve-cat-${line.id}`}
                              value={cfg.category}
                              options={CATEGORY_OPTIONS}
                              onChange={(next) =>
                                updateLineConfig(key, { category: next })
                              }
                              ariaLabel={`หมวดหมู่สินค้า ${line.productName}`}
                              variant="outlined"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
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
              autoFocus={isApprove && !hasNewProducts}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'กำลังบันทึก...'
                : hasNewProducts
                  ? `✓ อนุมัติและเพิ่มสินค้า (${newLines.length})`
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
