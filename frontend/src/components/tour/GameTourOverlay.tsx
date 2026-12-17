import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTour } from '../../context/TourContext';
import type { ManualAudience } from '../../data/manualContent';
import { getMissionsForRole } from '../../data/tourMissions';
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
  const pad = 14;
  const gap = 28;

  if (!target) {
    return {
      left: Math.round((vw - cardW) / 2),
      top: Math.round(Math.max(pad, (vh - cardH) / 2)),
      side: 'center',
    };
  }

  // Mobile layout: dock cleanly top or bottom away from spotlight
  if (vw < 720) {
    const targetCenterY = target.top + target.height / 2;
    const placeBottom = targetCenterY < vh * 0.52;
    const left = clamp(Math.round((vw - cardW) / 2), pad, vw - cardW - pad);
    const top = placeBottom
      ? Math.max(pad, vh - cardH - pad)
      : pad;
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
      // Pick the direction with maximum available space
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

  // Determine which side of card faces target
  const dx = tCx - cCx;
  const dy = tCy - cCy;

  // Skip arrow if card overlaps the target significantly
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
      // Target is ABOVE card
      startX = clamp(tCx, cardRect.left + 36, cardRect.left + cardRect.width - 36);
      startY = cardRect.top - 2;
      tipX = clamp(startX, targetRect.left + 20, targetRect.left + targetRect.width - 20);
      tipY = targetRect.top + targetRect.height + targetPad;
    } else {
      // Target is BELOW card
      startX = clamp(tCx, cardRect.left + 36, cardRect.left + cardRect.width - 36);
      startY = cardRect.top + cardRect.height + 2;
      tipX = clamp(startX, targetRect.left + 20, targetRect.left + targetRect.width - 20);
      tipY = targetRect.top - targetPad;
    }
  } else if (dx < 0) {
    // Target is LEFT of card
    startX = cardRect.left - 2;
    startY = clamp(tCy, cardRect.top + 36, cardRect.top + cardRect.height - 36);
    tipX = targetRect.left + targetRect.width + targetPad;
    tipY = clamp(startY, targetRect.top + 20, targetRect.top + targetRect.height - 20);
  } else {
    // Target is RIGHT of card
    startX = cardRect.left + cardRect.width + 2;
    startY = clamp(tCy, cardRect.top + 36, cardRect.top + cardRect.height - 36);
    tipX = targetRect.left - targetPad;
    tipY = clamp(startY, targetRect.top + 20, targetRect.top + targetRect.height - 20);
  }

  const dist = Math.hypot(tipX - startX, tipY - startY);
  if (dist < 18) return null;

  const midX = (startX + tipX) / 2;
  const midY = (startY + tipY) / 2;
  // Subtle organic curve perpendicular to vector
  const bend = Math.min(34, dist * 0.22);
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

function LiveTourOverlayView() {
  const {
    liveTour,
    nextLiveStep,
    prevLiveStep,
    endLiveTour,
    startMissionLiveTour,
  } = useTour();
  const navigate = useNavigate();
  const location = useLocation();

  const [viewport, setViewport] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));
  const [targetRect, setTargetRect] = useState<BoxRect | null>(null);
  const [isSearchingTarget, setIsSearchingTarget] = useState(true);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState({ w: 400, h: 255 });
  const clickedStepKeyRef = useRef<string | null>(null);
  const scrolledStepKeyRef = useRef<string | null>(null);

  const currentEntry = liveTour ? liveTour.flatSteps[liveTour.currentIndex] : null;
  const stepKey = liveTour && currentEntry ? `${liveTour.currentIndex}:${currentEntry.step.id}` : '';

  // Reset per-step one-shot refs whenever active step changes
  useEffect(() => {
    clickedStepKeyRef.current = null;
    scrolledStepKeyRef.current = null;
  }, [stepKey]);

  // Keep viewport updated
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    if (!liveTour) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        endLiveTour(false);
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        if (!liveTour.completed) {
          event.preventDefault();
          nextLiveStep();
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevLiveStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [liveTour, nextLiveStep, prevLiveStep, endLiveTour]);

  // Auto-navigate to the step's route if not already there
  useEffect(() => {
    if (!liveTour || liveTour.completed || !currentEntry) return;
    if (location.pathname !== currentEntry.step.routePath) {
      setTargetRect(null);
      setIsSearchingTarget(true);
      navigate(currentEntry.step.routePath);
    }
  }, [liveTour, currentEntry, location.pathname, navigate]);

  // Discover target element, auto-click tab if required, scroll into view, and track rect
  useEffect(() => {
    if (!liveTour || liveTour.completed || !currentEntry) {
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

      // Auto-switch tab / trigger preparatory click once per step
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

        // Smooth scroll into comfortable viewport area once per step
        if (scrolledStepKeyRef.current !== stepKey) {
          scrolledStepKeyRef.current = stepKey;
          const rect = found.getBoundingClientRect();
          const vh = window.innerHeight;
          const isComfortablyVisible = rect.top >= 74 && rect.bottom <= vh - 96;
          if (!isComfortablyVisible) {
            found.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
              inline: 'nearest',
            });
          }
        }

        measure();

        if (!resizeObserver && typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => measure());
          resizeObserver.observe(found);
        }

        // Track smoothly for ~650ms while smooth scroll settles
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

    // Retry briefly for async page loads / tab switches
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
  }, [liveTour, currentEntry, location.pathname, stepKey]);

  // Measure actual dialogue card dimensions for precise placement & arrow geometry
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

  // Find next mission if in single-mission mode (for victory screen button)
  const nextMissionAfterComplete = useMemo(() => {
    if (!liveTour || !liveTour.completed || liveTour.mode !== 'mission') return null;
    const allMissions = getMissionsForRole(liveTour.audience);
    const currentId = liveTour.missions[0]?.id;
    const idx = allMissions.findIndex((m) => m.id === currentId);
    if (idx >= 0 && idx + 1 < allMissions.length) {
      return allMissions[idx + 1];
    }
    return null;
  }, [liveTour]);

  if (!liveTour) return null;

  // Victory / Mission Complete Celebration Screen
  if (liveTour.completed) {
    const completedMission = liveTour.missions[0];
    return createPortal(
      <div
        className="game-tour-victory-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-tour-victory-title"
      >
        <div className="game-tour-victory-card">
          <div className="game-tour-confetti" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>

          <div className="game-tour-victory-badge">
            <TourMascot size={76} mood="celebrate" />
          </div>

          <span className="game-tour-victory-pill">
            {liveTour.mode === 'full' ? '🏆 MISSION ALL CLEAR!' : '⭐ STAGE CLEAR!'}
          </span>

          <h2 id="game-tour-victory-title" className="game-tour-victory-title">
            {liveTour.mode === 'full'
              ? 'ผ่านการฝึกสอนครบทุกด่านแล้ว!'
              : `ผ่าน${completedMission?.title ?? 'ด่านนี้'}สำเร็จ!`}
          </h2>

          <p className="game-tour-victory-desc">
            {liveTour.mode === 'full'
              ? `เยี่ยมมาก! คุณได้ทัวร์ทำความรู้จักครบทั้ง ${liveTour.missions.length} ด่าน (${liveTour.flatSteps.length} จุดสำคัญ) พร้อมใช้งาน SiamIT Stock ได้อย่างคล่องแคล่วแล้ว`
              : 'คุณได้รู้จักปุ่มและขั้นตอนสำคัญในหน้านี้ครบแล้ว สามารถลุยใช้งานจริง หรือไปต่อด่านถัดไปได้เลย!'}
          </p>

          <div className="game-tour-victory-actions">
            {nextMissionAfterComplete && (
              <button
                type="button"
                className="game-tour-btn game-tour-btn--primary"
                onClick={() =>
                  startMissionLiveTour(
                    liveTour.audience,
                    nextMissionAfterComplete.id,
                    liveTour.returnPath,
                  )
                }
              >
                ไปด่านถัดไป: {nextMissionAfterComplete.shortTitle} →
              </button>
            )}

            <button
              type="button"
              className={`game-tour-btn ${
                nextMissionAfterComplete
                  ? 'game-tour-btn--secondary'
                  : 'game-tour-btn--primary'
              }`}
              onClick={() => endLiveTour(false)}
            >
              เริ่มใช้งานหน้านี้เลย
            </button>

            <button
              type="button"
              className="game-tour-btn game-tour-btn--ghost"
              onClick={() => endLiveTour(true)}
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

  const { mission, step, stepIndexInMission, totalStepsInMission } = currentEntry;
  const progressPct = Math.round(
    ((liveTour.currentIndex + 1) / liveTour.flatSteps.length) * 100,
  );
  const isFirst = liveTour.currentIndex === 0;
  const isLast = liveTour.currentIndex === liveTour.flatSteps.length - 1;

  // Compute spotlight padded hole clamped cleanly to visible viewport bounds
  const spotPad = 8;
  const spotRect: BoxRect | null = (() => {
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

  const effectiveCardW =
    viewport.w < 720 ? Math.min(440, viewport.w - 24) : Math.min(420, viewport.w - 32);

  const placement = computeCardPosition(
    spotRect,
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

  const arrow = spotRect ? computeCurvedArrow(cardRect, spotRect) : null;

  // Anchor bouncing callout badge near spotlight edge (away from card side)
  const badgeTop = spotRect
    ? spotRect.top > 48
      ? spotRect.top - 16
      : Math.min(viewport.h - 28, spotRect.top + spotRect.height + 16)
    : 0;
  const badgeLeft = spotRect
    ? clamp(spotRect.left + spotRect.width / 2, 92, viewport.w - 92)
    : 0;

  return createPortal(
    <div
      className="game-tour-layer"
      role="dialog"
      aria-modal="true"
      aria-label={`โหมดทัวร์แนะนำ: ${step.title}`}
    >
      {/* Full-screen SVG Backdrop with Spotlight Cutout + Dynamic Glowing Curved Arrow */}
      <svg
        className="game-tour-svg"
        width={viewport.w}
        height={viewport.h}
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        aria-hidden="true"
      >
        <defs>
          <mask id="game-tour-spotlight-mask">
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="#ffffff" />
            {spotRect && (
              <rect
                x={spotRect.left}
                y={spotRect.top}
                width={spotRect.width}
                height={spotRect.height}
                rx="16"
                fill="#000000"
                className="game-tour-cutout"
              />
            )}
          </mask>
          <linearGradient id="game-tour-arrow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>
          <filter id="game-tour-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Dimmed Scrim */}
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          fill="rgba(6, 12, 28, 0.72)"
          mask="url(#game-tour-spotlight-mask)"
        />

        {/* Spotlight Reticle Ring & Game Corner Brackets */}
        {spotRect && (
          <g className="game-tour-reticle-group">
            <rect
              x={spotRect.left}
              y={spotRect.top}
              width={spotRect.width}
              height={spotRect.height}
              rx="16"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="3"
              filter="url(#game-tour-glow)"
              className="game-tour-reticle-box"
            />
            {[
              `M ${spotRect.left - 5} ${spotRect.top + 16} L ${spotRect.left - 5} ${spotRect.top - 5} L ${spotRect.left + 16} ${spotRect.top - 5}`,
              `M ${spotRect.left + spotRect.width - 16} ${spotRect.top - 5} L ${spotRect.left + spotRect.width + 5} ${spotRect.top - 5} L ${spotRect.left + spotRect.width + 5} ${spotRect.top + 16}`,
              `M ${spotRect.left - 5} ${spotRect.top + spotRect.height - 16} L ${spotRect.left - 5} ${spotRect.top + spotRect.height + 5} L ${spotRect.left + 16} ${spotRect.top + spotRect.height + 5}`,
              `M ${spotRect.left + spotRect.width - 16} ${spotRect.top + spotRect.height + 5} L ${spotRect.left + spotRect.width + 5} ${spotRect.top + spotRect.height + 5} L ${spotRect.left + spotRect.width + 5} ${spotRect.top + spotRect.height - 16}`,
            ].map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
        )}

        {/* Dynamic Glowing Curved Arrow from Dialogue Card to Spotlighted Target */}
        {arrow && (
          <g filter="url(#game-tour-glow)">
            <path
              d={arrow.pathD}
              fill="none"
              stroke="rgba(2, 6, 23, 0.55)"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d={arrow.pathD}
              fill="none"
              stroke="url(#game-tour-arrow-grad)"
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeDasharray="11 7"
              className="game-tour-arrow-path"
            />
            <g
              transform={`translate(${arrow.tipX}, ${arrow.tipY}) rotate(${arrow.angleDeg})`}
            >
              <path
                d="M -16 -10 L 4 0 L -16 10 L -11 0 Z"
                fill="#fbbf24"
                stroke="#ffffff"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </g>
          </g>
        )}
      </svg>

      {/* Bouncing Target Callout Pill right beside the highlighted element */}
      {spotRect && (
        <div
          className="game-tour-target-pill"
          style={{ left: `${badgeLeft}px`, top: `${badgeTop}px` }}
          aria-hidden="true"
        >
          <span className="game-tour-target-pill__dot" />
          <span>{step.calloutLabel}</span>
        </div>
      )}

      {/* Floating Game Tutorial Dialogue HUD Card */}
      <div
        ref={cardRef}
        className="game-tour-card"
        style={{
          left: `${placement.left}px`,
          top: `${placement.top}px`,
          width: `${effectiveCardW}px`,
        }}
      >
        <div className="game-tour-card__top">
          <div className="game-tour-card__badges">
            <span className="game-tour-stage-badge">
              ด่าน {mission.stageNumber} · {mission.shortTitle}
            </span>
            <span className="game-tour-step-counter">
              จุดที่ {stepIndexInMission + 1}/{totalStepsInMission}
              {liveTour.mode === 'full'
                ? ` (รวม ${liveTour.currentIndex + 1}/${liveTour.flatSteps.length})`
                : ''}
            </span>
          </div>

          <div className="game-tour-card__win-btns">
            <button
              type="button"
              className="game-tour-manual-back"
              onClick={() => endLiveTour(true)}
              title="กลับไปหน้าคู่มือการใช้งาน"
            >
              คู่มือ
            </button>
            <button
              type="button"
              className="game-tour-close"
              onClick={() => endLiveTour(false)}
              aria-label="ปิดทัวร์แนะนำการใช้งาน"
              title="ปิดทัวร์ (Esc)"
            >
              ✕
            </button>
          </div>
        </div>

        {/* XP-style Progress Bar */}
        <div
          className="game-tour-xp-track"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="game-tour-xp-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Mascot + Dialogue Speech Body */}
        <div className="game-tour-dialogue-row">
          <div className="game-tour-avatar-wrap">
            <TourMascot size={50} mood={isLast ? 'excited' : 'happy'} />
          </div>
          <div className="game-tour-speech">
            <h3 className="game-tour-speech__title">{step.title}</h3>
            <p className="game-tour-speech__text">{step.dialogue}</p>
          </div>
        </div>

        {/* Visual Illustrated Fallback Preview if element isn't rendered on current page */}
        {!spotRect && !isSearchingTarget && (
          <div className="game-tour-fallback-scene">
            <VisualScreenScene
              sceneKey={step.sceneKey}
              mode="interactive"
              activeHotspot={step.hotspot}
              calloutLabel={step.calloutLabel}
            />
          </div>
        )}

        {/* Optional Pro-Tip Pill */}
        {step.tip && (
          <div className="game-tour-tip">
            <span className="game-tour-tip__tag">💡 เคล็ดลับ</span>
            <span>{step.tip}</span>
          </div>
        )}

        {/* Controls Footer */}
        <div className="game-tour-card__footer">
          <button
            type="button"
            className="game-tour-nav-btn game-tour-nav-btn--prev"
            disabled={isFirst}
            onClick={prevLiveStep}
          >
            ← ก่อนหน้า
          </button>

          <span className="game-tour-kbd-hint" aria-hidden="true">
            ใช้ปุ่ม ← / → ได้
          </span>

          <button
            type="button"
            className="game-tour-nav-btn game-tour-nav-btn--next"
            onClick={nextLiveStep}
          >
            {isLast
              ? liveTour.mode === 'full'
                ? 'จบการฝึกสอน 🎉'
                : 'ผ่านด่านนี้! ✓'
              : 'ถัดไป →'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function VisualTourModalView() {
  const { user } = useAuth();
  const {
    visualTour,
    completedMissionIds,
    selectVisualMission,
    selectVisualStep,
    nextVisualStep,
    prevVisualStep,
    closeVisualTour,
    startMissionLiveTour,
  } = useTour();

  const currentUserRole: ManualAudience = user?.role ?? 'user';

  useEffect(() => {
    if (!visualTour) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeVisualTour();
      } else if (event.key === 'ArrowRight') {
        if (!visualTour.completed) {
          event.preventDefault();
          nextVisualStep();
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevVisualStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visualTour, nextVisualStep, prevVisualStep, closeVisualTour]);

  const handleLaunchLive = useCallback(() => {
    if (!visualTour) return;
    const mission = visualTour.missions[visualTour.missionIndex];
    if (!mission) return;
    const returnPath = currentUserRole === 'admin' ? '/admin/manual' : '/user/manual';
    startMissionLiveTour(
      visualTour.audience,
      mission.id,
      returnPath,
      visualTour.stepIndex,
    );
  }, [visualTour, currentUserRole, startMissionLiveTour]);

  if (!visualTour) return null;

  const mission = visualTour.missions[visualTour.missionIndex];
  const step = mission?.steps[visualTour.stepIndex];
  if (!mission || !step) return null;

  const totalMissionSteps = mission.steps.length;
  const progressPct = Math.round(
    ((visualTour.stepIndex + 1) / totalMissionSteps) * 100,
  );
  const isFirstOverall =
    visualTour.missionIndex === 0 && visualTour.stepIndex === 0;
  const isLastStepInMission = visualTour.stepIndex === totalMissionSteps - 1;
  const isLastMission = visualTour.missionIndex === visualTour.missions.length - 1;
  const canLaunchLive = canVisitRoute(currentUserRole, mission.routePath);

  return createPortal(
    <div
      className="visual-tour-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visual-tour-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeVisualTour();
      }}
    >
      <div className="visual-tour-modal">
        {/* Top Game HUD Header */}
        <header className="visual-tour-head">
          <div className="visual-tour-head__left">
            <span className="visual-tour-mode-pill">🎮 โหมดภาพจำลองพร้อมลูกศร</span>
            <h2 id="visual-tour-heading" className="visual-tour-head__title">
              {mission.title}
            </h2>
          </div>

          <div className="visual-tour-head__right">
            {canLaunchLive && !visualTour.completed && (
              <button
                type="button"
                className="visual-tour-live-btn"
                onClick={handleLaunchLive}
              >
                🚀 ทัวร์บนหน้าจริง
              </button>
            )}
            <button
              type="button"
              className="game-tour-close"
              onClick={closeVisualTour}
              aria-label="ปิดหน้าต่างทัวร์ภาพแนะนำ"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Stage Switcher Tabs */}
        <div className="visual-tour-stages" role="tablist" aria-label="เลือกด่าน">
          {visualTour.missions.map((m, idx) => {
            const isSelected = idx === visualTour.missionIndex && !visualTour.completed;
            const isDone = completedMissionIds.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`visual-tour-stage-chip ${
                  isSelected ? 'visual-tour-stage-chip--active' : ''
                } ${isDone ? 'visual-tour-stage-chip--done' : ''}`}
                onClick={() => selectVisualMission(idx)}
              >
                <span className="visual-tour-stage-chip__num">
                  {isDone ? '✓' : m.stageNumber}
                </span>
                <span>{m.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {visualTour.completed ? (
          <div className="visual-tour-victory">
            <TourMascot size={78} mood="celebrate" />
            <span className="game-tour-victory-pill">🏆 จบทัวร์ภาพครบทุกด่านแล้ว!</span>
            <h3>เยี่ยมมาก! คุณเข้าใจภาพรวมครบทุกหน้าแล้ว</h3>
            <p>
              พร้อมลองลงสนามจริงแล้วหรือยัง? กดเริ่มทัวร์บนหน้าจริงเพื่อให้ลูกศรพาชมของจริงทีละปุ่มได้เลย!
            </p>
            <div className="visual-tour-victory__btns">
              {canVisitRoute(currentUserRole, visualTour.missions[0].routePath) && (
                <button
                  type="button"
                  className="game-tour-btn game-tour-btn--primary"
                  onClick={() => {
                    const returnPath =
                      currentUserRole === 'admin' ? '/admin/manual' : '/user/manual';
                    startMissionLiveTour(
                      visualTour.audience,
                      visualTour.missions[0].id,
                      returnPath,
                    );
                  }}
                >
                  🚀 ลองทัวร์บนหน้าจริง
                </button>
              )}
              <button
                type="button"
                className="game-tour-btn game-tour-btn--secondary"
                onClick={() => selectVisualMission(0)}
              >
                ดูซ้ำตั้งแต่ด่าน 1
              </button>
              <button
                type="button"
                className="game-tour-btn game-tour-btn--ghost"
                onClick={closeVisualTour}
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        ) : (
          <div className="visual-tour-body">
            {/* Big Illustrated Interactive Screen with Spotlight + Bouncing Curved Arrow + Pins */}
            <div className="visual-tour-stage-frame">
              <VisualScreenScene
                sceneKey={step.sceneKey}
                mode="interactive"
                activeHotspot={step.hotspot}
                calloutLabel={step.calloutLabel}
                steps={mission.steps}
                activeStepIndex={visualTour.stepIndex}
                onSelectStep={selectVisualStep}
              />
              <p className="visual-tour-pin-hint">
                💡 แตะที่ตัวเลขสีน้ำเงินบนภาพเพื่อสลับดูจุดแนะนำแต่ละจุดได้ทันที
              </p>
            </div>

            {/* Game Guide Dialogue Deck */}
            <div className="visual-tour-dialogue-deck">
              <div className="visual-tour-deck-top">
                <span className="game-tour-stage-badge">
                  จุดที่ {visualTour.stepIndex + 1} / {totalMissionSteps}
                </span>
                <div className="visual-tour-dots" aria-hidden="true">
                  {mission.steps.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`visual-tour-dot ${
                        idx === visualTour.stepIndex ? 'visual-tour-dot--active' : ''
                      }`}
                      onClick={() => selectVisualStep(idx)}
                      aria-label={`ไปยังจุดที่ ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>

              <div className="game-tour-xp-track">
                <div
                  className="game-tour-xp-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="game-tour-dialogue-row">
                <div className="game-tour-avatar-wrap">
                  <TourMascot
                    size={54}
                    mood={isLastStepInMission ? 'excited' : 'happy'}
                  />
                </div>
                <div className="game-tour-speech">
                  <h3 className="game-tour-speech__title">{step.title}</h3>
                  <p className="game-tour-speech__text">{step.dialogue}</p>
                </div>
              </div>

              {step.tip && (
                <div className="game-tour-tip">
                  <span className="game-tour-tip__tag">💡 เคล็ดลับ</span>
                  <span>{step.tip}</span>
                </div>
              )}

              <div className="game-tour-card__footer">
                <button
                  type="button"
                  className="game-tour-nav-btn game-tour-nav-btn--prev"
                  disabled={isFirstOverall}
                  onClick={prevVisualStep}
                >
                  ← ก่อนหน้า
                </button>

                <span className="game-tour-kbd-hint" aria-hidden="true">
                  กด ← / → เพื่อเลื่อน
                </span>

                <button
                  type="button"
                  className="game-tour-nav-btn game-tour-nav-btn--next"
                  onClick={nextVisualStep}
                >
                  {isLastStepInMission
                    ? isLastMission
                      ? 'จบครบทุกด่าน! 🎉'
                      : 'ผ่านด่านนี้ · ไปด่านถัดไป →'
                    : 'จุดถัดไป →'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export default function GameTourOverlay() {
  return (
    <>
      <LiveTourOverlayView />
      <VisualTourModalView />
    </>
  );
}
