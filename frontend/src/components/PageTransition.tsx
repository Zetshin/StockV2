import type { ReactNode } from 'react';
import { useNavigationMotion } from '../context/NavigationMotionContext';

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

/**
 * Wraps route content with a smooth, dimensional, direction-aware entrance transition.
 * Uses `animation-fill-mode: backwards` ending at `transform: none` so fixed-position
 * modals, sticky headers, and floating bars inside pages are never trapped.
 */
export default function PageTransition({ children, className = '' }: PageTransitionProps) {
  const { pathname, direction } = useNavigationMotion();

  return (
    <div
      key={pathname}
      className={`page-transition page-transition--${direction} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
