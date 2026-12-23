import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  getDisplayCategoryLabel,
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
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
  compact?: boolean;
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

function ZoomInIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

function CategoryFallbackIcon({ category }: { category: ProductCategory }) {
  if (category === 'drink') {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
        <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
        <line x1="6" y1="2" x2="6" y2="4" />
        <line x1="10" y1="2" x2="10" y2="4" />
        <line x1="14" y1="2" x2="14" y2="4" />
      </svg>
    );
  }
  if (category === 'snack') {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
        <path d="M8.5 8.5v.01" />
        <path d="M16 15.5v.01" />
        <path d="M12 12v.01" />
        <path d="M11 17v.01" />
        <path d="M7 14v.01" />
      </svg>
    );
  }
  if (category === 'food') {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
        <path d="M7 2v20" />
        <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
      </svg>
    );
  }
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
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
  compact = false,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onRestore,
}: ProductCardProps) {
  const [draftDelta, setDraftDelta] = useState<string>('0');
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [isSavingQty, setIsSavingQty] = useState(false);
  const [previewImageOpen, setPreviewImageOpen] = useState(false);

  useEffect(() => {
    setDraftDelta('0');
    setConfirmSaveOpen(false);
    setPreviewImageOpen(false);
  }, [product.quantity, product.id]);

  useEffect(() => {
    if (!previewImageOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewImageOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [previewImageOpen]);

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
        compact ? 'product-card--compact' : ''
      } ${compact && readOnly ? 'product-card--compact-readonly' : ''} ${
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

        {product.imageUrl ? (
          <button
            type="button"
            className="product-card__thumb product-card__thumb--photo"
            onClick={() => setPreviewImageOpen(true)}
            aria-label={`ดูรูปสินค้า ${product.name}`}
            title="แตะเพื่อดูรูปขนาดใหญ่"
          >
            <img
              src={product.imageUrl}
              alt={product.name}
              className="product-card__thumb-img"
              loading="lazy"
            />
            <span className="product-card__thumb-zoom" aria-hidden="true">
              <ZoomInIcon />
            </span>
          </button>
        ) : (
          <div
            className={`product-card__thumb product-card__thumb--empty product-card__thumb--cat-${product.category}`}
            aria-hidden="true"
          >
            <CategoryFallbackIcon category={product.category} />
          </div>
        )}

        <div className="product-card__header-main">
          <div className="product-card__title-row">
            <h2 className="product-card__name">{product.name}</h2>

            <div className="product-card__side">
              {isHidden ? (
                <span className="status-badge status-badge--hidden">
                  <span className="status-badge__dot status-badge__dot--hidden" aria-hidden="true" />
                  <span>ไม่ใช้งาน</span>
                </span>
              ) : readOnly ? (
                <span className={`status-badge status-badge--${status}`}>
                  <span className={`status-badge__dot status-badge__dot--${status}`} aria-hidden="true" />
                  <span>{STATUS_LABELS[status]}</span>
                </span>
              ) : (
                <button
                  type="button"
                  className={`status-badge status-badge--interactive status-badge--${status}`}
                  onClick={() => onOpenStatusPage(product)}
                  title="แตะเพื่ออัปเดตสถานะสินค้า"
                >
                  <span className={`status-badge__dot status-badge__dot--${status}`} aria-hidden="true" />
                  <span>{STATUS_LABELS[status]}</span>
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
      </div>

      {!(compact && readOnly) && (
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
      )}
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

      {previewImageOpen &&
        product.imageUrl &&
        createPortal(
          <div
            className="product-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`รูปสินค้า ${product.name}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setPreviewImageOpen(false);
            }}
          >
            <div className="product-lightbox">
              <div className="product-lightbox__header">
                <div className="product-lightbox__title-block">
                  <h3>{product.name}</h3>
                  <span>
                    {categoryLabel} ·{' '}
                    {product.trackingType === 'quantity'
                      ? `คงเหลือ ${product.quantity} ${product.unit}`
                      : STATUS_LABELS[status]}
                  </span>
                </div>
                <button
                  type="button"
                  className="product-lightbox__close"
                  onClick={() => setPreviewImageOpen(false)}
                  aria-label="ปิดรูปภาพ"
                >
                  ✕
                </button>
              </div>
              <div className="product-lightbox__frame">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="product-lightbox__img"
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </article>
  );
}
