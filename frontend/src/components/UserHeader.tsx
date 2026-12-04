import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import siamItLogo from '../assets/siamit-logo.png';
import { useAuth } from '../context/AuthContext';
import type { Product } from '../types/product';
import NotificationPopover from './NotificationPopover';
import LogoutConfirmModal from './LogoutConfirmModal';
import UserSidebar from './UserSidebar';
import './UserHeader.css';

interface UserHeaderProps {
  urgentItems?: Product[];
  badgeCount?: number;
  onSelectNotification?: (product: Product) => void;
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

function DefaultAvatar() {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="20" fill="#EDF2E8" />
      <path
        d="M9 37C10.5 31.2 14.8 28.5 20 28.5C25.2 28.5 29.5 31.2 31 37H9Z"
        fill="#23532F"
      />
      <path d="M16.5 28.8L20 33L23.5 28.8" fill="#183D22" />
      <rect x="17.5" y="24.5" width="5" height="4.5" rx="2" fill="#F2C6A0" />
      <circle cx="20" cy="19" r="6.8" fill="#F6D1AE" />
      <circle cx="17.8" cy="18.6" r="0.9" fill="#1F2937" />
      <circle cx="22.2" cy="18.6" r="0.9" fill="#1F2937" />
      <path
        d="M18 21.6C18.6 22.3 21.4 22.3 22 21.6"
        stroke="#8B5A3C"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M12.5 16.2C12.8 11.4 16 9 20 9C24 9 27.2 11.4 27.5 16.2H12.5Z"
        fill="#2B6137"
      />
      <path
        d="M12 15.8C15.5 14.5 24.5 14.5 28.2 16.2C26.2 17.1 14 17.1 12 15.8Z"
        fill="#1D4727"
      />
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

function LogoutIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function UserHeader({
  urgentItems = [],
  badgeCount = 0,
  onSelectNotification,
}: UserHeaderProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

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
          {/* Desktop Hamburger + Brand */}
          <div className="webapp-header__left">
            <button
              type="button"
              className="webapp-header__hamburger"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="เปิดเมนูด้านข้าง"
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
          <div className="webapp-header__right">
            <div className="user-header__profile">
              <div className="user-header__avatar">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={displayName} />
                ) : (
                  <DefaultAvatar />
                )}
              </div>
              <span className="user-header__greeting">สวัสดี {displayName}</span>
            </div>

            <div className="user-header__actions">
              <button
                type="button"
                className="user-header__icon-btn user-header__bell-btn"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="การแจ้งเตือนสินค้า"
                aria-expanded={notifOpen}
              >
                <BellIcon />
                {badgeCount > 0 && (
                  <span
                    className="user-header__badge"
                    aria-label={`${badgeCount} รายการเร่งด่วน`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className="user-header__icon-btn user-header__logout-btn"
                onClick={() => setLogoutConfirmOpen(true)}
                aria-label="ออกจากระบบ"
                title="ออกจากระบบ"
              >
                <LogoutIcon />
              </button>
            </div>
          </div>

          <NotificationPopover
            isOpen={notifOpen}
            items={urgentItems}
            onSelectItem={(product) => onSelectNotification?.(product)}
            onClose={() => setNotifOpen(false)}
          />
        </div>
      </header>

      <UserSidebar
        isOpen={sidebarOpen}
        user={user}
        onClose={() => setSidebarOpen(false)}
      />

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
