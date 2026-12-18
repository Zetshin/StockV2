import type { FocusEvent } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTour } from '../context/TourContext';
import { useAutoHideOnScroll } from '../hooks/useAutoHideOnScroll';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';
import './BottomNav.css';

function BoxIcon() {
  return (
    <svg
      className="bottom-nav__icon"
      width="18"
      height="18"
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
      className="bottom-nav__icon"
      width="18"
      height="18"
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
      className="bottom-nav__icon"
      width="18"
      height="18"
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
      className="bottom-nav__icon"
      width="18"
      height="18"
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
      className="bottom-nav__icon"
      width="18"
      height="18"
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

export default function BottomNav() {
  const { user } = useAuth();
  const { activeTour } = useTour();
  const location = useLocation();
  const canReceive = user?.role === 'staff' || user?.role === 'admin';
  const { isHidden, show } = useAutoHideOnScroll({
    disabled: Boolean(activeTour),
    resetKey: location.pathname,
  });

  const indicator = useSlidingIndicator<HTMLElement>(
    { activeSelector: '.bottom-nav__item--active', axis: 'x' },
    [location.pathname, canReceive],
  );

  const handleBottomNavFocus = (event: FocusEvent<HTMLElement>) => {
    try {
      if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
        show();
      }
    } catch {
      // Ignore unsupported selector errors
    }
  };

  return (
    <div
      className={`bottom-nav-wrap ${isHidden ? 'bottom-nav-wrap--hidden' : ''}`}
      onFocusCapture={handleBottomNavFocus}
    >
      <nav
        ref={indicator.containerRef}
        className={`bottom-nav ${canReceive ? 'bottom-nav--five' : 'bottom-nav--four'} ${
          indicator.isReady ? 'bottom-nav--has-indicator' : ''
        }`}
        aria-label="เมนูหลักพนักงาน"
        data-tour="nav-bottom"
      >
        <span
          aria-hidden="true"
          className={`bottom-nav__indicator ${
            indicator.isAnimated ? 'bottom-nav__indicator--animated' : ''
          } ${indicator.isMoving ? 'bottom-nav__indicator--moving' : ''}`}
          style={indicator.indicatorStyle}
        />

        <NavLink
          to="/user/products"
          className={({ isActive }) =>
            `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`
          }
        >
          <span className="bottom-nav__icon-wrap">
            <BoxIcon />
          </span>
          <span className="bottom-nav__label">สินค้า</span>
        </NavLink>

        {canReceive && (
          <NavLink
            to="/user/receive"
            className={({ isActive }) =>
              `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`
            }
          >
            <span className="bottom-nav__icon-wrap">
              <ReceiveIcon />
            </span>
            <span className="bottom-nav__label">รับเข้าคลัง</span>
          </NavLink>
        )}

        <NavLink
          to="/user/requests"
          className={({ isActive }) =>
            `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`
          }
        >
          <span className="bottom-nav__icon-wrap">
            <RequestIcon />
          </span>
          <span className="bottom-nav__label">คำขอสินค้า</span>
        </NavLink>

        <NavLink
          to="/user/history"
          className={({ isActive }) =>
            `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`
          }
        >
          <span className="bottom-nav__icon-wrap">
            <HistoryIcon />
          </span>
          <span className="bottom-nav__label">ประวัติ</span>
        </NavLink>

        <NavLink
          to="/user/manual"
          className={({ isActive }) =>
            `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`
          }
        >
          <span className="bottom-nav__icon-wrap">
            <BookOpenIcon />
          </span>
          <span className="bottom-nav__label">คู่มือ</span>
        </NavLink>
      </nav>
    </div>
  );
}
