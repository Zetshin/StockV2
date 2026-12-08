import { useEffect, useState } from 'react';
import {
  getDisplayCategoryLabel,
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type StockStatus,
} from '../types/product';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
  onSaveQuantity: (productId: string, nextQuantity: number) => void;
  onChangeStatus: (productId: string, nextStatus: StockStatus) => void;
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
  const [draftQuantity, setDraftQuantity] = useState<string>(String(product.quantity));

  useEffect(() => {
    setDraftQuantity(String(product.quantity));
  }, [product.quantity, product.id]);

  const status = getProductStatus(product);
  const categoryLabel = getDisplayCategoryLabel(product);
  const parsedDraft = Math.max(0, Number.parseInt(draftQuantity || '0', 10) || 0);
  const hasUnsavedQty =
    product.trackingType === 'quantity' && parsedDraft !== product.quantity;

  const handleStep = (delta: number) => {
    const next = Math.max(0, parsedDraft + delta);
    setDraftQuantity(String(next));
  };

  const handleSaveClick = () => {
    onSaveQuantity(product.id, parsedDraft);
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
          <p className="product-card__meta">
            {product.trackingType === 'quantity'
              ? `ในระบบ ${product.quantity} ${product.unit} · ขั้นต่ำ ${product.minStock} · ${categoryLabel}`
              : `สถานะในระบบ: ${STATUS_LABELS[status]} · ${categoryLabel}`}
          </p>
        </div>

        <div className="product-card__side">
          {isHidden ? (
            <span className="status-badge status-badge--hidden">ซ่อนอยู่</span>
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
            นำกลับมาแสดงในรายการ
          </button>
        ) : product.trackingType === 'quantity' ? (
          <div className="product-card__quantity-row">
            <div className="qty-stepper" aria-label={`ปรับจำนวน ${product.name}`}>
              <button
                type="button"
                className="qty-stepper__btn"
                onClick={() => handleStep(-1)}
                aria-label="ลดจำนวน"
                disabled={parsedDraft <= 0}
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                className="qty-stepper__input"
                value={draftQuantity}
                aria-label={`จำนวน ${product.name}`}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^0-9]/g, '');
                  setDraftQuantity(digits);
                }}
                onBlur={() => {
                  setDraftQuantity(String(parsedDraft));
                }}
              />
              <button
                type="button"
                className="qty-stepper__btn"
                onClick={() => handleStep(1)}
                aria-label="เพิ่มจำนวน"
              >
                +
              </button>
            </div>

            <button
              type="button"
              className={`qty-save-btn ${hasUnsavedQty ? 'qty-save-btn--changed' : ''}`}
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
    </article>
  );
}
