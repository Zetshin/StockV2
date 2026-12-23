import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import siamItLogo from '../../assets/siamit-logo.png';
import { useAuth } from '../../context/AuthContext';
import { useTour } from '../../context/TourContext';
import { useAutoHideOnScroll } from '../../hooks/useAutoHideOnScroll';
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator';
import {
  fetchNotifications,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  type AppNotification,
} from '../../services/notificationService';
import {
  fetchProducts,
  filterVisibleProducts,
  HIDDEN_PRODUCTS_CHANGE_EVENT,
} from '../../services/productService';
import {
  buildPurchaseList,
  SKIPPED_RESTOCK_CHANGE_EVENT,
} from '../../services/purchaseListService';
import { useRealtimeSync } from '../../services/realtimeService';
import { fetchAllRequests } from '../../services/requestService';
import { getProductStatus, type Product } from '../../types/product';
import type { ProductRequest } from '../../types/request';
import LogoutConfirmModal from '../LogoutConfirmModal';
import PageTransition from '../PageTransition';
import ProfileMenu from '../ProfileMenu';
import { RouteContentSkeleton } from '../SkeletonLoader';
import ThemeToggleButton from '../ThemeToggleButton';
import {
  BellIcon,
  BookOpenIcon,
  BoxIcon,
  CloseIcon,
  HamburgerIcon,
  OverviewIcon,
  ReceiveIcon,
  ReportIcon,
  RequestIcon,
  UsersIcon,
} from './AdminNavIcons';
import AdminNotificationPopover from './AdminNotificationPopover';
import './AdminLayout.css';

interface AdminLayoutProps {
  children: ReactNode;
  /** Optional live count override so pending badges update immediately without re-reading */
  pendingRequestCount?: number;
  /** Optional live restock count override so overview badge updates immediately */
  restockCount?: number;
  /** Optional live receive list count override so receive badge updates immediately */
  receiveCount?: number;
  /** Hide mobile bottom navbar on subpages that have their own sticky footer */
  hideMobileBottomNav?: boolean;
}

interface AdminShellOverrides {
  owner: object | null;
  pendingRequestCount?: number;
  restockCount?: number;
  receiveCount?: number;
  hideMobileBottomNav: boolean;
}

interface AdminShellContextValue {
  setOverrides: (next: AdminShellOverrides) => void;
  clearOverrides: (owner: object) => void;
}

const DEFAULT_ADMIN_OVERRIDES: AdminShellOverrides = {
  owner: null,
  pendingRequestCount: undefined,
  restockCount: undefined,
  receiveCount: undefined,
  hideMobileBottomNav: false,
};

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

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

function AdminSystemNav({
  receiveCount,
  onLinkClick,
}: {
  receiveCount: number;
  onLinkClick?: () => void;
}) {
  return (
    <>
      <div className="admin-sidebar__section-label">ระบบผู้ดูแล</div>
      <nav className="admin-sidebar__nav">
        <NavLink
          to="/admin/receive"
          onClick={onLinkClick}
          className={({ isActive }) =>
            `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
          }
        >
          <ReceiveIcon />
          <span>รับเข้าคลัง</span>
          {receiveCount > 0 && (
            <span className="admin-sidebar__badge admin-sidebar__badge--green">
              {receiveCount}
            </span>
          )}
        </NavLink>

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

      <div className="admin-sidebar__section-label">ช่วยเหลือ</div>
      <nav className="admin-sidebar__nav">
        <NavLink
          to="/admin/manual"
          onClick={onLinkClick}
          className={({ isActive }) =>
            `admin-sidebar__link ${isActive ? 'admin-sidebar__link--active' : ''}`
          }
        >
          <BookOpenIcon />
          <span>คู่มือการใช้งาน</span>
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

function AdminShellFrame({
  children,
  pendingRequestCount,
  restockCount,
  receiveCount,
  hideMobileBottomNav = false,
}: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const { activeTour } = useTour();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const { isHidden: isBottomNavHidden, show: showBottomNav } = useAutoHideOnScroll({
    disabled: hideMobileBottomNav || mobileMoreOpen || Boolean(activeTour),
    resetKey: location.pathname,
  });

  const handleBottomNavFocus = (event: FocusEvent<HTMLElement>) => {
    try {
      if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
        showBottomNav();
      }
    } catch {
      // Ignore unsupported selector errors
    }
  };
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [badgeProducts, setBadgeProducts] = useState<Product[]>([]);
  const [badgeRequests, setBadgeRequests] = useState<ProductRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [skippedRev, setSkippedRev] = useState(0);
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

  useEffect(() => {
    const handleHiddenChange = () => {
      void refreshBadges();
    };
    const handleSkippedChange = () => {
      setSkippedRev((rev) => rev + 1);
    };
    window.addEventListener(HIDDEN_PRODUCTS_CHANGE_EVENT, handleHiddenChange);
    window.addEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, handleSkippedChange);
    return () => {
      window.removeEventListener(HIDDEN_PRODUCTS_CHANGE_EVENT, handleHiddenChange);
      window.removeEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, handleSkippedChange);
    };
  }, [refreshBadges]);

  const liveStats = useMemo(() => {
    const visibleProducts = filterVisibleProducts(badgeProducts);
    const computedRestock = visibleProducts.filter((p) => {
      const st = getProductStatus(p);
      return st === 'out' || st === 'low';
    }).length;
    const computedReceive = buildPurchaseList(badgeProducts, badgeRequests).length;

    const pendingRequests = badgeRequests.filter((r) => r.status === 'pending');
    const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

    return {
      restockCount: restockCount ?? computedRestock,
      receiveCount: receiveCount ?? computedReceive,
      pendingRequests,
      pendingCount: pendingRequestCount ?? pendingRequests.length,
      unreadNotifCount,
    };
  }, [
    badgeProducts,
    badgeRequests,
    notifications,
    pendingRequestCount,
    restockCount,
    receiveCount,
    skippedRev,
  ]);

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
    location.pathname.startsWith('/admin/receive') ||
    location.pathname.startsWith('/admin/users') ||
    location.pathname.startsWith('/admin/reports') ||
    location.pathname.startsWith('/admin/manual');

  const pcSidebarIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.admin-sidebar__link--active', axis: 'y' },
    [
      location.pathname,
      sidebarOpen,
      liveStats.restockCount,
      liveStats.pendingCount,
      liveStats.receiveCount,
    ],
  );

  const mobileBottomIndicator = useSlidingIndicator<HTMLElement>(
    { activeSelector: '.admin-bottom-nav__item--active', axis: 'x' },
    [location.pathname, mobileMoreOpen, hideMobileBottomNav],
  );

  const drawerIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.admin-sidebar__link--active', axis: 'y' },
    [location.pathname, mobileMoreOpen, liveStats.receiveCount],
  );

  return (
    <div
      className={`admin-layout ${sidebarOpen ? 'admin-layout--sidebar-open' : 'admin-layout--sidebar-collapsed'}`}
    >
      {/* PC Left Sidebar */}
      <aside className="admin-sidebar" aria-label="แถบเมนูผู้ดูแลระบบ" data-tour="nav-sidebar">
        <SidebarBrand />

        <div
          ref={pcSidebarIndicator.containerRef}
          className={`admin-sidebar__scroll ${
            pcSidebarIndicator.isReady ? 'admin-sidebar__scroll--has-indicator' : ''
          }`}
        >
          <span
            aria-hidden="true"
            className={`admin-sidebar__indicator ${
              pcSidebarIndicator.isAnimated ? 'admin-sidebar__indicator--animated' : ''
            } ${pcSidebarIndicator.isMoving ? 'admin-sidebar__indicator--moving' : ''}`}
            style={pcSidebarIndicator.indicatorStyle}
          />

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

          <AdminSystemNav receiveCount={liveStats.receiveCount} />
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
                data-tour="header-hamburger"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label={sidebarOpen ? 'ซ่อนเมนูด้านข้าง' : 'แสดงเมนูด้านข้าง'}
                aria-expanded={sidebarOpen}
              >
                <HamburgerIcon />
              </button>

              <Link to="/admin/overview" className="admin-header__brand">
                <img
                  src={siamItLogo}
                  alt="SiamIT"
                  className="admin-header__logo"
                  width={58}
                  height={28}
                />
                <span className="admin-header__brand-name">SiamIT Stock</span>
              </Link>
            </div>

            <div className="admin-header__right" data-tour="header-profile-theme">
              <ProfileMenu
                align="responsive"
                onRequestLogout={() => setLogoutConfirmOpen(true)}
              />

              <div className="admin-header__actions">
                <ThemeToggleButton variant="icon" />
                <button
                  type="button"
                  className="admin-header__icon-btn admin-header__bell"
                  data-tour="header-bell"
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
            </div>

            <AdminNotificationPopover
              isOpen={notifOpen}
              notifications={notifications}
              unreadCount={liveStats.unreadNotifCount}
              onSelect={handleSelectAdminNotification}
              onMarkAllRead={handleMarkAllAdminNotifsRead}
              onClose={() => setNotifOpen(false)}
            />
          </div>
        </header>

        <div className="admin-layout__content">{children}</div>
      </div>

      {/* Mobile Bottom Navbar (4 slots: ภาพรวม, สินค้า, คำขอสินค้า, ☰ เพิ่มเติม) */}
      {!hideMobileBottomNav && (
        <div
          className={`admin-bottom-nav-wrap ${
            isBottomNavHidden ? 'admin-bottom-nav-wrap--hidden' : ''
          }`}
          onFocusCapture={handleBottomNavFocus}
        >
        <nav
          ref={mobileBottomIndicator.containerRef}
          className={`admin-bottom-nav ${
            mobileBottomIndicator.isReady ? 'admin-bottom-nav--has-indicator' : ''
          }`}
          aria-label="เมนูหลักผู้ดูแลระบบ"
          data-tour="nav-bottom"
        >
          <span
            aria-hidden="true"
            className={`admin-bottom-nav__indicator ${
              mobileBottomIndicator.isAnimated ? 'admin-bottom-nav__indicator--animated' : ''
            } ${mobileBottomIndicator.isMoving ? 'admin-bottom-nav__indicator--moving' : ''}`}
            style={mobileBottomIndicator.indicatorStyle}
          />

          <NavLink
            to="/admin/overview"
            className={({ isActive }) =>
              `admin-bottom-nav__item ${
                !mobileMoreOpen && isActive ? 'admin-bottom-nav__item--active' : ''
              }`
            }
          >
            <span className="admin-bottom-nav__icon-wrap">
              <OverviewIcon />
              {liveStats.restockCount > 0 && (
                <span className="admin-bottom-nav__badge">{liveStats.restockCount}</span>
              )}
            </span>
            <span className="admin-bottom-nav__label">ภาพรวม</span>
          </NavLink>

          <NavLink
            to="/admin/products"
            className={({ isActive }) =>
              `admin-bottom-nav__item ${
                !mobileMoreOpen && isActive ? 'admin-bottom-nav__item--active' : ''
              }`
            }
          >
            <span className="admin-bottom-nav__icon-wrap">
              <BoxIcon />
            </span>
            <span className="admin-bottom-nav__label">สินค้า</span>
          </NavLink>

          <NavLink
            to="/admin/requests"
            className={({ isActive }) =>
              `admin-bottom-nav__item ${
                !mobileMoreOpen && isActive ? 'admin-bottom-nav__item--active' : ''
              }`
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
            <span className="admin-bottom-nav__label">คำขอสินค้า</span>
          </NavLink>

          <button
            type="button"
            className={`admin-bottom-nav__item admin-bottom-nav__more ${
              mobileMoreOpen || isExtraRouteActive ? 'admin-bottom-nav__item--active' : ''
            } ${mobileMoreOpen ? 'admin-bottom-nav__more--open' : ''}`}
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            aria-label="เมนูเพิ่มเติม"
            aria-expanded={mobileMoreOpen}
          >
            <span className="admin-bottom-nav__icon-wrap">
              <HamburgerIcon />
            </span>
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

            <div
              ref={drawerIndicator.containerRef}
              className={`admin-sidebar__scroll ${
                drawerIndicator.isReady ? 'admin-sidebar__scroll--has-indicator' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className={`admin-sidebar__indicator ${
                  drawerIndicator.isAnimated ? 'admin-sidebar__indicator--animated' : ''
                } ${drawerIndicator.isMoving ? 'admin-sidebar__indicator--moving' : ''}`}
                style={drawerIndicator.indicatorStyle}
              />

              <AdminSystemNav
                receiveCount={liveStats.receiveCount}
                onLinkClick={() => setMobileMoreOpen(false)}
              />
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

/**
 * Persistent route shell for all `/admin/*` routes so header, PC sidebar,
 * mobile bottom navbar, badges, and sliding pills stay mounted across pages.
 */
export function AdminShellRoute() {
  const [overrides, setOverridesState] = useState<AdminShellOverrides>(DEFAULT_ADMIN_OVERRIDES);

  const setOverrides = useCallback((next: AdminShellOverrides) => {
    setOverridesState((prev) => {
      if (
        prev.owner === next.owner &&
        prev.pendingRequestCount === next.pendingRequestCount &&
        prev.restockCount === next.restockCount &&
        prev.receiveCount === next.receiveCount &&
        prev.hideMobileBottomNav === next.hideMobileBottomNav
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const clearOverrides = useCallback((owner: object) => {
    setOverridesState((prev) => (prev.owner === owner ? DEFAULT_ADMIN_OVERRIDES : prev));
  }, []);

  const contextValue = useMemo<AdminShellContextValue>(
    () => ({ setOverrides, clearOverrides }),
    [setOverrides, clearOverrides],
  );

  return (
    <AdminShellContext.Provider value={contextValue}>
      <AdminShellFrame
        pendingRequestCount={overrides.pendingRequestCount}
        restockCount={overrides.restockCount}
        receiveCount={overrides.receiveCount}
        hideMobileBottomNav={overrides.hideMobileBottomNav}
      >
        <Suspense fallback={<RouteContentSkeleton />}>
          <Outlet />
        </Suspense>
      </AdminShellFrame>
    </AdminShellContext.Provider>
  );
}

export default function AdminLayout({
  children,
  pendingRequestCount,
  restockCount,
  receiveCount,
  hideMobileBottomNav = false,
}: AdminLayoutProps) {
  const shell = useContext(AdminShellContext);
  const ownerRef = useRef({});

  useLayoutEffect(() => {
    if (!shell) return;
    shell.setOverrides({
      owner: ownerRef.current,
      pendingRequestCount,
      restockCount,
      receiveCount,
      hideMobileBottomNav,
    });
  }, [shell, pendingRequestCount, restockCount, receiveCount, hideMobileBottomNav]);

  useLayoutEffect(() => {
    if (!shell) return;
    const owner = ownerRef.current;
    return () => {
      shell.clearOverrides(owner);
    };
  }, [shell]);

  if (shell) {
    return <PageTransition>{children}</PageTransition>;
  }

  return (
    <AdminShellFrame
      pendingRequestCount={pendingRequestCount}
      restockCount={restockCount}
      receiveCount={receiveCount}
      hideMobileBottomNav={hideMobileBottomNav}
    >
      <PageTransition>{children}</PageTransition>
    </AdminShellFrame>
  );
}
