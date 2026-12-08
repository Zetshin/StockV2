import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import siamItLogo from '../assets/siamit-logo.png';
import type { AuthUser } from '../types/auth';
import './UserSidebar.css';

interface UserSidebarProps {
  isOpen: boolean;
  user: AuthUser | null;
  onClose: () => void;
}

function BoxIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  );
}

function RequestIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </svg>
  );
}

function ReceiveIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m8 11 4 4 4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export default function UserSidebar({
  isOpen,
  user,
  onClose,
}: UserSidebarProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const displayName = user?.name || user?.username || 'Donut';
  const roleLabel =
    user?.role === 'admin'
      ? 'ผู้ดูแลระบบ'
      : user?.role === 'staff'
        ? 'พนักงานรับมอบหมาย'
        : 'พนักงาน';

  return (
    <div
      className={`pc-sidebar-layer ${isOpen ? 'pc-sidebar-layer--open' : ''}`}
      aria-hidden={!isOpen}
    >
      <div className="pc-sidebar-backdrop" onClick={onClose} />

      <aside className="pc-sidebar" aria-label="แถบเมนูด้านข้าง">
        <div className="pc-sidebar__header">
          <div className="pc-sidebar__brand">
            <img
              src={siamItLogo}
              alt="SiamIT"
              className="pc-sidebar__logo"
              width={52}
              height={26}
            />
            <div className="pc-sidebar__brand-text">
              <span className="pc-sidebar__brand-name">SiamIT Stock</span>
              <span className="pc-sidebar__brand-sub">ระบบจัดการคลังสินค้า</span>
            </div>
          </div>

          <button
            type="button"
            className="pc-sidebar__close-btn"
            onClick={onClose}
            aria-label="ปิดเมนูด้านข้าง"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="pc-sidebar__section-label">เมนูหลัก</div>

        <nav className="pc-sidebar__nav">
          <NavLink
            to="/user/products"
            onClick={onClose}
            className={({ isActive }) =>
              `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
            }
          >
            <BoxIcon />
            <span>สินค้า</span>
          </NavLink>

          {(user?.role === 'staff' || user?.role === 'admin') && (
            <NavLink
              to="/user/receive"
              onClick={onClose}
              className={({ isActive }) =>
                `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
              }
            >
              <ReceiveIcon />
              <span>รับเข้าคลัง</span>
            </NavLink>
          )}

          <NavLink
            to="/user/requests"
            onClick={onClose}
            className={({ isActive }) =>
              `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
            }
          >
            <RequestIcon />
            <span>คำขอสินค้า</span>
          </NavLink>

          <NavLink
            to="/user/history"
            onClick={onClose}
            className={({ isActive }) =>
              `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
            }
          >
            <HistoryIcon />
            <span>ประวัติ</span>
          </NavLink>
        </nav>

        <div className="pc-sidebar__footer">
          <div className="pc-sidebar__user">
            <span className="pc-sidebar__user-name">{displayName}</span>
            <span className="pc-sidebar__user-role">{roleLabel}</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
