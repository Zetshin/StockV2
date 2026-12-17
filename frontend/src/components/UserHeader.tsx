import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import siamItLogo from '../assets/siamit-logo.png';
import { useAuth } from '../context/AuthContext';
import {
  fetchNotifications,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  type AppNotification,
} from '../services/notificationService';
import { useRealtimeSync } from '../services/realtimeService';
import type { Product } from '../types/product';
import LogoutConfirmModal from './LogoutConfirmModal';
import NotificationPopover from './NotificationPopover';
import ProfileMenu from './ProfileMenu';
import ThemeToggleButton from './ThemeToggleButton';
import './UserHeader.css';

interface UserHeaderProps {
  urgentItems?: Product[];
  badgeCount?: number;
  onSelectNotification?: (product: Product) => void;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

function HamburgerIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export default function UserHeader({
  urgentItems = [],
  badgeCount = 0,
  onSelectNotification,
  sidebarOpen = true,
  onToggleSidebar,
}: UserHeaderProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const headerRef = useRef<HTMLElement | null>(null);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const list = await fetchNotifications();
      setNotifications(list);
    } catch {
      // Ignore transient notification fetch errors
    }
  }, [user]);

  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

  useRealtimeSync(['notifications'], () => {
    void refreshNotifications();
  });

  const unreadNotifCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  );
  const effectiveBadgeCount = unreadNotifCount > 0 ? unreadNotifCount : badgeCount;

  const handleSelectAppNotification = async (notif: AppNotification) => {
    if (!notif.isRead) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item)),
      );
      void markNotificationReadApi(notif.id).catch(() => {
        void refreshNotifications();
      });
    }
    if (
      notif.type === 'REQUEST_APPROVED' ||
      notif.type === 'REQUEST_REJECTED' ||
      notif.type === 'REQUEST_SUBMITTED'
    ) {
      navigate('/user/requests');
      return;
    }
    if (notif.referenceId) {
      navigate(
        user?.role === 'user'
          ? '/user/products'
          : `/user/products/${notif.referenceId}/status`,
      );
      return;
    }
    navigate('/user/products');
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    void markAllNotificationsReadApi().catch(() => {
      void refreshNotifications();
    });
  };

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [notifOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = user?.name || user?.username || 'Donut';

  return (
    <>
      <header className="webapp-header" ref={headerRef}>
        <div className="webapp-header__inner">
          {/* Desktop Hamburger + Brand (Brand hides while left sidebar is open) */}
          <div className="webapp-header__left">
            <button
              type="button"
              className="webapp-header__hamburger"
              data-tour="header-hamburger"
              onClick={() => onToggleSidebar?.()}
              aria-label={sidebarOpen ? 'ซ่อนเมนูด้านข้าง' : 'แสดงเมนูด้านข้าง'}
              aria-expanded={sidebarOpen}
            >
              <HamburgerIcon />
            </button>

            <Link to="/user/products" className="webapp-header__brand">
              <img
                src={siamItLogo}
                alt="SiamIT"
                className="webapp-header__logo"
                width={58}
                height={28}
              />
              <span className="webapp-header__brand-name">SiamIT Stock</span>
            </Link>
          </div>

          {/* Profile & Utility Actions */}
          <div className="webapp-header__right" data-tour="header-profile-theme">
            <ProfileMenu
              align="responsive"
              onRequestLogout={() => setLogoutConfirmOpen(true)}
            />

            <div className="user-header__actions">
              <ThemeToggleButton variant="icon" />
              <button
                type="button"
                className="user-header__icon-btn user-header__bell-btn"
                data-tour="header-bell"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="การแจ้งเตือนสินค้า"
                aria-expanded={notifOpen}
              >
                <BellIcon />
                {effectiveBadgeCount > 0 && (
                  <span
                    className="user-header__badge"
                    aria-label={`${effectiveBadgeCount} การแจ้งเตือน`}
                  >
                    {effectiveBadgeCount > 99 ? '99+' : effectiveBadgeCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <NotificationPopover
            isOpen={notifOpen}
            items={urgentItems}
            notifications={notifications}
            onSelectItem={(product) => onSelectNotification?.(product)}
            onSelectAppNotification={(notif) => void handleSelectAppNotification(notif)}
            onMarkAllRead={handleMarkAllRead}
            onClose={() => setNotifOpen(false)}
          />
        </div>
      </header>

      <LogoutConfirmModal
        isOpen={logoutConfirmOpen}
        userName={displayName}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          handleLogout();
        }}
      />
    </>
  );
}
