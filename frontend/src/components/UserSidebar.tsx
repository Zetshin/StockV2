import { NavLink, useLocation } from 'react-router-dom';
import siamItLogo from '../assets/siamit-logo.png';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';
import type { AuthUser } from '../types/auth';
import './UserSidebar.css';

interface UserSidebarProps {
  user: AuthUser | null;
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

function BookOpenIcon() {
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
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

export default function UserSidebar({ user }: UserSidebarProps) {
  const location = useLocation();
  const displayName = user?.name || user?.username || 'Donut';
  const roleLabel =
    user?.role === 'admin'
      ? 'ผู้ดูแลระบบ'
      : user?.role === 'staff'
        ? 'พนักงานรับมอบหมาย'
        : 'พนักงาน';

  const sidebarIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.pc-sidebar__link--active', axis: 'y' },
    [location.pathname, user?.role],
  );

  return (
    <aside className="pc-sidebar" aria-label="แถบเมนูด้านข้าง" data-tour="nav-sidebar">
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
      </div>

      <div
        ref={sidebarIndicator.containerRef}
        className={`pc-sidebar__scroll ${
          sidebarIndicator.isReady ? 'pc-sidebar__scroll--has-indicator' : ''
        }`}
      >
        <span
          aria-hidden="true"
          className={`pc-sidebar__indicator ${
            sidebarIndicator.isAnimated ? 'pc-sidebar__indicator--animated' : ''
          } ${sidebarIndicator.isMoving ? 'pc-sidebar__indicator--moving' : ''}`}
          style={sidebarIndicator.indicatorStyle}
        />

        <div className="pc-sidebar__section-label">เมนูหลัก</div>

        <nav className="pc-sidebar__nav">
          <NavLink
            to="/user/products"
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
            className={({ isActive }) =>
              `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
            }
          >
            <RequestIcon />
            <span>คำขอสินค้า</span>
          </NavLink>

          <NavLink
            to="/user/history"
            className={({ isActive }) =>
              `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
            }
          >
            <HistoryIcon />
            <span>ประวัติ</span>
          </NavLink>
        </nav>

        <div className="pc-sidebar__section-label">ช่วยเหลือ</div>

        <nav className="pc-sidebar__nav">
          <NavLink
            to="/user/manual"
            className={({ isActive }) =>
              `pc-sidebar__link ${isActive ? 'pc-sidebar__link--active' : ''}`
            }
          >
            <BookOpenIcon />
            <span>คู่มือการใช้งาน</span>
          </NavLink>
        </nav>
      </div>

      <div className="pc-sidebar__footer">
        <div className="pc-sidebar__user">
          <span className="pc-sidebar__user-name">{displayName}</span>
          <span className="pc-sidebar__user-role">{roleLabel}</span>
        </div>
      </div>
    </aside>
  );
}
