import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { ManualAudience } from '../data/manualContent';
import {
  getTourSectionsForRole,
  type TourSectionGuide,
  type TourStep,
} from '../data/tourMissions';

const PROGRESS_STORAGE_KEY = 'siamit_guided_tour_completed_v1';

export interface FlattenedTourStep {
  section: TourSectionGuide;
  step: TourStep;
  stepIndexInSection: number;
  totalStepsInSection: number;
  globalIndex: number;
  totalGlobalSteps: number;
}

export interface ActiveTourState {
  mode: 'full' | 'section';
  audience: ManualAudience;
  sections: TourSectionGuide[];
  flatSteps: FlattenedTourStep[];
  currentIndex: number;
  returnPath: string;
  completed: boolean;
}

interface TourContextValue {
  activeTour: ActiveTourState | null;
  completedSectionIds: string[];
  startFullTour: (audience: ManualAudience, returnPath?: string) => void;
  startSectionTour: (
    audience: ManualAudience,
    sectionTourId: string,
    returnPath?: string,
    initialStepIndex?: number,
  ) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (index: number) => void;
  endTour: (goBackToManual?: boolean) => void;
  resetProgress: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

function loadCompletedMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, string[]>;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function saveCompletedMap(map: Record<string, string[]>): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors
  }
}

function flattenSections(sections: TourSectionGuide[]): FlattenedTourStep[] {
  const flat: FlattenedTourStep[] = [];
  let globalIndex = 0;
  const totalGlobalSteps = sections.reduce((sum, s) => sum + s.steps.length, 0);

  for (const section of sections) {
    section.steps.forEach((step, idx) => {
      flat.push({
        section,
        step,
        stepIndexInSection: idx,
        totalStepsInSection: section.steps.length,
        globalIndex,
        totalGlobalSteps,
      });
      globalIndex += 1;
    });
  }
  return flat;
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const userKey = user?.id ? String(user.id) : 'guest';
  const [completedMap, setCompletedMap] = useState<Record<string, string[]>>(
    () => loadCompletedMap(),
  );
  const [activeTour, setActiveTour] = useState<ActiveTourState | null>(null);

  const completedSectionIds = useMemo(
    () => completedMap[userKey] ?? [],
    [completedMap, userKey],
  );

  // Stop active tour cleanly if user logs out or navigates to /login
  useEffect(() => {
    if (!user || location.pathname === '/login') {
      setActiveTour(null);
    }
  }, [user, location.pathname]);

  const markSectionsDone = useCallback(
    (sectionIds: string[]) => {
      if (sectionIds.length === 0) return;
      setCompletedMap((prev) => {
        const existing = new Set(prev[userKey] ?? []);
        let changed = false;
        for (const id of sectionIds) {
          if (!existing.has(id)) {
            existing.add(id);
            changed = true;
          }
        }
        if (!changed) return prev;
        const next = { ...prev, [userKey]: Array.from(existing) };
        saveCompletedMap(next);
        return next;
      });
    },
    [userKey],
  );

  const startFullTour = useCallback(
    (audience: ManualAudience, returnPath?: string) => {
      const sections = getTourSectionsForRole(audience);
      const flatSteps = flattenSections(sections);
      if (flatSteps.length === 0) return;
      setActiveTour({
        mode: 'full',
        audience,
        sections,
        flatSteps,
        currentIndex: 0,
        returnPath:
          returnPath ??
          (user?.role === 'admin' ? '/admin/manual' : '/user/manual'),
        completed: false,
      });
    },
    [user?.role],
  );

  const startSectionTour = useCallback(
    (
      audience: ManualAudience,
      sectionTourId: string,
      returnPath?: string,
      initialStepIndex = 0,
    ) => {
      const allSections = getTourSectionsForRole(audience);
      const target =
        allSections.find((s) => s.id === sectionTourId) ?? allSections[0];
      if (!target) return;
      const flatSteps = flattenSections([target]);
      if (flatSteps.length === 0) return;
      const clampedStart = Math.max(
        0,
        Math.min(flatSteps.length - 1, initialStepIndex),
      );
      setActiveTour({
        mode: 'section',
        audience,
        sections: [target],
        flatSteps,
        currentIndex: clampedStart,
        returnPath:
          returnPath ??
          (user?.role === 'admin' ? '/admin/manual' : '/user/manual'),
        completed: false,
      });
    },
    [user?.role],
  );

  const nextStep = useCallback(() => {
    setActiveTour((prev) => {
      if (!prev || prev.completed) return prev;
      const currentEntry = prev.flatSteps[prev.currentIndex];
      const nextIndex = prev.currentIndex + 1;

      if (
        currentEntry &&
        currentEntry.stepIndexInSection === currentEntry.totalStepsInSection - 1
      ) {
        markSectionsDone([currentEntry.section.id]);
      }

      if (nextIndex >= prev.flatSteps.length) {
        markSectionsDone(prev.sections.map((s) => s.id));
        return { ...prev, completed: true };
      }

      return { ...prev, currentIndex: nextIndex };
    });
  }, [markSectionsDone]);

  const prevStep = useCallback(() => {
    setActiveTour((prev) => {
      if (!prev) return prev;
      if (prev.completed) {
        return {
          ...prev,
          completed: false,
          currentIndex: Math.max(0, prev.flatSteps.length - 1),
        };
      }
      if (prev.currentIndex <= 0) return prev;
      return { ...prev, currentIndex: prev.currentIndex - 1 };
    });
  }, []);

  const goToStep = useCallback((index: number) => {
    setActiveTour((prev) => {
      if (!prev) return prev;
      const clamped = Math.max(0, Math.min(prev.flatSteps.length - 1, index));
      return { ...prev, completed: false, currentIndex: clamped };
    });
  }, []);

  const endTour = useCallback(
    (goBackToManual = false) => {
      setActiveTour((prev) => {
        if (goBackToManual && prev?.returnPath) {
          window.setTimeout(() => {
            navigate(prev.returnPath);
          }, 0);
        }
        return null;
      });
    },
    [navigate],
  );

  const resetProgress = useCallback(() => {
    setCompletedMap((prev) => {
      const next = { ...prev, [userKey]: [] };
      saveCompletedMap(next);
      return next;
    });
  }, [userKey]);

  const value = useMemo<TourContextValue>(
    () => ({
      activeTour,
      completedSectionIds,
      startFullTour,
      startSectionTour,
      nextStep,
      prevStep,
      goToStep,
      endTour,
      resetProgress,
    }),
    [
      activeTour,
      completedSectionIds,
      startFullTour,
      startSectionTour,
      nextStep,
      prevStep,
      goToStep,
      endTour,
      resetProgress,
    ],
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error('useTour must be used within a TourProvider');
  }
  return ctx;
}
