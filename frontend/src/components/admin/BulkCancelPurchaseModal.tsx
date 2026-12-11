import { useEffect, useState, type FormEvent } from 'react';
import type { PurchaseListItem } from './ReceivePurchaseModal';
import './ReceivePurchaseModal.css';

interface BulkCancelPurchaseModalProps {
  isOpen: boolean;
  items: PurchaseListItem[];
  isSubmitting: boolean;
  progress: { done: number; total: number } | null;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (options: {
    removeAllRestockFromStock: boolean;
    autoRemoveZeroStockFromRequests: boolean;
  }) => Promise<void> | void;
}

export default function BulkCancelPurchaseModal({
  isOpen,
  items,
  isSubmitting,
  progress,
  errorMessage,
  onClose,
  onConfirm,
}: BulkCancelPurchaseModalProps) {
  const [removeAllRestockFromStock, setRemoveAllRestockFromStock] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setRemoveAllRestockFromStock(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || items.length === 0) return null;

  const hasRestockItems = items.some(
    (item) => item.sourceType === 'restock' && Boolean(item.product),
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    void onConfirm({
      removeAllRestockFromStock,
      autoRemoveZeroStockFromRequests: true,
    });
  };

  return (
    <div
      className="receive-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-cancel-purchase-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="receive-modal receive-modal--bulk">
        <header className="receive-modal__header">
          <div className="receive-modal__title-wrap">
            <h2 id="bulk-cancel-purchase-title">ยกเลิกรายการที่ไม่ได้ซื้อ</h2>
            <span className="receive-modal__count-badge receive-modal__count-badge--danger">
              {items.length} รายการ
            </span>
          </div>
          <button
            type="button"
            className="receive-modal__close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </header>

        <div className="receive-modal__banner receive-modal__banner--danger">
          {removeAllRestockFromStock
            ? 'ระบบจะยกเลิกคำขอที่เลือกทั้งหมด และลบสินค้าเดิมในคลังที่เลือกออกจากหน้าคลังด้วย'
            : 'ระบบจะยกเลิกคำขอสินค้าที่ไม่ได้ซื้อทั้งหมด (และลบสินค้าใหม่ยอด 0 ที่สร้างจากคำขอ) ส่วนสินค้าเดิมในคลังจะข้ามรอบนี้ไว้และกู้คืนได้'}
        </div>

        <ul className="bulk-receive-list" aria-label="รายการที่จะยกเลิก">
          {items.map((item) => (
            <li key={item.id} className="bulk-receive-item">
              <div className="bulk-receive-item__top">
                <strong>{item.productName}</strong>
                <span className="bulk-receive-item__qty-danger">
                  {item.quantityText}
                </span>
              </div>
              <div className="bulk-receive-item__meta">
                <span>{item.sourceLabel}</span>
                {item.linkedRequests && item.linkedRequests.length > 0 && (
                  <span>· ยกเลิกคำขอพนักงาน</span>
                )}
              </div>
            </li>
          ))}
        </ul>

        <form className="receive-modal__form" onSubmit={handleSubmit}>
          {hasRestockItems && (
            <label className="receive-modal__toggle receive-modal__toggle--danger">
              <input
                type="checkbox"
                checked={removeAllRestockFromStock}
                onChange={(e) => setRemoveAllRestockFromStock(e.target.checked)}
                disabled={isSubmitting}
              />
              <span>ลบสินค้าเดิมในคลังที่เลือกทั้งหมดออกด้วย</span>
            </label>
          )}

          {errorMessage && (
            <p className="receive-modal__error" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="receive-modal__actions">
            <button
              type="button"
              className="receive-modal__btn receive-modal__btn--cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              ไม่ยกเลิก
            </button>
            <button
              type="submit"
              className="receive-modal__btn receive-modal__btn--danger"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? progress
                  ? `กำลังยกเลิก ${progress.done}/${progress.total}...`
                  : 'กำลังยกเลิก...'
                : `ยืนยันยกเลิก (${items.length} รายการ)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
