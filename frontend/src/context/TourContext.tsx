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
  getMissionsForRole,
  type TourMission,
  type TourStep,
} from '../data/tourMissions';

const PROGRESS_STORAGE_KEY = 'siamit_game_tour_completed_v1';

export interface FlattenedLiveStep {
  mission: TourMission;
  step: TourStep;
  stepIndexInMission: number;
  totalStepsInMission: number;
  globalIndex: number;
  totalGlobalSteps: number;
}

export interface LiveTourState {
  mode: 'full' | 'mission';
  audience: ManualAudience;
  missions: TourMission[];
  flatSteps: FlattenedLiveStep[];
  currentIndex: number;
  returnPath: string;
  completed: boolean;
}

export interface VisualTourState {
  audience: ManualAudience;
  missions: TourMission[];
  missionIndex: number;
  stepIndex: number;
  completed: boolean;
}

interface TourContextValue {
  liveTour: LiveTourState | null;
  visualTour: VisualTourState | null;
  completedMissionIds: string[];
  startFullLiveTour: (audience: ManualAudience, returnPath?: string) => void;
  startMissionLiveTour: (
    audience: ManualAudience,
    missionId: string,
    returnPath?: string,
    initialStepIndex?: number,
  ) => void;
  nextLiveStep: () => void;
  prevLiveStep: () => void;
  goToLiveStep: (index: number) => void;
  endLiveTour: (goBackToManual?: boolean) => void;
  openVisualTour: (
    audience: ManualAudience,
    missionId?: string,
    initialStepIndex?: number,
  ) => void;
  selectVisualMission: (missionIndex: number) => void;
  selectVisualStep: (stepIndex: number) => void;
  nextVisualStep: () => void;
  prevVisualStep: () => void;
  closeVisualTour: () => void;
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

function flattenMissions(missions: TourMission[]): FlattenedLiveStep[] {
  const flat: FlattenedLiveStep[] = [];
  let globalIndex = 0;
  const totalGlobalSteps = missions.reduce((sum, m) => sum + m.steps.length, 0);

  for (const mission of missions) {
    mission.steps.forEach((step, idx) => {
      flat.push({
        mission,
        step,
        stepIndexInMission: idx,
        totalStepsInMission: mission.steps.length,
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
  const [liveTour, setLiveTour] = useState<LiveTourState | null>(null);
  const [visualTour, setVisualTour] = useState<VisualTourState | null>(null);

  const completedMissionIds = useMemo(
    () => completedMap[userKey] ?? [],
    [completedMap, userKey],
  );

  // Stop active tours if user signs out or hits /login
  useEffect(() => {
    if (!user || location.pathname === '/login') {
      setLiveTour(null);
      setVisualTour(null);
    }
  }, [user, location.pathname]);

  const markMissionsDone = useCallback(
    (missionIds: string[]) => {
      if (missionIds.length === 0) return;
      setCompletedMap((prev) => {
        const existing = new Set(prev[userKey] ?? []);
        let changed = false;
        for (const id of missionIds) {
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

  const startFullLiveTour = useCallback(
    (audience: ManualAudience, returnPath?: string) => {
      const missions = getMissionsForRole(audience);
      const flatSteps = flattenMissions(missions);
      if (flatSteps.length === 0) return;
      setVisualTour(null);
      setLiveTour({
        mode: 'full',
        audience,
        missions,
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

  const startMissionLiveTour = useCallback(
    (
      audience: ManualAudience,
      missionId: string,
      returnPath?: string,
      initialStepIndex = 0,
    ) => {
      const allMissions = getMissionsForRole(audience);
      const target = allMissions.find((m) => m.id === missionId) ?? allMissions[0];
      if (!target) return;
      const flatSteps = flattenMissions([target]);
      if (flatSteps.length === 0) return;
      const clampedStart = Math.max(
        0,
        Math.min(flatSteps.length - 1, initialStepIndex),
      );
      setVisualTour(null);
      setLiveTour({
        mode: 'mission',
        audience,
        missions: [target],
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

  const nextLiveStep = useCallback(() => {
    setLiveTour((prev) => {
      if (!prev || prev.completed) return prev;
      const currentEntry = prev.flatSteps[prev.currentIndex];
      const nextIndex = prev.currentIndex + 1;

      // Mark current mission complete when finishing its last step
      if (
        currentEntry &&
        currentEntry.stepIndexInMission === currentEntry.totalStepsInMission - 1
      ) {
        markMissionsDone([currentEntry.mission.id]);
      }

      if (nextIndex >= prev.flatSteps.length) {
        markMissionsDone(prev.missions.map((m) => m.id));
        return { ...prev, completed: true };
      }

      return { ...prev, currentIndex: nextIndex };
    });
  }, [markMissionsDone]);

  const prevLiveStep = useCallback(() => {
    setLiveTour((prev) => {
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

  const goToLiveStep = useCallback((index: number) => {
    setLiveTour((prev) => {
      if (!prev) return prev;
      const clamped = Math.max(0, Math.min(prev.flatSteps.length - 1, index));
      return { ...prev, completed: false, currentIndex: clamped };
    });
  }, []);

  const endLiveTour = useCallback(
    (goBackToManual = false) => {
      setLiveTour((prev) => {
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

  const openVisualTour = useCallback(
    (
      audience: ManualAudience,
      missionId?: string,
      initialStepIndex = 0,
    ) => {
      const missions = getMissionsForRole(audience);
      if (missions.length === 0) return;
      const foundIdx = missionId
        ? missions.findIndex((m) => m.id === missionId)
        : 0;
      const missionIndex = foundIdx >= 0 ? foundIdx : 0;
      const mission = missions[missionIndex];
      const stepIndex = Math.max(
        0,
        Math.min(mission.steps.length - 1, initialStepIndex),
      );
      setLiveTour(null);
      setVisualTour({
        audience,
        missions,
        missionIndex,
        stepIndex,
        completed: false,
      });
    },
    [],
  );

  const selectVisualMission = useCallback((missionIndex: number) => {
    setVisualTour((prev) => {
      if (!prev) return prev;
      const clamped = Math.max(
        0,
        Math.min(prev.missions.length - 1, missionIndex),
      );
      return { ...prev, missionIndex: clamped, stepIndex: 0, completed: false };
    });
  }, []);

  const selectVisualStep = useCallback((stepIndex: number) => {
    setVisualTour((prev) => {
      if (!prev) return prev;
      const mission = prev.missions[prev.missionIndex];
      if (!mission) return prev;
      const clamped = Math.max(
        0,
        Math.min(mission.steps.length - 1, stepIndex),
      );
      return { ...prev, stepIndex: clamped, completed: false };
    });
  }, []);

  const nextVisualStep = useCallback(() => {
    setVisualTour((prev) => {
      if (!prev) return prev;
      const mission = prev.missions[prev.missionIndex];
      if (!mission) return prev;

      if (prev.stepIndex + 1 < mission.steps.length) {
        return { ...prev, stepIndex: prev.stepIndex + 1, completed: false };
      }

      // Finished current mission
      markMissionsDone([mission.id]);

      if (prev.missionIndex + 1 < prev.missions.length) {
        return {
          ...prev,
          missionIndex: prev.missionIndex + 1,
          stepIndex: 0,
          completed: false,
        };
      }

      return { ...prev, completed: true };
    });
  }, [markMissionsDone]);

  const prevVisualStep = useCallback(() => {
    setVisualTour((prev) => {
      if (!prev) return prev;
      if (prev.completed) {
        return { ...prev, completed: false };
      }
      if (prev.stepIndex > 0) {
        return { ...prev, stepIndex: prev.stepIndex - 1 };
      }
      if (prev.missionIndex > 0) {
        const prevMission = prev.missions[prev.missionIndex - 1];
        return {
          ...prev,
          missionIndex: prev.missionIndex - 1,
          stepIndex: Math.max(0, prevMission.steps.length - 1),
        };
      }
      return prev;
    });
  }, []);

  const closeVisualTour = useCallback(() => {
    setVisualTour(null);
  }, []);

  const resetProgress = useCallback(() => {
    setCompletedMap((prev) => {
      const next = { ...prev, [userKey]: [] };
      saveCompletedMap(next);
      return next;
    });
  }, [userKey]);

  const value = useMemo<TourContextValue>(
    () => ({
      liveTour,
      visualTour,
      completedMissionIds,
      startFullLiveTour,
      startMissionLiveTour,
      nextLiveStep,
      prevLiveStep,
      goToLiveStep,
      endLiveTour,
      openVisualTour,
      selectVisualMission,
      selectVisualStep,
      nextVisualStep,
      prevVisualStep,
      closeVisualTour,
      resetProgress,
    }),
    [
      liveTour,
      visualTour,
      completedMissionIds,
      startFullLiveTour,
      startMissionLiveTour,
      nextLiveStep,
      prevLiveStep,
      goToLiveStep,
      endLiveTour,
      openVisualTour,
      selectVisualMission,
      selectVisualStep,
      nextVisualStep,
      prevVisualStep,
      closeVisualTour,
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
