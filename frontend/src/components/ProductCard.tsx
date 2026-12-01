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
}

const STATUS_OPTIONS: StockStatus[] = ['in_stock', 'low', 'out'];

export default function ProductCard({
  product,
  onSaveQuantity,
  onChangeStatus,
  onEdit,
  onOpenStatusPage,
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

  return (
    <article className={`product-card product-card--${status}`}>
      <div className="product-card__header">
        <div className="product-card__info">
          <h2 className="product-card__name">{product.name}</h2>
          <p className="product-card__meta">
            {product.trackingType === 'quantity'
              ? `ในระบบ ${product.quantity} ${product.unit} · ขั้นต่ำ ${product.minStock} · ${categoryLabel}`
              : `สถานะในระบบ: ${STATUS_LABELS[status]} · ${categoryLabel}`}
          </p>
        </div>

        <div className="product-card__side">
          <button
            type="button"
            className={`status-badge status-badge--interactive status-badge--${status}`}
            onClick={() => onOpenStatusPage(product)}
            title="แตะเพื่ออัปเดตสถานะสินค้า"
          >
            {STATUS_LABELS[status]}
          </button>

          <div className="product-card__links">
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
            <button
              type="button"
              className="product-card__link-btn"
              onClick={() => onEdit(product)}
            >
              แก้ไข
            </button>
          </div>
        </div>
      </div>

      {product.trackingType === 'quantity' ? (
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
    </article>
  );
}
