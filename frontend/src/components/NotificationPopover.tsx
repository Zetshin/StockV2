import {
  getNotificationBadge,
  type AppNotification,
} from '../services/notificationService';
import { getProductStatus, STATUS_LABELS, type Product } from '../types/product';
import './NotificationPopover.css';

interface NotificationPopoverProps {
  isOpen: boolean;
  items: Product[];
  notifications?: AppNotification[];
  onSelectItem: (product: Product) => void;
  onSelectAppNotification?: (notification: AppNotification) => void;
  onMarkAllRead?: () => void;
  onClose: () => void;
}

export default function NotificationPopover({
  isOpen,
  items,
  notifications = [],
  onSelectItem,
  onSelectAppNotification,
  onMarkAllRead,
  onClose,
}: NotificationPopoverProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const hasAny = notifications.length > 0 || items.length > 0;

  return (
    <div className="notif-popover" role="region" aria-label="การแจ้งเตือน">
      <div className="notif-popover__header">
        <span>
          การแจ้งเตือน
          {unreadCount > 0 ? ` (ยังไม่อ่าน ${unreadCount})` : ''}
        </span>
        <div className="notif-popover__header-actions">
          {unreadCount > 0 && onMarkAllRead && (
            <button
              type="button"
              className="notif-popover__mark-all"
              onClick={onMarkAllRead}
            >
              อ่านทั้งหมด
            </button>
          )}
          <button
            type="button"
            className="notif-popover__close"
            onClick={onClose}
            aria-label="ปิดการแจ้งเตือน"
          >
            ✕
          </button>
        </div>
      </div>

      {!hasAny ? (
        <p className="notif-popover__empty">ยังไม่มีการแจ้งเตือนในขณะนี้</p>
      ) : (
        <div className="notif-popover__scroll">
          {notifications.length > 0 && (
            <div className="notif-popover__section">
              <div className="notif-popover__section-title">
                แจ้งเตือนล่าสุด ({notifications.length})
              </div>
              <ul className="notif-popover__list">
                {notifications.map((notif) => {
                  const badge = getNotificationBadge(notif.type);
                  return (
                    <li key={notif.id}>
                      <button
                        type="button"
                        className={`notif-popover__item ${
                          !notif.isRead ? 'notif-popover__item--unread' : ''
                        }`}
                        onClick={() => {
                          onSelectAppNotification?.(notif);
                          onClose();
                        }}
                      >
                        <div className="notif-popover__item-text">
                          <div className="notif-popover__title-row">
                            {!notif.isRead && (
                              <span
                                className="notif-popover__unread-dot"
                                aria-label="ยังไม่ได้อ่าน"
                              />
                            )}
                            <strong>{notif.title}</strong>
                          </div>
                          <span>{notif.message}</span>
                          <span className="notif-popover__time">
                            {notif.createdAtLabel}
                          </span>
                        </div>
                        <span
                          className={`notif-type-pill notif-type-pill--${badge.tone}`}
                        >
                          {badge.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {items.length > 0 && (
            <div className="notif-popover__section">
              <div className="notif-popover__section-title">
                สต๊อกต้องเติม ({items.length})
              </div>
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
