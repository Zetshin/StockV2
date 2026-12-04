import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import siamItLogo from '../../assets/siamit-logo.png';
import { useAuth } from '../../context/AuthContext';
import { loadProducts } from '../../services/productService';
import { loadRequests } from '../../services/requestService';
import { getProductStatus } from '../../types/product';
import LogoutConfirmModal from '../LogoutConfirmModal';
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

function SidebarFooter({
  displayName,
  onLogout,
}: {
  displayName: string;
  onLogout: () => void;
}) {
  return (
    <div className="admin-sidebar__footer">
      <div className="admin-sidebar__user-row">
        <span className="admin-sidebar__user-name">{displayName}</span>
        <span className="admin-sidebar__user-tag">ผู้ดูแลระบบ</span>
      </div>
      <button
        type="button"
        className="admin-sidebar__logout"
        onClick={onLogout}
      >
        <LogoutIcon />
        <span>ออกจากระบบ</span>
      </button>
    </div>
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
  const headerRef = useRef<HTMLElement | null>(null);

  const liveStats = useMemo(() => {
    const products = loadProducts();
    const computedRestock = products.filter((p) => {
      const st = getProductStatus(p);
      return st === 'out' || st === 'low';
    }).length;

    const requests = loadRequests();
    const pendingRequests = requests.filter((r) => r.status === 'pending');

    return {
      restockCount: restockCount ?? computedRestock,
      pendingRequests,
      pendingCount: pendingRequestCount ?? pendingRequests.length,
    };
  }, [pendingRequestCount, restockCount, location.pathname]);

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

        <SidebarFooter
          displayName={displayName}
          onLogout={() => setLogoutConfirmOpen(true)}
        />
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

              <div className="admin-header__profile">
                <div className="admin-header__avatar">
                  {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt={displayName} />
                  ) : (
                    <DefaultAvatar />
                  )}
                </div>
                <span className="admin-header__greeting">สวัสดี {displayName}</span>
              </div>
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
                {liveStats.pendingCount > 0 && (
                  <span className="admin-header__badge">
                    {liveStats.pendingCount > 99 ? '99+' : liveStats.pendingCount}
                  </span>
                )}
              </button>
            </div>

            {notifOpen && (
              <div className="admin-notif-popover" role="region" aria-label="การแจ้งเตือน">
                <div className="admin-notif-popover__header">
                  <span>คำขอรออนุมัติ ({liveStats.pendingCount})</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="ปิดการแจ้งเตือน"
                  >
                    ✕
                  </button>
                </div>
                {liveStats.pendingRequests.length === 0 ? (
                  <p className="admin-notif-popover__empty">ไม่มีคำขอที่รอตรวจสอบ</p>
                ) : (
                  <ul className="admin-notif-popover__list">
                    {liveStats.pendingRequests.map((req) => (
                      <li key={req.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/admin/requests');
                          }}
                        >
                          <div className="admin-notif-popover__info">
                            <strong>
                              {req.requesterName} · {req.productName}
                            </strong>
                            <span>
                              {req.quantity} {req.unit} · {req.createdAtLabel}
                            </span>
                          </div>
                          <span className="admin-notif-popover__pill">รอตรวจสอบ</span>
                        </button>
                      </li>
                    ))}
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

            <SidebarFooter
              displayName={displayName}
              onLogout={() => {
                setMobileMoreOpen(false);
                setLogoutConfirmOpen(true);
              }}
            />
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
