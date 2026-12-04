import { getProductStatus, STATUS_LABELS, type Product } from '../types/product';
import './NotificationPopover.css';

interface NotificationPopoverProps {
  isOpen: boolean;
  items: Product[];
  onSelectItem: (product: Product) => void;
  onClose: () => void;
}

export default function NotificationPopover({
  isOpen,
  items,
  onSelectItem,
  onClose,
}: NotificationPopoverProps) {
  if (!isOpen) return null;

  return (
    <div className="notif-popover" role="region" aria-label="การแจ้งเตือนสินค้า">
      <div className="notif-popover__header">
        <span>แจ้งเตือนสต๊อกสินค้า ({items.length})</span>
        <button
          type="button"
          className="notif-popover__close"
          onClick={onClose}
          aria-label="ปิดการแจ้งเตือน"
        >
          ✕
        </button>
      </div>

      {items.length === 0 ? (
        <p className="notif-popover__empty">สินค้าทุกรายการยังมีเพียงพอ</p>
      ) : (
        <ul className="notif-popover__list">
          {items.map((item) => {
            const status = getProductStatus(item);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="notif-popover__item"
                  onClick={() => {
                    onSelectItem(item);
                    onClose();
                  }}
                >
                  <div className="notif-popover__item-text">
                    <strong>{item.name}</strong>
                    <span>
                      {item.trackingType === 'quantity'
                        ? `คงเหลือ ${item.quantity} ${item.unit}`
                        : `สถานะ: ${STATUS_LABELS[status]}`}
                    </span>
                  </div>
                  <span className={`status-badge status-badge--${status}`}>
                    {STATUS_LABELS[status]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
