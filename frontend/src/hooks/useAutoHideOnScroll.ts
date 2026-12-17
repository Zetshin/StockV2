import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAutoHideOnScrollOptions {
  /** Keep the bar pinned/visible (e.g. drawer open, guided tour active, or hidden by page) */
  disabled?: boolean;
  /** Always keep visible near the top of the page (px) */
  topOffset?: number;
  /** Minimum scrollable overflow required before auto-hiding activates (px) */
  minScrollable?: number;
  /** Accumulated downward scroll distance before sinking/hiding (px) */
  hideThreshold?: number;
  /** Accumulated upward scroll distance before rising/showing (px) */
  showThreshold?: number;
  /** Reset to visible whenever this key changes (e.g. location.pathname) */
  resetKey?: string;
}

export function useAutoHideOnScroll({
  disabled = false,
  topOffset = 28,
  minScrollable = 48,
  hideThreshold = 16,
  showThreshold = 12,
  resetKey,
}: UseAutoHideOnScrollOptions = {}) {
  const [isHidden, setIsHidden] = useState(false);

  const lastScrollYRef = useRef(0);
  const directionRef = useRef<'up' | 'down' | null>(null);
  const accumulatedRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  const show = useCallback(() => {
    accumulatedRef.current = 0;
    directionRef.current = null;
    setIsHidden(false);
  }, []);

  useEffect(() => {
    show();
    if (typeof window !== 'undefined') {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const rawY = window.scrollY || document.documentElement.scrollTop || 0;
      lastScrollYRef.current = Math.min(Math.max(0, rawY), maxY);
    }
  }, [resetKey, disabled, show]);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') {
      return;
    }

    const getScrollMetrics = () => {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const rawY = window.scrollY || document.documentElement.scrollTop || 0;
      return {
        scrollY: Math.min(Math.max(0, rawY), maxY),
        maxY,
      };
    };

    lastScrollYRef.current = getScrollMetrics().scrollY;

    const update = () => {
      rafIdRef.current = null;
      const { scrollY, maxY } = getScrollMetrics();

      if (maxY < minScrollable || scrollY <= topOffset) {
        lastScrollYRef.current = scrollY;
        accumulatedRef.current = 0;
        directionRef.current = null;
        setIsHidden(false);
        return;
      }

      const delta = scrollY - lastScrollYRef.current;
      lastScrollYRef.current = scrollY;

      if (Math.abs(delta) < 1) {
        return;
      }

      if (delta > 0) {
        if (directionRef.current !== 'down') {
          directionRef.current = 'down';
          accumulatedRef.current = 0;
        }
        accumulatedRef.current += delta;
        if (accumulatedRef.current >= hideThreshold) {
          setIsHidden(true);
        }
      } else {
        if (directionRef.current !== 'up') {
          directionRef.current = 'up';
          accumulatedRef.current = 0;
        }
        accumulatedRef.current += Math.abs(delta);
        if (accumulatedRef.current >= showThreshold) {
          setIsHidden(false);
        }
      }
    };

    const handleScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(update);
    };

    const handleResize = () => {
      const { scrollY, maxY } = getScrollMetrics();
      lastScrollYRef.current = scrollY;
      if (maxY < minScrollable || scrollY <= topOffset) {
        accumulatedRef.current = 0;
        directionRef.current = null;
        setIsHidden(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [disabled, topOffset, minScrollable, hideThreshold, showThreshold]);

  return {
    isHidden: disabled ? false : isHidden,
    show,
  };
}
