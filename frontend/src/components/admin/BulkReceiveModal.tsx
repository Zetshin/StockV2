import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { STATUS_LABELS } from '../../types/product';
import type { PurchaseListItem } from './ReceivePurchaseModal';
import './ReceivePurchaseModal.css';

interface BulkReceiveModalProps {
  isOpen: boolean;
  items: PurchaseListItem[];
  /** 'all' when opened from "รับเข้าคลังทั้งหมด", 'selected' when opened from "รับเข้าที่เลือก" */
  mode?: 'all' | 'selected';
  isSubmitting: boolean;
  progress: { done: number; total: number } | null;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (
    selectedItems: PurchaseListItem[],
    sharedNote: string,
  ) => Promise<void> | void;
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
  mode = 'all',
  isSubmitting,
  progress,
  errorMessage,
  onClose,
  onConfirm,
}: BulkReceiveModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sharedNote, setSharedNote] = useState('รับเข้าคลังทั้งหมดจากรายการซื้อ');

  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds(items.map((item) => item.id));
    setSharedNote(
      mode === 'selected'
        ? 'รับเข้าคลังจากรายการที่เลือก'
        : 'รับเข้าคลังทั้งหมดจากรายการซื้อ',
    );
    // Reset only when modal opens or mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode]);

  // Keep selectedIds synced if items shrink after partial retry
  useEffect(() => {
    if (!isOpen) return;
    const validIds = new Set(items.map((item) => item.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [isOpen, items]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  if (!isOpen || items.length === 0) return null;

  const allSelected = selectedItems.length === items.length;

  const handleToggleItem = (itemId: string) => {
    if (isSubmitting) return;
    setSelectedIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId],
    );
  };

  const handleToggleAll = () => {
    if (isSubmitting) return;
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((item) => item.id));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting || selectedItems.length === 0) return;
    void onConfirm(selectedItems, sharedNote.trim());
  };

  const isReceivingAll = mode === 'all' && allSelected;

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
            <h2 id="bulk-receive-title">
              {mode === 'selected' ? 'รับสินค้าเข้าคลังตามที่เลือก' : 'รับสินค้าเข้าคลัง'}
            </h2>
            <span className="receive-modal__count-badge">
              {selectedItems.length}/{items.length} รายการ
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
          ติ๊กเลือกรายการที่ต้องการรับเข้าคลังด้านล่าง ระบบจะอัปเดตสต๊อกตามจำนวนที่แนะนำ/ขอซื้อ
          และปิดสถานะคำขอพนักงานที่ผูกไว้เป็น <strong>จัดซื้อแล้ว</strong> อัตโนมัติ
        </div>

        <div className="bulk-receive-select-strip">
          <button
            type="button"
            className="bulk-receive-select-strip__toggle"
            onClick={handleToggleAll}
            disabled={isSubmitting}
          >
            <span
              className={`multi-select-checkbox multi-select-checkbox--green ${
                allSelected ? 'multi-select-checkbox--checked' : ''
              }`}
              aria-hidden="true"
            >
              {allSelected ? '✓' : ''}
            </span>
            <span>{allSelected ? 'ยกเลิกเลือกทั้งหมด' : `เลือกทั้งหมด (${items.length})`}</span>
          </button>
          <span className="bulk-receive-select-strip__count">
            เลือกแล้ว {selectedItems.length} รายการ
          </span>
        </div>

        <ul className="bulk-receive-list" aria-label="รายการที่จะรับเข้าคลัง">
          {items.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            const closesRequest =
              item.sourceType === 'request' ||
              Boolean(item.linkedRequests && item.linkedRequests.length > 0);
            return (
              <li
                key={item.id}
                className={`bulk-receive-item bulk-receive-item--selectable ${
                  isChecked
                    ? 'bulk-receive-item--checked'
                    : 'bulk-receive-item--unchecked'
                }`}
                onClick={() => handleToggleItem(item.id)}
              >
                <button
                  type="button"
                  className={`multi-select-checkbox multi-select-checkbox--green ${
                    isChecked ? 'multi-select-checkbox--checked' : ''
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleItem(item.id);
                  }}
                  disabled={isSubmitting}
                  aria-pressed={isChecked}
                  aria-label={`เลือกรับเข้าคลัง ${item.productName}`}
                >
                  {isChecked ? '✓' : ''}
                </button>

                <div className="bulk-receive-item__content">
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
              placeholder="เช่น รับเข้าคลังจากรายการซื้อ"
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
              disabled={isSubmitting || selectedItems.length === 0}
            >
              {isSubmitting
                ? progress
                  ? `กำลังบันทึก ${progress.done}/${progress.total}...`
                  : 'กำลังบันทึก...'
                : selectedItems.length === 0
                  ? 'กรุณาเลือกรายการ'
                  : isReceivingAll
                    ? `✓ รับเข้าคลังทั้งหมด (${selectedItems.length})`
                    : `✓ รับเข้าคลังที่เลือก (${selectedItems.length})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
