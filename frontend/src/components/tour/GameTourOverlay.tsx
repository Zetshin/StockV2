import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTour } from '../../context/TourContext';
import type { ManualAudience } from '../../data/manualContent';
import { getTourSectionsForRole } from '../../data/tourMissions';
import TourMascot from './TourMascot';
import VisualScreenScene from './VisualScreenScene';
import './GameTourOverlay.css';

interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function canVisitRoute(userRole: ManualAudience, routePath: string): boolean {
  if (userRole === 'admin') return true;
  if (routePath.startsWith('/admin')) return false;
  if (routePath === '/user/receive' && userRole !== 'staff') return false;
  return true;
}

function findVisibleElement(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    try {
      const nodes = document.querySelectorAll<HTMLElement>(selector);
      for (const node of nodes) {
        const style = window.getComputedStyle(node);
        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          style.opacity === '0'
        ) {
          continue;
        }
        const rect = node.getBoundingClientRect();
        if (
          rect.width >= 8 &&
          rect.height >= 8 &&
          rect.right > 4 &&
          rect.left < window.innerWidth - 4
        ) {
          return node;
        }
      }
    } catch {
      // Ignore invalid selector errors
    }
  }
  return null;
}

function isFixedOrStickyElement(el: HTMLElement): boolean {
  let current: HTMLElement | null = el;
  while (current && current !== document.body) {
    const pos = window.getComputedStyle(current).position;
    if (pos === 'fixed' || pos === 'sticky') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function getViewportSize(): { w: number; h: number } {
  const vv = window.visualViewport;
  return {
    w: Math.round(vv?.width ?? window.innerWidth),
    h: Math.round(vv?.height ?? window.innerHeight),
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeCardPosition(
  target: BoxRect | null,
  cardW: number,
  cardH: number,
  vw: number,
  vh: number,
  preferredSide: 'auto' | 'top' | 'bottom' | 'left' | 'right' = 'auto',
): { left: number; top: number; side: 'top' | 'bottom' | 'left' | 'right' | 'center' } {
  const isMobile = vw < 720;
  const pad = isMobile ? 10 : 16;
  const gap = isMobile ? 18 : 30;

  if (!target) {
    return {
      left: Math.round((vw - cardW) / 2),
      top: Math.round(Math.max(pad, (vh - cardH) / 2)),
      side: 'center',
    };
  }

  // Mobile layout: dock cleanly at bottom or top with generous breathing room
  if (isMobile) {
    const spaceBelow = vh - (target.top + target.height);
    const spaceAbove = target.top;
    const placeBottom =
      spaceBelow >= cardH + 24
        ? true
        : spaceAbove >= cardH + 24
          ? false
          : spaceBelow >= spaceAbove;
    const left = clamp(Math.round((vw - cardW) / 2), pad, vw - cardW - pad);
    const top = placeBottom
      ? Math.max(pad, vh - cardH - pad - 4)
      : pad + 4;
    return { left, top, side: placeBottom ? 'bottom' : 'top' };
  }

  const spaceBottom = vh - (target.top + target.height) - pad;
  const spaceTop = target.top - pad;
  const spaceRight = vw - (target.left + target.width) - pad;
  const spaceLeft = target.left - pad;

  const fits: Record<'top' | 'bottom' | 'left' | 'right', boolean> = {
    bottom: spaceBottom >= cardH + gap,
    top: spaceTop >= cardH + gap,
    right: spaceRight >= cardW + gap,
    left: spaceLeft >= cardW + gap,
  };

  let chosen: 'top' | 'bottom' | 'left' | 'right' = 'bottom';
  if (preferredSide !== 'auto' && fits[preferredSide]) {
    chosen = preferredSide;
  } else {
    const order: Array<'bottom' | 'top' | 'right' | 'left'> = [
      'bottom',
      'top',
      'right',
      'left',
    ];
    const firstFit = order.find((s) => fits[s]);
    if (firstFit) {
      chosen = firstFit;
    } else {
      const spaces: Array<['bottom' | 'top' | 'right' | 'left', number]> = [
        ['bottom', spaceBottom],
        ['top', spaceTop],
        ['right', spaceRight],
        ['left', spaceLeft],
      ];
      spaces.sort((a, b) => b[1] - a[1]);
      chosen = spaces[0][0];
    }
  }

  const targetCx = target.left + target.width / 2;
  const targetCy = target.top + target.height / 2;

  let left = targetCx - cardW / 2;
  let top = target.top + target.height + gap;

  if (chosen === 'top') {
    left = targetCx - cardW / 2;
    top = target.top - cardH - gap;
  } else if (chosen === 'right') {
    left = target.left + target.width + gap;
    top = targetCy - cardH / 2;
  } else if (chosen === 'left') {
    left = target.left - cardW - gap;
    top = targetCy - cardH / 2;
  }

  return {
    left: Math.round(clamp(left, pad, Math.max(pad, vw - cardW - pad))),
    top: Math.round(clamp(top, pad, Math.max(pad, vh - cardH - pad))),
    side: chosen,
  };
}

interface CurvedArrowData {
  pathD: string;
  tipX: number;
  tipY: number;
  angleDeg: number;
}

function computeCurvedArrow(
  cardRect: BoxRect,
  targetRect: BoxRect,
): CurvedArrowData | null {
  const cCx = cardRect.left + cardRect.width / 2;
  const cCy = cardRect.top + cardRect.height / 2;
  const tCx = targetRect.left + targetRect.width / 2;
  const tCy = targetRect.top + targetRect.height / 2;

  const dx = tCx - cCx;
  const dy = tCy - cCy;

  const overlapX =
    Math.min(cardRect.left + cardRect.width, targetRect.left + targetRect.width) -
    Math.max(cardRect.left, targetRect.left);
  const overlapY =
    Math.min(cardRect.top + cardRect.height, targetRect.top + targetRect.height) -
    Math.max(cardRect.top, targetRect.top);
  if (overlapX > 24 && overlapY > 24) {
    return null;
  }

  let startX = cCx;
  let startY = cardRect.top;
  let tipX = tCx;
  let tipY = targetRect.top + targetRect.height;

  const targetPad = 12;

  if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
    if (dy < 0) {
      startX = clamp(tCx, cardRect.left + 40, cardRect.left + cardRect.width - 40);
      startY = cardRect.top - 2;
      tipX = clamp(startX, targetRect.left + 22, targetRect.left + targetRect.width - 22);
      tipY = targetRect.top + targetRect.height + targetPad;
    } else {
      startX = clamp(tCx, cardRect.left + 40, cardRect.left + cardRect.width - 40);
      startY = cardRect.top + cardRect.height + 2;
      tipX = clamp(startX, targetRect.left + 22, targetRect.left + targetRect.width - 22);
      tipY = targetRect.top - targetPad;
    }
  } else if (dx < 0) {
    startX = cardRect.left - 2;
    startY = clamp(tCy, cardRect.top + 40, cardRect.top + cardRect.height - 40);
    tipX = targetRect.left + targetRect.width + targetPad;
    tipY = clamp(startY, targetRect.top + 22, targetRect.top + targetRect.height - 22);
  } else {
    startX = cardRect.left + cardRect.width + 2;
    startY = clamp(tCy, cardRect.top + 40, cardRect.top + cardRect.height - 40);
    tipX = targetRect.left - targetPad;
    tipY = clamp(startY, targetRect.top + 22, targetRect.top + targetRect.height - 22);
  }

  const dist = Math.hypot(tipX - startX, tipY - startY);
  if (dist < 18) return null;

  const midX = (startX + tipX) / 2;
  const midY = (startY + tipY) / 2;
  const bend = Math.min(28, dist * 0.18);
  const nx = -(tipY - startY) / dist;
  const ny = (tipX - startX) / dist;
  const ctrlX = midX + nx * bend;
  const ctrlY = midY + ny * bend;

  const angleDeg = (Math.atan2(tipY - ctrlY, tipX - ctrlX) * 180) / Math.PI;

  return {
    pathD: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}`,
    tipX,
    tipY,
    angleDeg,
  };
}

function CloseIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function LightbulbIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  );
}

export default function GameTourOverlay() {
  const { user } = useAuth();
  const {
    activeTour,
    nextStep,
    prevStep,
    goToStep,
    endTour,
    startSectionTour,
  } = useTour();
  const navigate = useNavigate();
  const location = useLocation();

  const currentUserRole: ManualAudience = user?.role ?? 'user';

  const [viewport, setViewport] = useState(() => getViewportSize());
  const [targetRect, setTargetRect] = useState<BoxRect | null>(null);
  const [isSearchingTarget, setIsSearchingTarget] = useState(true);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState(() => ({
    w: window.innerWidth < 720 ? Math.min(360, window.innerWidth - 20) : 416,
    h: window.innerWidth < 720 ? 184 : 260,
  }));
  const clickedStepKeyRef = useRef<string | null>(null);
  const scrolledStepKeyRef = useRef<string | null>(null);

  const currentEntry = activeTour
    ? activeTour.flatSteps[activeTour.currentIndex]
    : null;
  const stepKey =
    activeTour && currentEntry
      ? `${activeTour.currentIndex}:${currentEntry.step.id}`
      : '';
  const canNavigateToStep = Boolean(
    currentEntry && canVisitRoute(currentUserRole, currentEntry.step.routePath),
  );

  // Reset per-step one-shot refs whenever active step changes
  useEffect(() => {
    clickedStepKeyRef.current = null;
    scrolledStepKeyRef.current = null;
  }, [stepKey]);

  // Keep viewport updated (including mobile visualViewport height changes)
  useEffect(() => {
    const onResize = () => {
      setViewport(getViewportSize());
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    if (!activeTour) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        endTour(false);
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        if (!activeTour.completed) {
          event.preventDefault();
          nextStep();
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTour, nextStep, prevStep, endTour]);

  // Auto-navigate to the step's live page when permitted
  useEffect(() => {
    if (!activeTour || activeTour.completed || !currentEntry) return;
    if (!canNavigateToStep) {
      setTargetRect(null);
      setIsSearchingTarget(false);
      return;
    }
    if (location.pathname !== currentEntry.step.routePath) {
      setTargetRect(null);
      setIsSearchingTarget(true);
      navigate(currentEntry.step.routePath);
    }
  }, [activeTour, currentEntry, canNavigateToStep, location.pathname, navigate]);

  // Discover target element on live page, switch tab if needed, scroll cleanly, and track rect
  useEffect(() => {
    if (!activeTour || activeTour.completed || !currentEntry || !canNavigateToStep) {
      setTargetRect(null);
      setIsSearchingTarget(false);
      return;
    }

    if (location.pathname !== currentEntry.step.routePath) {
      return;
    }

    let cancelled = false;
    let activeEl: HTMLElement | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let rafHandle = 0;

    const measure = () => {
      if (cancelled) return;
      if (!activeEl || !document.body.contains(activeEl)) {
        activeEl = findVisibleElement(currentEntry.step.targetSelectors);
      }
      if (activeEl) {
        const r = activeEl.getBoundingClientRect();
        if (r.width >= 8 && r.height >= 8) {
          setTargetRect({
            left: Math.round(r.left),
            top: Math.round(r.top),
            width: Math.round(r.width),
            height: Math.round(r.height),
          });
          setIsSearchingTarget(false);
          return;
        }
      }
      setTargetRect(null);
    };

    const runDiscovery = () => {
      if (cancelled) return;

      if (
        currentEntry.step.beforeStepClickSelector &&
        clickedStepKeyRef.current !== stepKey
      ) {
        const trigger = findVisibleElement([
          currentEntry.step.beforeStepClickSelector,
        ]);
        if (trigger) {
          clickedStepKeyRef.current = stepKey;
          trigger.click();
        }
      }

      const found = findVisibleElement(currentEntry.step.targetSelectors);
      if (found) {
        activeEl = found;

        if (scrolledStepKeyRef.current !== stepKey) {
          scrolledStepKeyRef.current = stepKey;
          const rect = found.getBoundingClientRect();
          const { w: vw, h: vh } = getViewportSize();

          if (vw < 720) {
            // On mobile, scroll normal content into the upper half so the compact bottom card has wide open room
            if (!isFixedOrStickyElement(found)) {
              const desiredTop = 76;
              const upperSafeBottom = Math.round(vh * 0.56);
              const needsScroll =
                rect.top < desiredTop - 8 || rect.bottom > upperSafeBottom;
              if (needsScroll) {
                const absTop = rect.top + window.scrollY;
                window.scrollTo({
                  top: Math.max(0, absTop - desiredTop),
                  behavior: 'smooth',
                });
              }
            }
          } else {
            const isComfortablyVisible =
              rect.top >= 74 && rect.bottom <= vh - 96;
            if (!isComfortablyVisible) {
              found.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
                inline: 'nearest',
              });
            }
          }
        }

        measure();

        if (!resizeObserver && typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => measure());
          resizeObserver.observe(found);
        }

        const startTs = performance.now();
        const settleTick = (now: number) => {
          if (cancelled) return;
          measure();
          if (now - startTs < 650) {
            rafHandle = window.requestAnimationFrame(settleTick);
          }
        };
        rafHandle = window.requestAnimationFrame(settleTick);
      }
    };

    setIsSearchingTarget(true);
    runDiscovery();

    let attempts = 0;
    const pollId = window.setInterval(() => {
      attempts += 1;
      if (!activeEl) {
        runDiscovery();
      } else {
        measure();
      }
      if (attempts >= 12) {
        window.clearInterval(pollId);
        if (!activeEl) {
          setIsSearchingTarget(false);
        }
      }
    }, 110);

    const onScrollOrResize = () => measure();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
      window.cancelAnimationFrame(rafHandle);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [activeTour, currentEntry, canNavigateToStep, location.pathname, stepKey]);

  // Measure actual card dimensions for accurate placement & curved arrow vector
  useLayoutEffect(() => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCardSize((prev) =>
        Math.abs(prev.w - rect.width) > 3 || Math.abs(prev.h - rect.height) > 3
          ? { w: Math.round(rect.width), h: Math.round(rect.height) }
          : prev,
      );
    }
  }, [stepKey, targetRect, viewport.w, viewport.h]);

  // Find next section when finishing a single-section tour
  const nextSectionAfterComplete = useMemo(() => {
    if (!activeTour || !activeTour.completed || activeTour.mode !== 'section') {
      return null;
    }
    const allSections = getTourSectionsForRole(activeTour.audience);
    const currentId = activeTour.sections[0]?.id;
    const idx = allSections.findIndex((s) => s.id === currentId);
    if (idx >= 0 && idx + 1 < allSections.length) {
      return allSections[idx + 1];
    }
    return null;
  }, [activeTour]);

  if (!activeTour) return null;

  // Dignified Completion Dialog
  if (activeTour.completed) {
    const finishedSection = activeTour.sections[0];
    return createPortal(
      <div
        className="guided-tour-complete-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-tour-complete-title"
      >
        <div className="guided-tour-complete-card">
          <div className="guided-tour-complete-seal">
            <TourMascot size={60} mood="celebrate" />
          </div>

          <span className="guided-tour-complete-eyebrow">
            {activeTour.mode === 'full'
              ? 'เสร็จสิ้นการนำชมระบบครบทุกส่วน'
              : 'เสร็จสิ้นการนำชมหัวข้อนี้'}
          </span>

          <h2
            id="guided-tour-complete-title"
            className="guided-tour-complete-title"
          >
            {activeTour.mode === 'full'
              ? 'คุณได้เรียนรู้การใช้งานครบทุกหน้าแล้ว'
              : `เสร็จสิ้น: ${finishedSection?.shortTitle ?? 'การนำชมหน้านี้'}`}
          </h2>

          <p className="guided-tour-complete-desc">
            {activeTour.mode === 'full'
              ? `ครอบคลุมครบทั้ง ${activeTour.sections.length} ส่วนงาน (${activeTour.flatSteps.length} จุดสำคัญ) สามารถเริ่มต้นปฏิบัติงานจริง หรือกลับมาทบทวนที่หน้าคู่มือได้ทุกเมื่อ`
              : 'คุณได้ตรวจสอบตำแหน่งปุ่มและขั้นตอนสำคัญของหน้านี้ครบถ้วนแล้ว สามารถดำเนินการต่อในหัวข้อถัดไป หรือเริ่มใช้งานหน้านี้ได้ทันที'}
          </p>

          <div className="guided-tour-complete-actions">
            {nextSectionAfterComplete && (
              <button
                type="button"
                className="guided-tour-btn guided-tour-btn--primary"
                onClick={() =>
                  startSectionTour(
                    activeTour.audience,
                    nextSectionAfterComplete.id,
                    activeTour.returnPath,
                  )
                }
              >
                <span>นำชมส่วนถัดไป: {nextSectionAfterComplete.shortTitle}</span>
                <ArrowRightIcon />
              </button>
            )}

            <button
              type="button"
              className={`guided-tour-btn ${
                nextSectionAfterComplete
                  ? 'guided-tour-btn--secondary'
                  : 'guided-tour-btn--primary'
              }`}
              onClick={() => endTour(false)}
            >
              เริ่มใช้งานหน้านี้
            </button>

            <button
              type="button"
              className="guided-tour-btn guided-tour-btn--ghost"
              onClick={() => endTour(true)}
            >
              กลับไปหน้าคู่มือการใช้งาน
            </button>
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  if (!currentEntry) return null;

  const { section, step, stepIndexInSection, totalStepsInSection } = currentEntry;
  const sectionStartGlobalIdx = activeTour.currentIndex - stepIndexInSection;
  const progressPct = Math.round(
    ((activeTour.currentIndex + 1) / activeTour.flatSteps.length) * 100,
  );
  const isFirst = activeTour.currentIndex === 0;
  const isLast = activeTour.currentIndex === activeTour.flatSteps.length - 1;

  const isMobileViewport = viewport.w < 720;

  // Compute spotlight cutout clamped strictly inside visible viewport bounds
  const spotPad = isMobileViewport ? 5 : 8;
  const rawSpotRect: BoxRect | null = (() => {
    if (!targetRect) return null;
    const rawLeft = Math.max(6, targetRect.left - spotPad);
    const rawTop = Math.max(6, targetRect.top - spotPad);
    const rawRight = Math.min(
      viewport.w - 6,
      targetRect.left + targetRect.width + spotPad,
    );
    const rawBottom = Math.min(
      viewport.h - 6,
      targetRect.top + targetRect.height + spotPad,
    );
    if (rawRight - rawLeft < 12 || rawBottom - rawTop < 12) {
      return null;
    }
    return {
      left: rawLeft,
      top: rawTop,
      width: rawRight - rawLeft,
      height: rawBottom - rawTop,
    };
  })();

  const showingInlineFallback = !rawSpotRect && !isSearchingTarget;
  const effectiveCardW = showingInlineFallback
    ? Math.min(520, viewport.w - 24)
    : isMobileViewport
      ? Math.min(368, viewport.w - 20)
      : Math.min(430, viewport.w - 32);

  const placement = computeCardPosition(
    rawSpotRect,
    effectiveCardW,
    cardSize.h,
    viewport.w,
    viewport.h,
    step.pointerSide ?? 'auto',
  );

  const cardRect: BoxRect = {
    left: placement.left,
    top: placement.top,
    width: effectiveCardW,
    height: cardSize.h,
  };

  // On mobile, cap very tall spotlight cutouts so they never collide behind the docked guide card
  const spotRect: BoxRect | null = (() => {
    if (!rawSpotRect) return null;
    if (!isMobileViewport) return rawSpotRect;
    const minClearance = 16;
    if (placement.side === 'bottom') {
      const maxBottom = cardRect.top - minClearance;
      if (rawSpotRect.top + rawSpotRect.height > maxBottom && maxBottom - rawSpotRect.top >= 44) {
        return {
          ...rawSpotRect,
          height: Math.round(maxBottom - rawSpotRect.top),
        };
      }
    } else if (placement.side === 'top') {
      const minTop = cardRect.top + cardRect.height + minClearance;
      const rawBottom = rawSpotRect.top + rawSpotRect.height;
      if (rawSpotRect.top < minTop && rawBottom - minTop >= 44) {
        return {
          ...rawSpotRect,
          top: Math.round(minTop),
          height: Math.round(rawBottom - minTop),
        };
      }
    }
    return rawSpotRect;
  })();

  const arrow = spotRect ? computeCurvedArrow(cardRect, spotRect) : null;

  const badgeTop = spotRect
    ? spotRect.top > 44
      ? spotRect.top - 15
      : Math.min(viewport.h - 24, spotRect.top + spotRect.height + 15)
    : 0;
  const badgeLeft = spotRect
    ? clamp(spotRect.left + spotRect.width / 2, 92, viewport.w - 92)
    : 0;

  // Avoid overlapping the target pointer pill with the docked guide card on compact phone screens
  const showTargetTag = Boolean(
    spotRect &&
      (!isMobileViewport ||
        badgeTop < cardRect.top - 18 ||
        badgeTop > cardRect.top + cardRect.height + 18),
  );

  return createPortal(
    <div
      className="guided-tour-layer"
      role="dialog"
      aria-modal="true"
      aria-label={`ระบบนำชมการใช้งาน: ${step.title}`}
    >
      {/* Full-screen SVG Backdrop with Precision Spotlight Cutout + Curved Pointing Arrow */}
      <svg
        className="guided-tour-svg"
        width={viewport.w}
        height={viewport.h}
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        aria-hidden="true"
      >
        <defs>
          <mask id="guided-tour-spotlight-mask">
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="#ffffff" />
            {spotRect && (
              <rect
                x={spotRect.left}
                y={spotRect.top}
                width={spotRect.width}
                height={spotRect.height}
                rx="14"
                fill="#000000"
                className="guided-tour-cutout"
              />
            )}
          </mask>
          <filter id="guided-tour-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#09152b" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Refined Translucent Navy Scrim */}
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          fill="rgba(9, 17, 34, 0.58)"
          mask="url(#guided-tour-spotlight-mask)"
        />

        {/* Crisp Double-Line Executive Focus Frame */}
        {spotRect && (
          <g className="guided-tour-frame-group">
            <rect
              x={spotRect.left}
              y={spotRect.top}
              width={spotRect.width}
              height={spotRect.height}
              rx="14"
              fill="none"
              stroke="rgba(255, 255, 255, 0.94)"
              strokeWidth="4.5"
            />
            <rect
              x={spotRect.left}
              y={spotRect.top}
              width={spotRect.width}
              height={spotRect.height}
              rx="14"
              fill="none"
              stroke="#2563eb"
              strokeWidth="2.4"
              className="guided-tour-frame-ring"
            />
          </g>
        )}

        {/* Precision Curved Pointing Arrow from Guide Card to Highlighted Element */}
        {arrow && (
          <g className="guided-tour-arrow-group" filter="url(#guided-tour-shadow)">
            <path
              d={arrow.pathD}
              fill="none"
              stroke="rgba(255, 255, 255, 0.96)"
              strokeWidth={isMobileViewport ? '5.6' : '7'}
              strokeLinecap="round"
            />
            <path
              d={arrow.pathD}
              fill="none"
              stroke="#1d4ed8"
              strokeWidth={isMobileViewport ? '2.9' : '3.6'}
              strokeLinecap="round"
              className="guided-tour-arrow-stroke"
            />
            <g
              transform={`translate(${arrow.tipX}, ${arrow.tipY}) rotate(${arrow.angleDeg})`}
            >
              <path
                d={
                  isMobileViewport
                    ? 'M -12 -7 L 3 0 L -12 7 L -8.5 0 Z'
                    : 'M -14 -8.5 L 4 0 L -14 8.5 L -10 0 Z'
                }
                fill="#1d4ed8"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </g>
          </g>
        )}
      </svg>

      {/* Dignified Target Pointer Label anchored cleanly beside the spotlight */}
      {showTargetTag && (
        <div
          className="guided-tour-target-tag"
          style={{ left: `${badgeLeft}px`, top: `${badgeTop}px` }}
          aria-hidden="true"
        >
          <span className="guided-tour-target-tag__dot" />
          <span>{step.calloutLabel}</span>
        </div>
      )}

      {/* Executive Guided Walkthrough Card */}
      <div
        ref={cardRef}
        className="guided-tour-card"
        style={{
          left: `${placement.left}px`,
          top: `${placement.top}px`,
          width: `${effectiveCardW}px`,
        }}
      >
        <div className="guided-tour-card__accent" aria-hidden="true" />

        <div className="guided-tour-card__body">
          <div className="guided-tour-card__top">
            <div className="guided-tour-card__meta">
              <span className="guided-tour-section-pill">
                ส่วนที่ {section.orderNumber} · {section.shortTitle}
              </span>
              <span className="guided-tour-step-label">
                {isMobileViewport
                  ? `${stepIndexInSection + 1}/${totalStepsInSection}`
                  : `ขั้นตอน ${stepIndexInSection + 1}/${totalStepsInSection}${
                      activeTour.mode === 'full'
                        ? ` (ทั้งหมด ${activeTour.currentIndex + 1}/${activeTour.flatSteps.length})`
                        : ''
                    }`}
              </span>
            </div>

            <div className="guided-tour-card__win-btns">
              <button
                type="button"
                className="guided-tour-manual-link"
                onClick={() => endTour(true)}
                title="กลับไปหน้าคู่มือการใช้งาน"
              >
                คู่มือ
              </button>
              <button
                type="button"
                className="guided-tour-close"
                onClick={() => endTour(false)}
                aria-label="ปิดระบบนำชมการใช้งาน"
                title="ปิด (Esc)"
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          {/* Clean Hairline Progress Bar */}
          <div
            className="guided-tour-progress-track"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="guided-tour-progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Guide Emblem + Formal Concise Guidance */}
          <div className="guided-tour-content-row">
            <div className="guided-tour-emblem-wrap">
              <TourMascot size={42} mood="happy" />
            </div>
            <div className="guided-tour-text">
              <h3 className="guided-tour-text__title">{step.title}</h3>
              <p className="guided-tour-text__desc">{step.description}</p>
            </div>
          </div>

          {/* Seamless Annotated Visual Preview Fallback (when element is unavailable / empty state) */}
          {showingInlineFallback && (
            <div className="guided-tour-inline-visual">
              <VisualScreenScene
                sceneKey={step.sceneKey}
                mode="interactive"
                activeHotspot={step.hotspot}
                calloutLabel={step.calloutLabel}
              />
            </div>
          )}

          {/* Subtle Formal Tip Callout */}
          {step.tip && (
            <div className="guided-tour-tip">
              <span className="guided-tour-tip__icon" aria-hidden="true">
                <LightbulbIcon />
              </span>
              <span className="guided-tour-tip__text">
                <strong>ข้อแนะนำ:</strong> {step.tip}
              </span>
            </div>
          )}

          {/* Footer Controls */}
          <div className="guided-tour-card__footer">
            <button
              type="button"
              className="guided-tour-nav-btn guided-tour-nav-btn--prev"
              disabled={isFirst}
              onClick={prevStep}
            >
              <ArrowLeftIcon />
              <span>ก่อนหน้า</span>
            </button>

            <div className="guided-tour-dots" aria-label="ข้ามไปยังขั้นตอนในส่วนนี้">
              {section.steps.map((s, idx) => {
                const isActive = idx === stepIndexInSection;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`guided-tour-dot ${
                      isActive ? 'guided-tour-dot--active' : ''
                    }`}
                    onClick={() => goToStep(sectionStartGlobalIdx + idx)}
                    aria-label={`ขั้นตอนที่ ${idx + 1}: ${s.title}`}
                    aria-current={isActive ? 'step' : undefined}
                  />
                );
              })}
            </div>

            <button
              type="button"
              className="guided-tour-nav-btn guided-tour-nav-btn--next"
              onClick={nextStep}
            >
              <span>{isLast ? 'เสร็จสิ้น' : 'ถัดไป'}</span>
              {!isLast && <ArrowRightIcon />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
