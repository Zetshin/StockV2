import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';

export type NavigationDirection = 'initial' | 'forward' | 'backward' | 'detail' | 'back';

interface NavigationMotionContextValue {
  pathname: string;
  direction: NavigationDirection;
}

const NavigationMotionContext = createContext<NavigationMotionContextValue>({
  pathname: '/',
  direction: 'initial',
});

function getRouteMeta(pathname: string): {
  group: 'admin' | 'user' | 'other';
  index: number;
  isDetail: boolean;
} {
  if (/^\/admin\/products\/[^/]+\/status/.test(pathname)) {
    return { group: 'admin', index: 1, isDetail: true };
  }
  if (/^\/user\/products\/[^/]+\/status/.test(pathname)) {
    return { group: 'user', index: 0, isDetail: true };
  }

  const adminOrder = [
    '/admin/overview',
    '/admin/products',
    '/admin/requests',
    '/admin/receive',
    '/admin/users',
    '/admin/reports',
    '/admin/manual',
  ];
  const adminIdx = adminOrder.findIndex((p) => pathname.startsWith(p));
  if (adminIdx !== -1) {
    return { group: 'admin', index: adminIdx, isDetail: false };
  }

  const userOrder = [
    '/user/products',
    '/user/receive',
    '/user/requests',
    '/user/history',
    '/user/manual',
  ];
  const userIdx = userOrder.findIndex((p) => pathname.startsWith(p));
  if (userIdx !== -1) {
    return { group: 'user', index: userIdx, isDetail: false };
  }

  return { group: 'other', index: 0, isDetail: false };
}

function computeDirection(prevPath: string | null, nextPath: string): NavigationDirection {
  if (!prevPath || prevPath === nextPath) {
    return 'initial';
  }
  const prev = getRouteMeta(prevPath);
  const next = getRouteMeta(nextPath);

  if (next.isDetail) return 'detail';
  if (prev.isDetail && !next.isDetail) return 'back';

  if (prev.group === next.group && prev.group !== 'other') {
    if (next.index > prev.index) return 'forward';
    if (next.index < prev.index) return 'backward';
  }

  return 'detail';
}

export function NavigationMotionProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const lastPathRef = useRef<string | null>(null);
  const directionRef = useRef<NavigationDirection>('initial');

  // Synchronously compute navigation direction before painting the incoming route
  if (lastPathRef.current !== location.pathname) {
    directionRef.current = computeDirection(lastPathRef.current, location.pathname);
    lastPathRef.current = location.pathname;
  }

  // Smoothly reset scroll to top on route change so incoming pages always enter cleanly
  const isFirstMountRef = useRef(true);
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <NavigationMotionContext.Provider
      value={{
        pathname: location.pathname,
        direction: directionRef.current,
      }}
    >
      {children}
    </NavigationMotionContext.Provider>
  );
}

export function useNavigationMotion(): NavigationMotionContextValue {
  return useContext(NavigationMotionContext);
}
