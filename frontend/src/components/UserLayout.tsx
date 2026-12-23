import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Product } from '../types/product';
import BottomNav from './BottomNav';
import PageTransition from './PageTransition';
import { RouteContentSkeleton } from './SkeletonLoader';
import UserHeader from './UserHeader';
import UserSidebar from './UserSidebar';
import './UserLayout.css';

interface UserLayoutProps {
  children: ReactNode;
  urgentItems?: Product[];
  badgeCount?: number;
  onSelectNotification?: (product: Product) => void;
  hideMobileBottomNav?: boolean;
  shellClassName?: string;
}

interface UserShellOverrides {
  owner: object | null;
  urgentItems: Product[];
  badgeCount: number;
  hideMobileBottomNav: boolean;
  shellClassName: string;
}

interface UserShellContextValue {
  setOverrides: (next: UserShellOverrides) => void;
  clearOverrides: (owner: object) => void;
  onSelectNotificationRef: MutableRefObject<((product: Product) => void) | undefined>;
}

const EMPTY_URGENT_ITEMS: Product[] = [];

const DEFAULT_OVERRIDES: UserShellOverrides = {
  owner: null,
  urgentItems: EMPTY_URGENT_ITEMS,
  badgeCount: 0,
  hideMobileBottomNav: false,
  shellClassName: '',
};

const UserShellContext = createContext<UserShellContextValue | null>(null);

function UserShellFrame({
  children,
  urgentItems,
  badgeCount,
  onSelectNotification,
  hideMobileBottomNav,
  shellClassName,
}: {
  children: ReactNode;
  urgentItems: Product[];
  badgeCount: number;
  onSelectNotification?: (product: Product) => void;
  hideMobileBottomNav: boolean;
  shellClassName: string;
}) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div
      className={`user-shell user-shell--layout ${shellClassName} ${
        sidebarOpen ? 'user-shell--sidebar-open' : 'user-shell--sidebar-collapsed'
      }`}
    >
      <UserSidebar user={user} />

      <div className="user-layout__body">
        <UserHeader
          urgentItems={urgentItems}
          badgeCount={badgeCount}
          onSelectNotification={onSelectNotification}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        {children}
      </div>

      {!hideMobileBottomNav && <BottomNav />}
    </div>
  );
}

/**
 * Persistent route shell for all `/user/*` routes so the header, PC sidebar,
 * and mobile bottom navigation stay mounted and animate smoothly across pages.
 */
export function UserShellRoute() {
  const [overrides, setOverridesState] = useState<UserShellOverrides>(DEFAULT_OVERRIDES);
  const onSelectNotificationRef = useRef<((product: Product) => void) | undefined>(undefined);

  const setOverrides = useCallback((next: UserShellOverrides) => {
    setOverridesState((prev) => {
      if (
        prev.owner === next.owner &&
        prev.urgentItems === next.urgentItems &&
        prev.badgeCount === next.badgeCount &&
        prev.hideMobileBottomNav === next.hideMobileBottomNav &&
        prev.shellClassName === next.shellClassName
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const clearOverrides = useCallback((owner: object) => {
    setOverridesState((prev) => (prev.owner === owner ? DEFAULT_OVERRIDES : prev));
  }, []);

  const handleSelectNotification = useCallback((product: Product) => {
    onSelectNotificationRef.current?.(product);
  }, []);

  const contextValue = useMemo<UserShellContextValue>(
    () => ({ setOverrides, clearOverrides, onSelectNotificationRef }),
    [setOverrides, clearOverrides],
  );

  return (
    <UserShellContext.Provider value={contextValue}>
      <UserShellFrame
        urgentItems={overrides.urgentItems}
        badgeCount={overrides.badgeCount}
        onSelectNotification={handleSelectNotification}
        hideMobileBottomNav={overrides.hideMobileBottomNav}
        shellClassName={overrides.shellClassName}
      >
        <Suspense fallback={<RouteContentSkeleton />}>
          <Outlet />
        </Suspense>
      </UserShellFrame>
    </UserShellContext.Provider>
  );
}

export default function UserLayout({
  children,
  urgentItems = EMPTY_URGENT_ITEMS,
  badgeCount = 0,
  onSelectNotification,
  hideMobileBottomNav = false,
  shellClassName = '',
}: UserLayoutProps) {
  const shell = useContext(UserShellContext);
  const ownerRef = useRef({});

  // Keep callback reference up-to-date without triggering shell re-renders
  if (shell) {
    shell.onSelectNotificationRef.current = onSelectNotification;
  }

  useLayoutEffect(() => {
    if (!shell) return;
    shell.setOverrides({
      owner: ownerRef.current,
      urgentItems,
      badgeCount,
      hideMobileBottomNav,
      shellClassName,
    });
  }, [shell, urgentItems, badgeCount, hideMobileBottomNav, shellClassName]);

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
    <UserShellFrame
      urgentItems={urgentItems}
      badgeCount={badgeCount}
      onSelectNotification={onSelectNotification}
      hideMobileBottomNav={hideMobileBottomNav}
      shellClassName={shellClassName}
    >
      <PageTransition>{children}</PageTransition>
    </UserShellFrame>
  );
}
