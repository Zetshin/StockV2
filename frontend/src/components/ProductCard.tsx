import { useEffect, useState } from 'react';
import {
  getDisplayCategoryLabel,
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type StockStatus,
} from '../types/product';
import SaveQuantityConfirmModal from './SaveQuantityConfirmModal';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
  onSaveQuantity: (productId: string, nextQuantity: number) => Promise<void> | void;
  onChangeStatus: (productId: string, nextStatus: StockStatus) => Promise<void> | void;
  onEdit: (product: Product) => void;
  onOpenStatusPage: (product: Product) => void;
  readOnly?: boolean;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (productId: string) => void;
  onRestore?: (productId: string) => void;
}

const STATUS_OPTIONS: StockStatus[] = ['in_stock', 'low', 'out'];

function CheckmarkIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function formatDelta(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export default function ProductCard({
  product,
  onSaveQuantity,
  onChangeStatus,
  onEdit,
  onOpenStatusPage,
  readOnly = false,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onRestore,
}: ProductCardProps) {
  const [draftDelta, setDraftDelta] = useState<string>('0');
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [isSavingQty, setIsSavingQty] = useState(false);

  useEffect(() => {
    setDraftDelta('0');
    setConfirmSaveOpen(false);
  }, [product.quantity, product.id]);

  const status = getProductStatus(product);
  const categoryLabel = getDisplayCategoryLabel(product);

  const minDelta = -product.quantity;
  const rawDelta =
    draftDelta === '' || draftDelta === '-' || draftDelta === '+'
      ? 0
      : Number.parseInt(draftDelta, 10) || 0;
  const clampedDelta = Math.max(minDelta, rawDelta);
  const nextQuantity = Math.max(0, product.quantity + clampedDelta);
  const hasUnsavedQty = product.trackingType === 'quantity' && clampedDelta !== 0;

  const handleStep = (delta: number) => {
    const next = Math.max(minDelta, clampedDelta + delta);
    setDraftDelta(formatDelta(next));
  };

  const handleSaveClick = () => {
    if (clampedDelta === 0) return;
    setConfirmSaveOpen(true);
  };

  const handleConfirmSave = async () => {
    if (clampedDelta === 0 || isSavingQty) return;
    setIsSavingQty(true);
    try {
      await onSaveQuantity(product.id, nextQuantity);
      setDraftDelta('0');
      setConfirmSaveOpen(false);
    } finally {
      setIsSavingQty(false);
    }
  };

  const isHidden = Boolean(product.isHidden);

  return (
    <article
      className={`product-card product-card--${isHidden ? 'hidden' : status} ${
        selectionMode && selected ? 'product-card--selected' : ''
      }`}
    >
      <div className="product-card__header">
        {selectionMode && (
          <button
            type="button"
            role="checkbox"
            aria-checked={selected}
            aria-label={`เลือก ${product.name}`}
            className={`product-card__checkbox ${
              selected ? 'product-card__checkbox--checked' : ''
            }`}
            onClick={() => onToggleSelect?.(product.id)}
          >
            {selected && <CheckmarkIcon />}
          </button>
        )}

        <div className="product-card__info">
          <h2 className="product-card__name">{product.name}</h2>
          <div className="product-card__stock-row">
            <div
              className={`product-card__stock-pill product-card__stock-pill--${
                isHidden ? 'hidden' : status
              }`}
            >
              {product.trackingType === 'quantity' ? (
                <>
                  <span className="product-card__stock-main">
                    <span className="product-card__stock-label">คงเหลือ</span>
                    <strong className="product-card__stock-value">
                      {product.quantity}
                    </strong>
                    {hasUnsavedQty && (
                      <span
                        className={`product-card__stock-preview ${
                          clampedDelta > 0
                            ? 'product-card__stock-preview--pos'
                            : 'product-card__stock-preview--neg'
                        }`}
                      >
                        → {nextQuantity}
                      </span>
                    )}
                    <span className="product-card__stock-unit">{product.unit}</span>
                  </span>
                  <span className="product-card__stock-sep" aria-hidden="true" />
                  <span className="product-card__meta-sub">
                    ขั้นต่ำ {product.minStock} · {categoryLabel}
                  </span>
                </>
              ) : (
                <>
                  <span className="product-card__stock-main">
                    <span className="product-card__stock-label">สถานะ</span>
                    <strong className="product-card__stock-status">
                      {STATUS_LABELS[status]}
                    </strong>
                  </span>
                  <span className="product-card__stock-sep" aria-hidden="true" />
                  <span className="product-card__meta-sub">{categoryLabel}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="product-card__side">
          {isHidden ? (
            <span className="status-badge status-badge--hidden">ไม่ใช้งาน</span>
          ) : readOnly ? (
            <span className={`status-badge status-badge--${status}`}>
              {STATUS_LABELS[status]}
            </span>
          ) : (
            <button
              type="button"
              className={`status-badge status-badge--interactive status-badge--${status}`}
              onClick={() => onOpenStatusPage(product)}
              title="แตะเพื่ออัปเดตสถานะสินค้า"
            >
              {STATUS_LABELS[status]}
            </button>
          )}

          {!readOnly && (
            <div className="product-card__links">
              {!isHidden && (
                <>
                  <button
                    type="button"
                    className="product-card__link-btn product-card__link-btn--muted"
                    onClick={() => onOpenStatusPage(product)}
                  >
                    สถานะ
                  </button>
                  <span className="product-card__link-sep" aria-hidden="true">
                    ·
                  </span>
                </>
              )}
              <button
                type="button"
                className="product-card__link-btn"
                onClick={() => onEdit(product)}
              >
                แก้ไข
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        className={`product-card__controls-wrap ${
          selectionMode ? 'product-card__controls-wrap--indented' : ''
        }`}
      >
        {readOnly ? (
          <div className="product-card__readonly-row">
            <span className="product-card__readonly-text">
              {product.trackingType === 'quantity' ? (
                <>
                  คงเหลือ{' '}
                  <strong>
                    {product.quantity} {product.unit}
                  </strong>
                </>
              ) : (
                <>
                  สถานะคลัง <strong>{STATUS_LABELS[status]}</strong>
                </>
              )}
            </span>
          </div>
        ) : isHidden && onRestore ? (
          <button
            type="button"
            className="product-card__restore-btn"
            onClick={() => onRestore(product.id)}
          >
            นำกลับมาใช้งานในรายการ
          </button>
        ) : product.trackingType === 'quantity' ? (
          <div className="product-card__quantity-row">
            <div className="qty-stepper" aria-label={`ปรับจำนวน ${product.name}`}>
              <button
                type="button"
                className="qty-stepper__btn"
                onClick={() => handleStep(-1)}
                aria-label="ลดจำนวนจากเดิม"
                disabled={clampedDelta <= minDelta}
              >
                −
              </button>
              <input
                type="text"
                inputMode="numeric"
                className={`qty-stepper__input ${
                  clampedDelta > 0
                    ? 'qty-stepper__input--pos'
                    : clampedDelta < 0
                      ? 'qty-stepper__input--neg'
                      : ''
                }`}
                value={draftDelta}
                aria-label={`จำนวนที่เพิ่มหรือลด ${product.name}`}
                onFocus={(e) => {
                  e.currentTarget.select();
                }}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9+-]/g, '');
                  const signMatch = cleaned.match(/^[+-]/);
                  const sign = signMatch ? signMatch[0] : '';
                  const digits = cleaned.replace(/[+-]/g, '').replace(/^0+(?=\d)/, '');
                  if (!digits) {
                    setDraftDelta(sign);
                    return;
                  }
                  const num = Number.parseInt(`${sign}${digits}`, 10);
                  if (Number.isNaN(num)) {
                    setDraftDelta('0');
                    return;
                  }
                  const bounded = Math.max(minDelta, num);
                  setDraftDelta(bounded > 0 && sign === '+' ? `+${bounded}` : String(bounded));
                }}
                onBlur={() => {
                  setDraftDelta(formatDelta(clampedDelta));
                }}
              />
              <button
                type="button"
                className="qty-stepper__btn"
                onClick={() => handleStep(1)}
                aria-label="เพิ่มจำนวนจากเดิม"
              >
                +
              </button>
            </div>

            <button
              type="button"
              className={`qty-save-btn ${hasUnsavedQty ? 'qty-save-btn--changed' : ''}`}
              disabled={!hasUnsavedQty}
              onClick={handleSaveClick}
            >
              บันทึกยอด
            </button>
          </div>
        ) : (
          <div
            className="product-card__status-row"
            role="group"
            aria-label={`เลือกสถานะ ${product.name}`}
          >
            {STATUS_OPTIONS.map((option) => {
              const isActive = status === option;
              return (
                <button
                  key={option}
                  type="button"
                  className={`status-option-btn ${
                    isActive ? `status-option-btn--active-${option}` : ''
                  }`}
                  aria-pressed={isActive}
                  onClick={() => onChangeStatus(product.id, option)}
                >
                  {STATUS_LABELS[option]}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <SaveQuantityConfirmModal
        isOpen={confirmSaveOpen}
        product={product}
        nextQuantity={nextQuantity}
        delta={clampedDelta}
        isSubmitting={isSavingQty}
        onCancel={() => {
          if (!isSavingQty) setConfirmSaveOpen(false);
        }}
        onConfirm={() => void handleConfirmSave()}
      />
    </article>
  );
}
