import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import siamItLogo from '../../assets/siamit-logo.png';
import { useAuth } from '../../context/AuthContext';
import {
  fetchNotifications,
  getNotificationBadge,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  type AppNotification,
} from '../../services/notificationService';
import { fetchProducts } from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import { fetchAllRequests } from '../../services/requestService';
import { getProductStatus, type Product } from '../../types/product';
import type { ProductRequest } from '../../types/request';
import LogoutConfirmModal from '../LogoutConfirmModal';
import ProfileMenu from '../ProfileMenu';
import './AdminLayout.css';

interface AdminLayoutProps {
  children: ReactNode;
  /** Optional live count override so pending badges update immediately without re-reading */
  pendingRequestCount?: number;
  /** Optional live restock count override so overview badge updates immediately */
  restockCount?: number;
  /** Hide mobile bottom navbar on subpages that have their own sticky footer */
  hideMobileBottomNav?: boolean;
}

function HamburgerIcon() {
  return (
    <svg
      width="20"
      height="20"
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

function OverviewIcon() {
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
      <path d="M3 3v18h18" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </svg>
  );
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

function UsersIcon() {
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
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function ReportIcon() {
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
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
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

function SidebarBrand() {
  return (
    <div className="admin-sidebar__brand">
      <img
        src={siamItLogo}
        alt="SiamIT"
        className="admin-sidebar__logo"
        width={52}
        height={26}
      />
      <div className="admin-sidebar__brand-text">
        <div className="admin-sidebar__brand-row">
          <span className="admin-sidebar__brand-name">SiamIT Stock</span>
          <span className="admin-sidebar__role-pill">Admin</span>
        </div>
        <span className="admin-sidebar__brand-sub">ระบบจัดการคลังสินค้า</span>
      </div>
    </div>
  );
}

function AdminSystemNav({ onLinkClick }: { onLinkClick?: () => void }) {
  return (
    <>
      <div className="admin-sidebar__section-label">ระบบผู้ดูแล</div>
      <nav className="admin-sidebar__nav">
        <NavLink
          to="/admin/users"
          onClick={onLinkClick}
          className={({ isActive }) =>
            `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
          }
        >
          <UsersIcon />
          <span>จัดการพนักงาน</span>
        </NavLink>

        <NavLink
          to="/admin/reports"
          onClick={onLinkClick}
          className={({ isActive }) =>
            `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
          }
        >
          <ReportIcon />
          <span>รายงานสรุป</span>
        </NavLink>
      </nav>
    </>
  );
}

function SidebarFooter({ displayName }: { displayName: string }) {
  return (
    <div className="admin-sidebar__footer">
      <div className="admin-sidebar__user-row">
        <span className="admin-sidebar__user-name">{displayName}</span>
        <span className="admin-sidebar__user-tag">ผู้ดูแลระบบ</span>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
  pendingRequestCount,
  restockCount,
  hideMobileBottomNav = false,
}: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [badgeProducts, setBadgeProducts] = useState<Product[]>([]);
  const [badgeRequests, setBadgeRequests] = useState<ProductRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const headerRef = useRef<HTMLElement | null>(null);

  const refreshBadges = useCallback(async () => {
    try {
      const [prods, reqs, notifs] = await Promise.all([
        fetchProducts(),
        fetchAllRequests(),
        fetchNotifications(),
      ]);
      setBadgeProducts(prods);
      setBadgeRequests(reqs);
      setNotifications(notifs);
    } catch {
      // Ignore transient badge refresh errors
    }
  }, []);

  useEffect(() => {
    void refreshBadges();
  }, [refreshBadges, location.pathname]);

  useRealtimeSync(['products', 'requests', 'notifications'], () => {
    void refreshBadges();
  });

  const liveStats = useMemo(() => {
    const computedRestock = badgeProducts.filter((p) => {
      const st = getProductStatus(p);
      return st === 'out' || st === 'low';
    }).length;

    const pendingRequests = badgeRequests.filter((r) => r.status === 'pending');
    const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

    return {
      restockCount: restockCount ?? computedRestock,
      pendingRequests,
      pendingCount: pendingRequestCount ?? pendingRequests.length,
      unreadNotifCount,
    };
  }, [badgeProducts, badgeRequests, notifications, pendingRequestCount, restockCount]);

  const handleSelectAdminNotification = (notif: AppNotification) => {
    setNotifOpen(false);
    if (!notif.isRead) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item)),
      );
      void markNotificationReadApi(notif.id).catch(() => {
        void refreshBadges();
      });
    }
    if (
      notif.type === 'REQUEST_SUBMITTED' ||
      notif.type === 'REQUEST_APPROVED' ||
      notif.type === 'REQUEST_REJECTED'
    ) {
      navigate('/admin/requests');
      return;
    }
    if (notif.referenceId) {
      navigate(`/admin/products/${notif.referenceId}/status`);
      return;
    }
    navigate('/admin/overview');
  };

  const handleMarkAllAdminNotifsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    void markAllNotificationsReadApi().catch(() => {
      void refreshBadges();
    });
  };

  useEffect(() => {
    setMobileMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMoreOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [mobileMoreOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = user?.name || user?.username || 'Donut';
  const isExtraRouteActive =
    location.pathname.startsWith('/admin/users') ||
    location.pathname.startsWith('/admin/reports');

  return (
    <div
      className={`admin-layout ${sidebarOpen ? 'admin-layout--sidebar-open' : 'admin-layout--sidebar-collapsed'}`}
    >
      {/* PC Left Sidebar */}
      <aside className="admin-sidebar" aria-label="แถบเมนูผู้ดูแลระบบ">
        <SidebarBrand />

        <div className="admin-sidebar__scroll">
          <div className="admin-sidebar__section-label">จัดการคลังสินค้า</div>
          <nav className="admin-sidebar__nav">
            <NavLink
              to="/admin/overview"
              className={({ isActive }) =>
                `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
              }
            >
              <OverviewIcon />
              <span>ภาพรวม</span>
              {liveStats.restockCount > 0 && (
                <span className="admin-sidebar__badge admin-sidebar__badge--red">
                  {liveStats.restockCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/admin/products"
              className={({ isActive }) =>
                `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
              }
            >
              <BoxIcon />
              <span>สินค้า</span>
            </NavLink>

            <NavLink
              to="/admin/requests"
              className={({ isActive }) =>
                `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
              }
            >
              <RequestIcon />
              <span>คำขอสินค้า</span>
              {liveStats.pendingCount > 0 && (
                <span className="admin-sidebar__badge admin-sidebar__badge--navy">
                  {liveStats.pendingCount}
                </span>
              )}
            </NavLink>
          </nav>

          <AdminSystemNav />
        </div>

        <SidebarFooter displayName={displayName} />
      </aside>

      {/* Main Content Area */}
      <div className="admin-layout__body">
        <header className="admin-header" ref={headerRef}>
          <div className="admin-header__inner">
            <div className="admin-header__left">
              <button
                type="button"
                className="admin-header__toggle"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label={sidebarOpen ? 'ซ่อนเมนูด้านข้าง' : 'แสดงเมนูด้านข้าง'}
                aria-expanded={sidebarOpen}
              >
                <HamburgerIcon />
              </button>

              <ProfileMenu
                align="left"
                onRequestLogout={() => setLogoutConfirmOpen(true)}
              />
            </div>

            <div className="admin-header__actions">
              <button
                type="button"
                className="admin-header__icon-btn admin-header__bell"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="การแจ้งเตือนคำขอสินค้า"
                aria-expanded={notifOpen}
              >
                <BellIcon />
                {liveStats.unreadNotifCount > 0 && (
                  <span className="admin-header__badge">
                    {liveStats.unreadNotifCount > 99 ? '99+' : liveStats.unreadNotifCount}
                  </span>
                )}
              </button>
            </div>

            {notifOpen && (
              <div className="admin-notif-popover" role="region" aria-label="การแจ้งเตือน">
                <div className="admin-notif-popover__header">
                  <span>
                    การแจ้งเตือน
                    {liveStats.unreadNotifCount > 0
                      ? ` (ยังไม่อ่าน ${liveStats.unreadNotifCount})`
                      : ''}
                  </span>
                  <div className="admin-notif-popover__header-actions">
                    {liveStats.unreadNotifCount > 0 && (
                      <button
                        type="button"
                        className="admin-notif-popover__mark-all"
                        onClick={handleMarkAllAdminNotifsRead}
                      >
                        อ่านทั้งหมด
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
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
                            onClick={() => handleSelectAdminNotification(notif)}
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
            )}
          </div>
        </header>

        <div className="admin-layout__content">{children}</div>
      </div>

      {/* Mobile Bottom Navbar (4 slots: ภาพรวม, สินค้า, คำขอสินค้า, ☰ เพิ่มเติม) */}
      {!hideMobileBottomNav && (
        <div className="admin-bottom-nav-wrap">
        <nav className="admin-bottom-nav" aria-label="เมนูหลักผู้ดูแลระบบ">
          <NavLink
            to="/admin/overview"
            className={({ isActive }) =>
              `admin-bottom-nav__item ${isActive ? 'admin-bottom-nav__item--active' : ''}`
            }
          >
            <span className="admin-bottom-nav__icon-wrap">
              <OverviewIcon />
              {liveStats.restockCount > 0 && (
                <span className="admin-bottom-nav__badge">{liveStats.restockCount}</span>
              )}
            </span>
            <span>ภาพรวม</span>
          </NavLink>

          <NavLink
            to="/admin/products"
            className={({ isActive }) =>
              `admin-bottom-nav__item ${isActive ? 'admin-bottom-nav__item--active' : ''}`
            }
          >
            <span className="admin-bottom-nav__icon-wrap">
              <BoxIcon />
            </span>
            <span>สินค้า</span>
          </NavLink>

          <NavLink
            to="/admin/requests"
            className={({ isActive }) =>
              `admin-bottom-nav__item ${isActive ? 'admin-bottom-nav__item--active' : ''}`
            }
          >
            <span className="admin-bottom-nav__icon-wrap">
              <RequestIcon />
              {liveStats.pendingCount > 0 && (
                <span className="admin-bottom-nav__badge admin-bottom-nav__badge--navy">
                  {liveStats.pendingCount}
                </span>
              )}
            </span>
            <span>คำขอสินค้า</span>
          </NavLink>

          <button
            type="button"
            className={`admin-bottom-nav__item admin-bottom-nav__more ${
              mobileMoreOpen || isExtraRouteActive ? 'admin-bottom-nav__item--active' : ''
            }`}
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            aria-label="เมนูเพิ่มเติม"
            aria-expanded={mobileMoreOpen}
          >
            <HamburgerIcon />
          </button>
        </nav>
        </div>
      )}

      {/* Mobile Right-Side Sidebar Drawer */}
      {!hideMobileBottomNav && (
        <div
          className={`admin-mobile-drawer-layer ${
            mobileMoreOpen ? 'admin-mobile-drawer-layer--open' : ''
          }`}
          aria-hidden={!mobileMoreOpen}
        >
          <div
            className="admin-mobile-drawer-backdrop"
            onClick={() => setMobileMoreOpen(false)}
          />

          <aside
            className="admin-mobile-drawer"
            role="dialog"
            aria-modal={mobileMoreOpen}
            aria-label="เมนูเพิ่มเติมผู้ดูแลระบบ"
          >
            <div className="admin-mobile-drawer__header">
              <SidebarBrand />
              <button
                type="button"
                className="admin-mobile-drawer__close"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="ปิดเมนูเพิ่มเติม"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="admin-sidebar__scroll">
              <AdminSystemNav onLinkClick={() => setMobileMoreOpen(false)} />
            </div>

            <SidebarFooter displayName={displayName} />
          </aside>
        </div>
      )}
      <LogoutConfirmModal
        isOpen={logoutConfirmOpen}
        userName={displayName}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          handleLogout();
        }}
      />
    </div>
  );
}
