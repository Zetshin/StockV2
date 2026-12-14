import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { STATUS_LABELS, type Product, type StockStatus } from '../types/product';
import './SaveQuantityConfirmModal.css';

interface SaveQuantityConfirmModalProps {
  isOpen: boolean;
  product: Product;
  nextQuantity: number;
  delta: number;
  isSubmitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

function ClipboardCheckIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  );
}

function getPreviewStatus(nextQuantity: number, minStock: number): StockStatus {
  if (nextQuantity <= 0) return 'out';
  if (nextQuantity <= minStock) return 'low';
  return 'in_stock';
}

export default function SaveQuantityConfirmModal({
  isOpen,
  product,
  nextQuantity,
  delta,
  isSubmitting = false,
  onCancel,
  onConfirm,
}: SaveQuantityConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onCancel();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onCancel]);

  if (!isOpen) return null;

  const isPositive = delta > 0;
  const deltaText = isPositive ? `+${delta}` : String(delta);
  const nextStatus = getPreviewStatus(nextQuantity, product.minStock);

  return createPortal(
    <div
      className="save-qty-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-qty-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onCancel();
      }}
    >
      <div className="save-qty-modal">
        <div
          className={`save-qty-modal__icon ${
            isPositive
              ? 'save-qty-modal__icon--pos'
              : 'save-qty-modal__icon--neg'
          }`}
          aria-hidden="true"
        >
          <ClipboardCheckIcon />
        </div>

        <h2 id="save-qty-confirm-title" className="save-qty-modal__title">
          ยืนยันการบันทึกยอด
        </h2>
        <p className="save-qty-modal__product">{product.name}</p>

        <div className="save-qty-modal__summary">
          <div className="save-qty-modal__flow">
            <div className="save-qty-modal__col">
              <span className="save-qty-modal__col-label">ยอดเดิม</span>
              <strong className="save-qty-modal__col-val">
                {product.quantity} {product.unit}
              </strong>
            </div>

            <span className="save-qty-modal__arrow" aria-hidden="true">
              →
            </span>

            <div className="save-qty-modal__col">
              <span className="save-qty-modal__col-label">ยอดใหม่</span>
              <strong className="save-qty-modal__col-val save-qty-modal__col-val--next">
                {nextQuantity} {product.unit}
              </strong>
            </div>
          </div>

          <div className="save-qty-modal__badges">
            <span
              className={`save-qty-modal__delta ${
                isPositive
                  ? 'save-qty-modal__delta--pos'
                  : 'save-qty-modal__delta--neg'
              }`}
            >
              {isPositive ? 'เพิ่ม' : 'ลด'} {deltaText} {product.unit}
            </span>
            <span className={`status-badge status-badge--${nextStatus}`}>
              {STATUS_LABELS[nextStatus]}
            </span>
          </div>
        </div>

        <div className="save-qty-modal__actions">
          <button
            type="button"
            className="save-qty-modal__btn save-qty-modal__btn--cancel"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="save-qty-modal__btn save-qty-modal__btn--confirm"
            onClick={onConfirm}
            disabled={isSubmitting}
            autoFocus
          >
            {isSubmitting ? 'กำลังบันทึก...' : 'ยืนยันบันทึกยอด'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
