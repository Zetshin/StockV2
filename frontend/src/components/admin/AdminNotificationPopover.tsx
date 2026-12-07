import {
  getNotificationBadge,
  type AppNotification,
} from '../../services/notificationService';

interface AdminNotificationPopoverProps {
  isOpen: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  onSelect: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
}

export default function AdminNotificationPopover({
  isOpen,
  notifications,
  unreadCount,
  onSelect,
  onMarkAllRead,
  onClose,
}: AdminNotificationPopoverProps) {
  if (!isOpen) return null;

  return (
    <div className="admin-notif-popover" role="region" aria-label="การแจ้งเตือน">
      <div className="admin-notif-popover__header">
        <span>
          การแจ้งเตือน
          {unreadCount > 0 ? ` (ยังไม่อ่าน ${unreadCount})` : ''}
        </span>
        <div className="admin-notif-popover__header-actions">
          {unreadCount > 0 && (
            <button
              type="button"
              className="admin-notif-popover__mark-all"
              onClick={onMarkAllRead}
            >
              อ่านทั้งหมด
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดการแจ้งเตือน"
          >
            ✕
          </button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <p className="admin-notif-popover__empty">ยังไม่มีการแจ้งเตือนในขณะนี้</p>
      ) : (
        <ul className="admin-notif-popover__list">
          {notifications.map((notif) => {
            const badge = getNotificationBadge(notif.type);
            return (
              <li key={notif.id}>
                <button
                  type="button"
                  className={!notif.isRead ? 'admin-notif-popover__item--unread' : ''}
                  onClick={() => onSelect(notif)}
                >
                  <div className="admin-notif-popover__info">
                    <div className="admin-notif-popover__title-row">
                      {!notif.isRead && (
                        <span
                          className="admin-notif-popover__unread-dot"
                          aria-label="ยังไม่ได้อ่าน"
                        />
                      )}
                      <strong>{notif.title}</strong>
                    </div>
                    <span>{notif.message}</span>
                    <span className="admin-notif-popover__time">
                      {notif.createdAtLabel}
                    </span>
                  </div>
                  <span
                    className={`admin-notif-popover__pill admin-notif-popover__pill--${badge.tone}`}
                  >
                    {badge.label}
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
