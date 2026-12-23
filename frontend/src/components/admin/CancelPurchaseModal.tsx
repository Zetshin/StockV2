import { useEffect, useState, type FormEvent } from 'react';
import { getProductStatus } from '../../types/product';
import type { PurchaseListItem } from './ReceivePurchaseModal';
import './ReceivePurchaseModal.css';

interface CancelPurchaseModalProps {
  item: PurchaseListItem | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (options: { removeProductFromStock: boolean }) => Promise<void> | void;
}

export default function CancelPurchaseModal({
  item,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: CancelPurchaseModalProps) {
  const [removeProductFromStock, setRemoveProductFromStock] = useState(false);

  useEffect(() => {
    if (!item) return;
    // Default checked when this is a brand-new 0-stock product created from a linked request or added from Receive page
    const isZeroStockFromRequest =
      item.sourceType === 'restock' &&
      Boolean(item.product) &&
      (Boolean(item.linkedRequests && item.linkedRequests.length > 0) ||
        Boolean(item.isAddedFromReceive)) &&
      (item.product!.trackingType === 'quantity'
        ? item.product!.quantity === 0
        : getProductStatus(item.product!) === 'out');
    setRemoveProductFromStock(isZeroStockFromRequest);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [item, isSubmitting, onClose]);

  if (!item) return null;

  const isRestock = item.sourceType === 'restock' && Boolean(item.product);
  const hasLinkedRequests = Boolean(
    item.linkedRequests && item.linkedRequests.length > 0,
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    void onConfirm({ removeProductFromStock: isRestock && removeProductFromStock });
  };

  return (
    <div
      className="receive-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-purchase-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="receive-modal">
        <header className="receive-modal__header">
          <div className="receive-modal__title-wrap">
            <h2 id="cancel-purchase-title">ยกเลิกรายการที่ไม่ได้ซื้อ</h2>
            <span
              className={`receive-modal__source-badge receive-modal__source-badge--${item.sourceType}`}
            >
              {item.sourceLabel}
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

        <div className="receive-modal__summary">
          <div className="receive-modal__summary-top">
            <strong>{item.productName}</strong>
            <span className="receive-modal__summary-qty">{item.quantityText}</span>
          </div>
          <p className="receive-modal__summary-sub">{item.subDetail}</p>
        </div>

        <form className="receive-modal__form" onSubmit={handleSubmit}>
          {item.sourceType === 'request' ? (
            <div className="receive-modal__banner receive-modal__banner--danger">
              ระบบจะยกเลิกคำขอสินค้านี้ (เนื่องจากไม่ได้จัดซื้อในรอบนี้)
              และนำออกจากรายการรอรับเข้าคลังพร้อมแจ้งผู้ขอสินค้า
            </div>
          ) : (
            <>
              <div
                className={`receive-modal__banner ${
                  removeProductFromStock
                    ? 'receive-modal__banner--danger'
                    : 'receive-modal__banner--muted'
                }`}
              >
                {removeProductFromStock ? (
                  <>
                    ระบบจะ{hasLinkedRequests ? 'ยกเลิกคำขอสินค้าที่ผูกไว้และ' : ''}
                    <strong>ลบสินค้านี้ออกจากหน้าคลัง</strong> พร้อมบันทึกประวัติการยกเลิก
                  </>
                ) : (
                  <>
                    ระบบจะ{hasLinkedRequests ? 'ยกเลิกคำขอสินค้าที่ผูกไว้และ' : ''}
                    <strong>นำรายการนี้ออกจากลิสต์รับเข้าคลังรอบนี้</strong>{' '}
                    (สินค้าเดิมในหน้าคลังยังคงอยู่ และสามารถกู้คืนกลับมาในรายการซื้อได้)
                  </>
                )}
              </div>

              <label className="receive-modal__toggle receive-modal__toggle--danger">
                <input
                  type="checkbox"
                  checked={removeProductFromStock}
                  onChange={(e) => setRemoveProductFromStock(e.target.checked)}
                />
                <span>
                  ยกเลิก/ลบสินค้า "{item.productName}" ออกจากหน้าคลังด้วย
                </span>
              </label>
            </>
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
              {isSubmitting ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิกรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
