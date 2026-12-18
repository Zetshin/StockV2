import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DependencyList,
} from 'react';

interface IndicatorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface UseSlidingIndicatorOptions {
  /** CSS selector to locate the currently active item inside the container */
  activeSelector: string;
  /** Axis to animate primarily ('x' for horizontal tabs/navs, 'y' for vertical sidebars, 'both' for wrapping chip groups) */
  axis?: 'x' | 'y' | 'both';
  /** Duration in ms to flag `isMoving` while the pill glides */
  moveDurationMs?: number;
}

interface UseSlidingIndicatorResult<T extends HTMLElement> {
  containerRef: React.RefObject<T | null>;
  indicatorStyle: CSSProperties;
  isReady: boolean;
  isAnimated: boolean;
  isMoving: boolean;
  remeasure: () => void;
}

function getOffsetRelativeTo(el: HTMLElement, ancestor: HTMLElement): IndicatorRect {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = el;

  while (current && current !== ancestor) {
    left += current.offsetLeft;
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }

  if (current === ancestor) {
    return {
      left,
      top,
      width: el.offsetWidth,
      height: el.offsetHeight,
    };
  }

  // Fallback when ancestor is not in the offsetParent chain (e.g., static intermediate containers)
  const ancestorRect = ancestor.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  return {
    left: elRect.left - ancestorRect.left - ancestor.clientLeft + ancestor.scrollLeft,
    top: elRect.top - ancestorRect.top - ancestor.clientTop + ancestor.scrollTop,
    width: el.offsetWidth || elRect.width,
    height: el.offsetHeight || elRect.height,
  };
}

/**
 * Measures the active element inside a container and computes hardware-accelerated
 * coordinates for a fluid spring-gliding indicator pill.
 */
export function useSlidingIndicator<T extends HTMLElement = HTMLElement>(
  { activeSelector, axis = 'both', moveDurationMs = 340 }: UseSlidingIndicatorOptions,
  deps: DependencyList,
): UseSlidingIndicatorResult<T> {
  const containerRef = useRef<T | null>(null);
  const [rect, setRect] = useState<IndicatorRect | null>(null);
  const [isAnimated, setIsAnimated] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  const prevRectRef = useRef<IndicatorRect | null>(null);
  const hasPlacedRef = useRef(false);
  const moveTimerRef = useRef<number | null>(null);
  const animateRafRef = useRef<number | null>(null);

  const measure = useCallback(
    (allowMoveFlag: boolean) => {
      const container = containerRef.current;
      if (!container) return;

      const activeEl = container.querySelector<HTMLElement>(activeSelector);
      if (!activeEl) {
        prevRectRef.current = null;
        hasPlacedRef.current = false;
        setRect(null);
        setIsAnimated(false);
        return;
      }

      const next = getOffsetRelativeTo(activeEl, container);
      if (next.width < 2 || next.height < 2) {
        // Element is currently hidden (e.g., responsive display: none)
        prevRectRef.current = null;
        hasPlacedRef.current = false;
        setRect(null);
        setIsAnimated(false);
        return;
      }

      const prev = prevRectRef.current;
      const moved =
        prev !== null &&
        (Math.abs(prev.left - next.left) > 1 || Math.abs(prev.top - next.top) > 1);
      const changed =
        prev === null ||
        moved ||
        Math.abs(prev.width - next.width) > 0.5 ||
        Math.abs(prev.height - next.height) > 0.5;

      if (changed) {
        prevRectRef.current = next;
        setRect(next);
      }

      if (!hasPlacedRef.current) {
        hasPlacedRef.current = true;
        // Enable spring transitions on the next frame after initial placement
        // so the pill never flies in from (0, 0) on first mount.
        if (animateRafRef.current !== null) {
          window.cancelAnimationFrame(animateRafRef.current);
        }
        animateRafRef.current = window.requestAnimationFrame(() => {
          animateRafRef.current = window.requestAnimationFrame(() => {
            setIsAnimated(true);
            animateRafRef.current = null;
          });
        });
      } else if (allowMoveFlag && moved) {
        setIsMoving(true);
        if (moveTimerRef.current !== null) {
          window.clearTimeout(moveTimerRef.current);
        }
        moveTimerRef.current = window.setTimeout(() => {
          setIsMoving(false);
          moveTimerRef.current = null;
        }, moveDurationMs);
      }
    },
    [activeSelector, moveDurationMs],
  );

  // Measure immediately when active item / deps change (before paint)
  useLayoutEffect(() => {
    measure(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  // Keep synced on container resize, viewport resize, and font load
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleSilentRemeasure = () => measure(false);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleSilentRemeasure);
      observer.observe(container);
    }

    window.addEventListener('resize', handleSilentRemeasure, { passive: true });
    let cancelled = false;
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      void document.fonts.ready.then(() => {
        if (!cancelled) handleSilentRemeasure();
      });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', handleSilentRemeasure);
    };
  }, [measure]);

  useEffect(() => {
    return () => {
      if (moveTimerRef.current !== null) {
        window.clearTimeout(moveTimerRef.current);
      }
      if (animateRafRef.current !== null) {
        window.cancelAnimationFrame(animateRafRef.current);
      }
    };
  }, []);

  const isReady = rect !== null;

  const indicatorStyle: CSSProperties = rect
    ? axis === 'y'
      ? {
          transform: `translate3d(0, ${rect.top}px, 0)`,
          left: 0,
          right: 0,
          height: `${rect.height}px`,
          opacity: 1,
        }
      : {
          transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
          opacity: 1,
        }
    : {
        opacity: 0,
      };

  return {
    containerRef,
    indicatorStyle,
    isReady,
    isAnimated,
    isMoving,
    remeasure: () => measure(false),
  };
}
