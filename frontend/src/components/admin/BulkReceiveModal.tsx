import { useEffect, useState, type FormEvent } from 'react';
import { STATUS_LABELS } from '../../types/product';
import type { PurchaseListItem } from './ReceivePurchaseModal';
import './ReceivePurchaseModal.css';

interface BulkReceiveModalProps {
  isOpen: boolean;
  items: PurchaseListItem[];
  isSubmitting: boolean;
  progress: { done: number; total: number } | null;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (sharedNote: string) => Promise<void> | void;
}

function describeBulkAction(item: PurchaseListItem): string {
  const existing = item.sourceType === 'restock' ? item.product : item.matchedProduct;
  const addQty = Math.max(1, item.suggestedQuantity || 1);

  if (existing) {
    if (existing.trackingType === 'quantity') {
      const next = Number((existing.quantity + addQty).toFixed(2));
      return `${existing.quantity} → ${next} ${existing.unit} (+${addQty})`;
    }
    return `เปลี่ยนสถานะ → ${STATUS_LABELS.in_stock}`;
  }

  return `เพิ่มสินค้าใหม่ ${addQty} ${item.unit}`;
}

export default function BulkReceiveModal({
  isOpen,
  items,
  isSubmitting,
  progress,
  errorMessage,
  onClose,
  onConfirm,
}: BulkReceiveModalProps) {
  const [sharedNote, setSharedNote] = useState('รับเข้าคลังทั้งหมดจากรายการซื้อ');

  useEffect(() => {
    if (!isOpen) return;
    setSharedNote('รับเข้าคลังทั้งหมดจากรายการซื้อ');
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    void onConfirm(sharedNote.trim());
  };

  return (
    <div
      className="receive-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-receive-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="receive-modal receive-modal--bulk">
        <header className="receive-modal__header">
          <div className="receive-modal__title-wrap">
            <h2 id="bulk-receive-title">รับสินค้าเข้าคลังทั้งหมด</h2>
            <span className="receive-modal__count-badge">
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

        <div className="receive-modal__banner receive-modal__banner--existing">
          ระบบจะรับสินค้าทุกรายการด้านล่างเข้าคลังตามจำนวนที่แนะนำ/ขอซื้อ
          และปิดสถานะคำขอพนักงานที่ผูกไว้เป็น <strong>จัดซื้อแล้ว</strong> อัตโนมัติ
        </div>

        <ul className="bulk-receive-list" aria-label="รายการที่จะรับเข้าคลังทั้งหมด">
          {items.map((item) => {
            const closesRequest =
              item.sourceType === 'request' ||
              Boolean(item.linkedRequests && item.linkedRequests.length > 0);
            return (
              <li key={item.id} className="bulk-receive-item">
                <div className="bulk-receive-item__top">
                  <strong>{item.productName}</strong>
                  <span className="bulk-receive-item__delta">
                    {describeBulkAction(item)}
                  </span>
                </div>
                <div className="bulk-receive-item__meta">
                  <span>{item.sourceLabel}</span>
                  {closesRequest && <span>· ปิดคำขอจัดซื้อ</span>}
                </div>
              </li>
            );
          })}
        </ul>

        <form className="receive-modal__form" onSubmit={handleSubmit}>
          <div className="receive-field">
            <label htmlFor="bulk-rcv-note">หมายเหตุรวม (บันทึกในประวัติ)</label>
            <input
              id="bulk-rcv-note"
              type="text"
              value={sharedNote}
              onChange={(e) => setSharedNote(e.target.value)}
              placeholder="เช่น รับเข้าคลังทั้งหมดจากรายการซื้อ"
              maxLength={250}
              disabled={isSubmitting}
            />
          </div>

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
              ยกเลิก
            </button>
            <button
              type="submit"
              className="receive-modal__btn receive-modal__btn--confirm"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? progress
                  ? `กำลังบันทึก ${progress.done}/${progress.total}...`
                  : 'กำลังบันทึก...'
                : `✓ รับเข้าคลังทั้งหมด (${items.length})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
