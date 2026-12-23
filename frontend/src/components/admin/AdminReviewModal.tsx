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
import type {
  ProductRequest,
  ProductRequestItemDecisionInput,
  ProductRequestLineItem,
} from '../../types/request';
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
  initialSelectedItemIds?: string[];
  products?: Product[];
  onClose: () => void;
  onConfirm: (
    note: string,
    approveConfigs?: Record<string, ApproveProductConfig>,
    itemDecisions?: ProductRequestItemDecisionInput[],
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
  initialSelectedItemIds,
  products = [],
  onClose,
  onConfirm,
}: AdminReviewModalProps) {
  const [note, setNote] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [newConfigs, setNewConfigs] = useState<Record<string, DraftNewConfig>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMultiItem = Boolean(request && request.items.length > 1);
  const isApprove = mode === 'approve';

  const selectedIdSet = useMemo(
    () => new Set(selectedItemIds),
    [selectedItemIds],
  );

  const activeApprovedLines = useMemo(() => {
    if (!request) return [] as ProductRequestLineItem[];
    if (!isApprove || request.items.length <= 1) {
      return request.items;
    }
    return request.items.filter((line) => selectedIdSet.has(line.id));
  }, [request, isApprove, selectedIdSet]);

  const rejectedLines = useMemo(() => {
    if (!request || !isApprove || request.items.length <= 1) {
      return [] as ProductRequestLineItem[];
    }
    return request.items.filter((line) => !selectedIdSet.has(line.id));
  }, [request, isApprove, selectedIdSet]);

  const lineAnalysis = useMemo(() => {
    if (!request) {
      return {
        newLines: [] as ProductRequestLineItem[],
        existingLines: [] as Array<{ line: ProductRequestLineItem; product: Product }>,
      };
    }

    const lines = activeApprovedLines;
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
  }, [request, activeApprovedLines, products]);

  const requestId = request?.id ?? null;

  useEffect(() => {
    if (!mode || !request) return;
    setError(null);
    setNote('');

    const allIds = request.items.map((line) => line.id);
    if (
      mode === 'approve' &&
      initialSelectedItemIds &&
      initialSelectedItemIds.length > 0
    ) {
      const validIds = initialSelectedItemIds.filter((id) =>
        allIds.includes(id),
      );
      setSelectedItemIds(validIds.length > 0 ? validIds : allIds);
    } else {
      setSelectedItemIds(allIds);
    }

    const initial: Record<string, DraftNewConfig> = {};
    for (const line of request.items) {
      const key = line.productName.trim().toLowerCase();
      if (!initial[key]) {
        initial[key] = {
          trackingType: 'quantity',
          minStockInput: String(computeDefaultMinStock(line.quantity)),
          category: line.category ?? 'uncategorized',
        };
      }
    }
    setNewConfigs(initial);
    // Reset only when modal opens for a different mode/request/initial selection
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, requestId, initialSelectedItemIds]);

  useEffect(() => {
    if (!mode) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mode, isSubmitting, onClose]);

  if (!mode || !request) return null;

  const { newLines, existingLines } = lineAnalysis;
  const hasNewProducts = isApprove && newLines.length > 0;
  const isPartialApprove = isApprove && isMultiItem && rejectedLines.length > 0;

  const toggleItemSelection = (lineId: string) => {
    if (isSubmitting) return;
    setSelectedItemIds((prev) =>
      prev.includes(lineId)
        ? prev.filter((id) => id !== lineId)
        : [...prev, lineId],
    );
    if (error) setError(null);
  };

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

    if (isApprove && isMultiItem && activeApprovedLines.length === 0) {
      setError(
        'กรุณาเลือกอนุมัติสินค้าอย่างน้อย 1 รายการ (หากไม่ต้องการทั้งหมดให้กดปุ่ม "ปฏิเสธ")',
      );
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

    const trimmedNote = note.trim();
    const itemDecisions: ProductRequestItemDecisionInput[] | undefined =
      isApprove && isMultiItem
        ? request.items.map((line) => {
            const approved = selectedIdSet.has(line.id);
            return {
              id: line.id,
              status: approved ? 'APPROVED' : 'REJECTED',
              review_note: approved ? null : trimmedNote || null,
            };
          })
        : undefined;

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(
        isApprove ? trimmedNote : trimmedNote,
        resolvedConfigs,
        itemDecisions,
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
            {isApprove
              ? isPartialApprove
                ? 'ยืนยันการอนุมัติบางรายการ'
                : 'ยืนยันการอนุมัติคำขอ'
              : 'ปฏิเสธคำขอสินค้า'}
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
          {isMultiItem ? (
            <>
              <div className="review-modal__summary-head">
                <span>
                  <strong>คำขอ {request.items.length} รายการ</strong> · โดย{' '}
                  {request.requesterName}
                </span>
                {isApprove && (
                  <span
                    className={`review-modal__selection-pill ${
                      isPartialApprove
                        ? 'review-modal__selection-pill--partial'
                        : ''
                    }`}
                  >
                    อนุมัติ {activeApprovedLines.length}/{request.items.length}
                  </span>
                )}
              </div>

              {isApprove ? (
                <>
                  <p className="review-modal__select-tip">
                    เลือกรายการที่ต้องการอนุมัติ (รายการที่ไม่เลือกจะบันทึกเป็นไม่อนุมัติในประวัติ)
                  </p>
                  <ul className="review-modal__select-list">
                    {request.items.map((line, idx) => {
                      const checked = selectedIdSet.has(line.id);
                      return (
                        <li
                          key={line.id}
                          className={`review-modal__select-item ${
                            checked
                              ? 'review-modal__select-item--approve'
                              : 'review-modal__select-item--reject'
                          }`}
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            className="review-modal__select-btn"
                            onClick={() => toggleItemSelection(line.id)}
                            disabled={isSubmitting}
                          >
                            <span
                              className={`review-modal__checkbox ${
                                checked
                                  ? 'review-modal__checkbox--checked'
                                  : 'review-modal__checkbox--unchecked'
                              }`}
                              aria-hidden="true"
                            >
                              {checked ? '✓' : '✕'}
                            </span>
                            <span className="review-modal__select-name">
                              {idx + 1}. {line.productName} ({line.quantity}{' '}
                              {line.unit})
                            </span>
                            <span
                              className={`review-modal__select-status ${
                                checked
                                  ? 'review-modal__select-status--approve'
                                  : 'review-modal__select-status--reject'
                              }`}
                            >
                              {checked ? 'อนุมัติ' : 'ไม่อนุมัติ'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : (
                <ul className="review-modal__summary-list">
                  {request.items.map((line, idx) => (
                    <li key={line.id}>
                      {idx + 1}. {line.productName} ({line.quantity} {line.unit})
                    </li>
                  ))}
                </ul>
              )}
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

              {isPartialApprove && (
                <div className="review-modal__info-box review-modal__info-box--rejected-partial">
                  ไม่อนุมัติ <strong>{rejectedLines.length} รายการ</strong>:{' '}
                  {rejectedLines
                    .map((line) => `${line.productName} (${line.quantity} ${line.unit})`)
                    .join(', ')}{' '}
                  · จะบันทึกไว้ในประวัติว่าไม่อนุมัติโดยไม่ส่งไปรายการซื้อ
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

              {isPartialApprove && (
                <>
                  <div className="review-modal__field">
                    <label htmlFor="review-partial-note">
                      เหตุผลที่ไม่อนุมัติรายการที่ไม่เลือก (ไม่บังคับ)
                    </label>
                    <textarea
                      id="review-partial-note"
                      rows={2}
                      placeholder="เช่น สินค้าในคลังมีเพียงพอแล้ว หรือ ยังไม่จำเป็นในรอบนี้"
                      value={note}
                      onChange={(e) => {
                        setNote(e.target.value);
                        if (error) setError(null);
                      }}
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
              autoFocus={isApprove && !hasNewProducts && !isMultiItem}
              disabled={
                isSubmitting || (isApprove && isMultiItem && activeApprovedLines.length === 0)
              }
            >
              {isSubmitting
                ? 'กำลังบันทึก...'
                : isPartialApprove
                  ? hasNewProducts
                    ? `✓ อนุมัติ ${activeApprovedLines.length}/${request.items.length} (เพิ่มใหม่ ${newLines.length})`
                    : `✓ อนุมัติ ${activeApprovedLines.length}/${request.items.length} รายการ`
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
