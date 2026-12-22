import { motion } from 'framer-motion';
import { EyeOff, Plus, SlidersHorizontal } from 'lucide-react';
import { WorkoutCard } from '../components/WorkoutCard';
import {
  COACHING_LABELS,
  CONSTRAINT_LABELS,
  DURATION_LABELS,
  EQUIPMENT_LABELS,
  GOAL_LABELS,
  type CheckInFeedback,
  type ExcludedWorkout,
  type FilterState,
  type RankedWorkout,
  type WorkoutRecord,
} from '../types/workout';

interface ShortlistViewProps {
  filters: FilterState;
  ranked: RankedWorkout[];
  excluded: ExcludedWorkout[];
  visibleCount: number;
  queryTimeMs: number;
  savedIds: string[];
  feedbackLog: CheckInFeedback[];
  onEditFilters: () => void;
  onOpenExclusions: () => void;
  onLoadMore: () => void;
  onStartWorkout: (workout: WorkoutRecord) => void;
  onToggleSave: (workoutId: string) => void;
}

const M3_EMPHASIZED = [0.2, 0, 0, 1] as const;

export function ShortlistView({
  filters,
  ranked,
  excluded,
  visibleCount,
  queryTimeMs,
  savedIds,
  feedbackLog,
  onEditFilters,
  onOpenExclusions,
  onLoadMore,
  onStartWorkout,
  onToggleSave,
}: ShortlistViewProps) {
  const activePills: string[] = [];
  if (filters.duration) activePills.push(DURATION_LABELS[filters.duration]);
  if (filters.goal) activePills.push(GOAL_LABELS[filters.goal]);
  filters.equipment.forEach((eq) => activePills.push(EQUIPMENT_LABELS[eq]));
  filters.constraints.forEach((c) => activePills.push(CONSTRAINT_LABELS[c]));
  if (filters.coachingStyle !== 'any') activePills.push(COACHING_LABELS[filters.coachingStyle]);

  const visibleItems = ranked.slice(0, visibleCount);
  const remaining = Math.max(0, ranked.length - visibleCount);
  const feedbackSet = new Set(feedbackLog.map((f) => f.workoutId));

  return (
    <motion.section
      key="shortlist"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.28, ease: M3_EMPHASIZED }}
      className="mx-auto max-w-3xl px-4 pb-20 pt-5 sm:px-6 sm:pt-8"
    >
      {/* Active filter summary bar */}
      <div className="mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-on-surface sm:text-[1.75rem]">
              Your Top {Math.min(3, ranked.length)}
            </h1>
            <p className="mt-0.5 text-xs text-on-surface-variant sm:text-sm">
              <span className="tabular-nums font-medium text-on-surface">{ranked.length}</span> passed ·{' '}
              <span className="tabular-nums">{excluded.length}</span> filtered out ·{' '}
              <span className="tabular-nums">{queryTimeMs.toFixed(1)} ms</span>
            </p>
          </div>

          <motion.button
            type="button"
            id="btn-why-hidden"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenExclusions}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-outline-variant/70 bg-surface-container-low px-3.5 py-1.5 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Why others were hidden</span>
          </motion.button>
        </div>

        {/* Tappable active filter pills to jump back and tweak */}
        <button
          type="button"
          onClick={onEditFilters}
          className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-surface-container-low p-2.5 text-left transition-colors hover:bg-surface-container"
          aria-label="Edit active filters"
        >
          <span className="inline-flex h-7 items-center gap-1 rounded-full bg-surface-container-high px-2.5 text-xs font-medium text-on-surface">
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            Tweak
          </span>
          {activePills.length > 0 ? (
            activePills.map((pill) => (
              <span
                key={pill}
                className="inline-flex h-7 items-center rounded-full bg-primary-container/80 px-2.5 text-xs font-medium text-on-primary-container"
              >
                {pill}
              </span>
            ))
          ) : (
            <span className="px-2 text-xs text-on-surface-variant">All workouts (no filters applied)</span>
          )}
        </button>
      </div>

      {/* Top 3 Nutrition Label Cards */}
      <div className="space-y-4 sm:space-y-5">
        {visibleItems.map((item, idx) => (
          <WorkoutCard
            key={item.workout.id}
            item={item}
            index={idx}
            saved={savedIds.includes(item.workout.id)}
            hasFeedback={feedbackSet.has(item.workout.id)}
            onStart={onStartWorkout}
            onToggleSave={onToggleSave}
          />
        ))}
      </div>

      {/* Subtle Load 3 more pill */}
      {remaining > 0 && (
        <div className="mt-7 flex justify-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onLoadMore}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-outline-variant/80 bg-surface-container-low px-5 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-high"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>
              Load {Math.min(3, remaining)} more ({remaining} left)
            </span>
          </motion.button>
        </div>
      )}
    </motion.section>
  );
}
