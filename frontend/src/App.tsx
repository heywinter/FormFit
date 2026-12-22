import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { AnimatePresence } from 'framer-motion';
import rawCatalog from './data/catalog.json';
import { rankWorkouts } from './engine/ranker';
import {
  appendFeedback,
  loadDefaultConstraints,
  loadFeedbackLog,
  loadSavedWorkoutIds,
  saveDefaultConstraints,
  saveSavedWorkoutIds,
} from './engine/storage';
import { useTheme } from './hooks/useTheme';
import { TopAppBar } from './components/TopAppBar';
import { ExclusionDrawer } from './components/ExclusionDrawer';
import { SavedDrawer } from './components/SavedDrawer';
import { CheckInSheet } from './components/CheckInSheet';
import { Snackbar } from './components/Snackbar';
import { SetupView } from './views/SetupView';
import { ShortlistView } from './views/ShortlistView';
import { PlayerView } from './views/PlayerView';
import type {
  CatalogFile,
  CheckInFeedback,
  FilterState,
  WorkoutRecord,
} from './types/workout';

type AppView = 'setup' | 'shortlist' | 'player';
type SheetName = 'exclusions' | 'saved' | 'checkin' | null;

interface NavHistoryState {
  ffNav: true;
  depth: number;
  view: AppView;
  workoutId: string | null;
  sheet: SheetName;
}

const catalog = rawCatalog as unknown as CatalogFile;

function hashForView(view: AppView, workoutId: string | null): string {
  if (view === 'shortlist') return '#shortlist';
  if (view === 'player' && workoutId) return `#player/${workoutId}`;
  return '#setup';
}

function readInitialNavState(): NavHistoryState {
  const existing = window.history.state as Partial<NavHistoryState> | null;
  if (existing && existing.ffNav === true && typeof existing.view === 'string') {
    return {
      ffNav: true,
      depth: typeof existing.depth === 'number' ? existing.depth : 0,
      view: existing.view,
      workoutId: existing.workoutId ?? null,
      sheet: existing.sheet ?? null,
    };
  }
  return {
    ffNav: true,
    depth: 0,
    view: 'setup',
    workoutId: null,
    sheet: null,
  };
}

export default function App() {
  const { preference, resolvedScheme, cyclePreference } = useTheme();

  const [view, setView] = useState<AppView>('setup');
  const [filters, setFilters] = useState<FilterState>(() => ({
    duration: '20',
    goal: 'strength',
    equipment: [],
    constraints: loadDefaultConstraints(),
    coachingStyle: 'any',
  }));
  const [visibleCount, setVisibleCount] = useState(3);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutRecord | null>(null);

  const [savedIds, setSavedIds] = useState<string[]>(loadSavedWorkoutIds);
  const [feedbackLog, setFeedbackLog] = useState<CheckInFeedback[]>(loadFeedbackLog);

  const [activeSheet, setActiveSheet] = useState<SheetName>(null);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const snackbarTimerRef = useRef<number | null>(null);

  // Refs for latest nav state inside single-registration popstate & Capacitor backButton listeners
  const navDepthRef = useRef(0);
  const viewRef = useRef<AppView>(view);
  const activeSheetRef = useRef<SheetName>(activeSheet);
  const activeWorkoutRef = useRef<WorkoutRecord | null>(activeWorkout);

  viewRef.current = view;
  activeSheetRef.current = activeSheet;
  activeWorkoutRef.current = activeWorkout;

  const showSnackbar = useCallback((msg: string) => {
    setSnackbarMessage(msg);
    if (snackbarTimerRef.current) window.clearTimeout(snackbarTimerRef.current);
    snackbarTimerRef.current = window.setTimeout(() => setSnackbarMessage(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (snackbarTimerRef.current) window.clearTimeout(snackbarTimerRef.current);
    };
  }, []);

  const applyNavState = useCallback((next: NavHistoryState) => {
    navDepthRef.current = next.depth;
    setView(next.view);
    setActiveSheet(next.sheet);
    if (next.view === 'player' && next.workoutId) {
      const found = catalog.workouts.find((w) => w.id === next.workoutId) ?? null;
      setActiveWorkout(found);
      if (!found) {
        setView('setup');
      }
    }
  }, []);

  const pushNavState = useCallback(
    (nextView: AppView, nextWorkout: WorkoutRecord | null, nextSheet: SheetName = null) => {
      const nextState: NavHistoryState = {
        ffNav: true,
        depth: navDepthRef.current + 1,
        view: nextView,
        workoutId: nextWorkout?.id ?? null,
        sheet: nextSheet,
      };
      window.history.pushState(nextState, '', hashForView(nextView, nextState.workoutId));
      navDepthRef.current = nextState.depth;
      setView(nextView);
      setActiveWorkout(nextWorkout);
      setActiveSheet(nextSheet);
    },
    [],
  );

  const replaceNavState = useCallback(
    (nextView: AppView, nextWorkout: WorkoutRecord | null, nextSheet: SheetName = null) => {
      const nextState: NavHistoryState = {
        ffNav: true,
        depth: navDepthRef.current,
        view: nextView,
        workoutId: nextWorkout?.id ?? null,
        sheet: nextSheet,
      };
      window.history.replaceState(nextState, '', hashForView(nextView, nextState.workoutId));
      setView(nextView);
      setActiveWorkout(nextWorkout);
      setActiveSheet(nextSheet);
    },
    [],
  );

  const openSheet = useCallback(
    (sheet: Exclude<SheetName, null>) => {
      if (activeSheetRef.current === sheet) return;
      if (activeSheetRef.current !== null) {
        replaceNavState(viewRef.current, activeWorkoutRef.current, sheet);
      } else {
        pushNavState(viewRef.current, activeWorkoutRef.current, sheet);
      }
    },
    [pushNavState, replaceNavState],
  );

  const closeSheet = useCallback(() => {
    if (activeSheetRef.current === null) return;
    const hist = window.history.state as Partial<NavHistoryState> | null;
    if (hist?.ffNav && hist.sheet !== null && navDepthRef.current > 0) {
      window.history.back();
    } else {
      setActiveSheet(null);
    }
  }, []);

  const handleBack = useCallback(() => {
    // 1. Always dismiss any open modal bottom sheet first
    if (activeSheetRef.current !== null) {
      closeSheet();
      return;
    }

    // 2. Step back through real Browser / WebView history when available
    if (viewRef.current !== 'setup') {
      if (navDepthRef.current > 0) {
        window.history.back();
      } else {
        replaceNavState(viewRef.current === 'player' ? 'shortlist' : 'setup', activeWorkoutRef.current, null);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 3. On root Setup screen with no sheets open: exit Android app cleanly
    if (Capacitor.isNativePlatform()) {
      void CapApp.exitApp();
    }
  }, [closeSheet, replaceNavState]);

  // Seed initial history state and listen for browser / PWA popstate (back & forward gestures)
  useEffect(() => {
    const initial = readInitialNavState();
    window.history.replaceState(initial, '', hashForView(initial.view, initial.workoutId));
    applyNavState(initial);

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as Partial<NavHistoryState> | null;
      if (state && state.ffNav === true && typeof state.view === 'string') {
        const prevView = viewRef.current;
        applyNavState({
          ffNav: true,
          depth: typeof state.depth === 'number' ? state.depth : 0,
          view: state.view,
          workoutId: state.workoutId ?? null,
          sheet: state.sheet ?? null,
        });
        if (state.view !== prevView) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else {
        applyNavState({
          ffNav: true,
          depth: 0,
          view: 'setup',
          workoutId: null,
          sheet: null,
        });
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyNavState]);

  // Register Android hardware back button & edge-swipe gesture handler via @capacitor/app
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let removeListener: (() => Promise<void>) | null = null;

    void CapApp.addListener('backButton', () => {
      handleBack();
    }).then((handle) => {
      if (active) {
        removeListener = () => handle.remove();
      } else {
        void handle.remove();
      }
    });

    return () => {
      active = false;
      if (removeListener) void removeListener();
    };
  }, [handleBack]);

  // Persist user's constraint defaults automatically
  useEffect(() => {
    saveDefaultConstraints(filters.constraints);
  }, [filters.constraints]);

  // Persist bookmarked workouts
  useEffect(() => {
    saveSavedWorkoutIds(savedIds);
  }, [savedIds]);

  const ranking = useMemo(
    () => rankWorkouts(catalog.workouts, filters, feedbackLog),
    [filters, feedbackLog],
  );

  const savedWorkouts = useMemo(
    () => catalog.workouts.filter((w) => savedIds.includes(w.id)),
    [savedIds],
  );

  const handleToggleSave = useCallback(
    (workoutId: string) => {
      setSavedIds((prev) => {
        const exists = prev.includes(workoutId);
        showSnackbar(exists ? 'Removed from saved workouts' : 'Saved to your quick list');
        return exists ? prev.filter((id) => id !== workoutId) : [workoutId, ...prev];
      });
    },
    [showSnackbar],
  );

  const handleChangeFilters = useCallback((next: FilterState) => {
    setFilters(next);
    setVisibleCount(3);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters({
      duration: null,
      goal: null,
      equipment: [],
      constraints: [],
      coachingStyle: 'any',
    });
    setVisibleCount(3);
  }, []);

  const handleApplyRelax = useCallback(
    (next: FilterState) => {
      setFilters(next);
      setVisibleCount(3);
      showSnackbar('Filters adjusted to closest matches');
    },
    [showSnackbar],
  );

  const handleShowShortlist = useCallback(() => {
    setVisibleCount(3);
    pushNavState('shortlist', activeWorkoutRef.current, null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pushNavState]);

  const handleStartWorkout = useCallback(
    (workout: WorkoutRecord) => {
      // If launched from the Saved bottom sheet, replace the sheet entry so Back returns to the underlying view
      if (activeSheetRef.current !== null) {
        replaceNavState('player', workout, null);
      } else {
        pushNavState('player', workout, null);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushNavState, replaceNavState],
  );

  const handleEditFilters = useCallback(() => {
    if (viewRef.current === 'shortlist' && navDepthRef.current > 0) {
      window.history.back();
    } else {
      pushNavState('setup', activeWorkoutRef.current, null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pushNavState]);

  const handleLogoClick = useCallback(() => {
    if (navDepthRef.current > 0) {
      window.history.go(-navDepthRef.current);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (activeSheetRef.current !== null) {
      setActiveSheet(null);
    }
    if (viewRef.current !== 'setup') {
      replaceNavState('setup', activeWorkoutRef.current, null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [replaceNavState]);

  const handleSubmitFeedback = useCallback(
    (entry: CheckInFeedback) => {
      const updated = appendFeedback(entry);
      setFeedbackLog(updated);
      closeSheet();
      showSnackbar('Check-in saved — rankings updated locally');
    },
    [closeSheet, showSnackbar],
  );

  return (
    <div className="min-h-dvh bg-surface text-on-surface">
      <TopAppBar
        savedCount={savedIds.length}
        onOpenSaved={() => openSheet('saved')}
        themePreference={preference}
        resolvedScheme={resolvedScheme}
        onCycleTheme={cyclePreference}
        onBack={view === 'setup' ? undefined : handleBack}
        backLabel={view === 'player' ? 'Back' : 'Filters'}
        onLogoClick={handleLogoClick}
      />

      <main className="overflow-x-clip">
        <AnimatePresence mode="wait">
          {view === 'setup' && (
            <SetupView
              key="setup-view"
              filters={filters}
              matchCount={ranking.allPassingCount}
              totalCatalogCount={catalog.workouts.length}
              relaxSuggestion={ranking.relaxSuggestion}
              queryTimeMs={ranking.queryTimeMs}
              onChangeFilters={handleChangeFilters}
              onResetFilters={handleResetFilters}
              onShowShortlist={handleShowShortlist}
              onApplyRelax={handleApplyRelax}
            />
          )}

          {view === 'shortlist' && (
            <ShortlistView
              key="shortlist-view"
              filters={filters}
              ranked={ranking.ranked}
              excluded={ranking.excluded}
              visibleCount={visibleCount}
              queryTimeMs={ranking.queryTimeMs}
              savedIds={savedIds}
              feedbackLog={feedbackLog}
              onEditFilters={handleEditFilters}
              onOpenExclusions={() => openSheet('exclusions')}
              onLoadMore={() => setVisibleCount((c) => c + 3)}
              onStartWorkout={handleStartWorkout}
              onToggleSave={handleToggleSave}
            />
          )}

          {view === 'player' && activeWorkout && (
            <PlayerView
              key={`player-view-${activeWorkout.id}`}
              workout={activeWorkout}
              saved={savedIds.includes(activeWorkout.id)}
              onToggleSave={handleToggleSave}
              onFinishWorkout={() => openSheet('checkin')}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Native <dialog>-backed M3 Modal Bottom Sheets */}
      <ExclusionDrawer
        open={activeSheet === 'exclusions'}
        onClose={closeSheet}
        excluded={ranking.excluded}
      />

      <SavedDrawer
        open={activeSheet === 'saved'}
        onClose={closeSheet}
        savedWorkouts={savedWorkouts}
        onStart={handleStartWorkout}
        onRemove={handleToggleSave}
      />

      {activeWorkout && (
        <CheckInSheet
          open={activeSheet === 'checkin'}
          onClose={closeSheet}
          workout={activeWorkout}
          onSubmit={handleSubmitFeedback}
        />
      )}

      <Snackbar message={snackbarMessage} />
    </div>
  );
}
