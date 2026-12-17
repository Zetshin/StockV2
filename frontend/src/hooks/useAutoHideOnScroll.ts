import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAutoHideOnScrollOptions {
  /** Keep the bar pinned/visible (e.g. drawer open, guided tour active, or hidden by page) */
  disabled?: boolean;
  /** Minimum scrollable overflow required before auto-hiding activates (px) */
  minScrollable?: number;
  /** Accumulated scroll movement (up or down) before sinking/hiding (px) */
  hideThreshold?: number;
  /** Delay after scrolling stops before rising back up (ms) */
  idleDelay?: number;
  /** Reset to visible whenever this key changes (e.g. location.pathname) */
  resetKey?: string;
}

export function useAutoHideOnScroll({
  disabled = false,
  minScrollable = 48,
  hideThreshold = 10,
  idleDelay = 280,
  resetKey,
}: UseAutoHideOnScrollOptions = {}) {
  const [isHidden, setIsHidden] = useState(false);

  const isHiddenRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const accumulatedRef = useRef(0);
  const isTouchingRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const show = useCallback(() => {
    clearIdleTimer();
    accumulatedRef.current = 0;
    isHiddenRef.current = false;
    setIsHidden(false);
  }, [clearIdleTimer]);

  const scheduleReveal = useCallback(() => {
    clearIdleTimer();
    idleTimerRef.current = window.setTimeout(() => {
      idleTimerRef.current = null;
      accumulatedRef.current = 0;
      if (isHiddenRef.current) {
        isHiddenRef.current = false;
        setIsHidden(false);
      }
    }, idleDelay);
  }, [clearIdleTimer, idleDelay]);

  useEffect(() => {
    isTouchingRef.current = false;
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

      if (maxY < minScrollable) {
        lastScrollYRef.current = scrollY;
        show();
        return;
      }

      const delta = Math.abs(scrollY - lastScrollYRef.current);
      lastScrollYRef.current = scrollY;

      if (delta < 1) {
        return;
      }

      accumulatedRef.current += delta;

      if (accumulatedRef.current >= hideThreshold && !isHiddenRef.current) {
        isHiddenRef.current = true;
        setIsHidden(true);
      }

      if (isTouchingRef.current) {
        clearIdleTimer();
      } else {
        scheduleReveal();
      }
    };

    const handleScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(update);
    };

    const handleTouchStart = () => {
      isTouchingRef.current = true;
      if (isHiddenRef.current) {
        clearIdleTimer();
      }
    };

    const handleTouchEnd = (event: TouchEvent) => {
      if (event.type === 'touchend' && event.touches.length > 0) {
        return;
      }
      isTouchingRef.current = false;
      if (isHiddenRef.current || accumulatedRef.current > 0) {
        scheduleReveal();
      }
    };

    const handleResize = () => {
      const { scrollY, maxY } = getScrollMetrics();
      lastScrollYRef.current = scrollY;
      if (maxY < minScrollable) {
        show();
      }
    };

    const handleBlur = () => {
      isTouchingRef.current = false;
      show();
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('blur', handleBlur);
      clearIdleTimer();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [disabled, minScrollable, hideThreshold, clearIdleTimer, scheduleReveal, show]);

  return {
    isHidden: disabled ? false : isHidden,
    show,
  };
}
