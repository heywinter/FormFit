import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { FilterChip } from '../components/FilterChip';
import { AnimatedNumber } from '../components/AnimatedNumber';
import {
  COACHING_LABELS,
  CONSTRAINT_LABELS,
  DURATION_LABELS,
  EQUIPMENT_LABELS,
  GOAL_LABELS,
  type CoachingStyle,
  type ConstraintKey,
  type DurationOption,
  type EquipmentOption,
  type FilterState,
  type GoalOption,
  type RelaxSuggestion,
} from '../types/workout';

interface SetupViewProps {
  filters: FilterState;
  matchCount: number;
  totalCatalogCount: number;
  relaxSuggestion: RelaxSuggestion | null;
  queryTimeMs: number;
  onChangeFilters: (next: FilterState) => void;
  onResetFilters: () => void;
  onShowShortlist: () => void;
  onApplyRelax: (next: FilterState) => void;
}

const DURATIONS: DurationOption[] = ['10', '15', '20', '30', '45+'];
const GOALS: GoalOption[] = ['strength', 'cardio', 'mobility', 'core', 'full_body'];
const EQUIPMENT: EquipmentOption[] = ['bodyweight', 'dumbbells', 'resistance_band', 'mat_only'];
const CONSTRAINTS: ConstraintKey[] = [
  'knee_friendly',
  'no_jumping',
  'silent_apartment',
  'no_wrist_load',
  'beginner_safe',
];
const COACHING_STYLES: CoachingStyle[] = ['any', 'timer_minimal', 'guided_form'];

const M3_EMPHASIZED = [0.2, 0, 0, 1] as const;

export function SetupView({
  filters,
  matchCount,
  totalCatalogCount,
  relaxSuggestion,
  queryTimeMs,
  onChangeFilters,
  onResetFilters,
  onShowShortlist,
  onApplyRelax,
}: SetupViewProps) {
  const hasAnyFilter =
    filters.duration !== null ||
    filters.goal !== null ||
    filters.equipment.length > 0 ||
    filters.constraints.length > 0 ||
    filters.coachingStyle !== 'any';

  const toggleEquipment = (item: EquipmentOption) => {
    const exists = filters.equipment.includes(item);
    onChangeFilters({
      ...filters,
      equipment: exists
        ? filters.equipment.filter((x) => x !== item)
        : [...filters.equipment, item],
    });
  };

  const toggleConstraint = (item: ConstraintKey) => {
    const exists = filters.constraints.includes(item);
    onChangeFilters({
      ...filters,
      constraints: exists
        ? filters.constraints.filter((x) => x !== item)
        : [...filters.constraints, item],
    });
  };

  return (
    <motion.section
      key="setup"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.28, ease: M3_EMPHASIZED }}
      className="mx-auto max-w-3xl px-4 pb-32 pt-5 sm:px-6 sm:pt-7"
    >
      {/* Calm editorial intro */}
      <div className="mb-6 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[1.7rem] font-semibold leading-tight tracking-tight text-on-surface sm:text-[2rem]">
            Find your next workout, calmly.
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-on-surface-variant sm:text-[15px]">
            No search bar, no feed, no guesswork. Set your real constraints and get only the Top 3
            deterministically ranked sessions from vetted instructors.
          </p>
        </div>

        <AnimatePresence>
          {hasAnyFilter && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, ease: M3_EMPHASIZED }}
              onClick={onResetFilters}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface sm:self-end"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Stacked M3 Filter Chip Groups */}
      <div className="space-y-3 sm:space-y-3.5">
        {/* Duration */}
        <div className="rounded-[24px] bg-surface-container-low p-4 sm:px-5 sm:py-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold tracking-tight text-on-surface">
              Duration
            </h2>
            <span className="text-xs text-on-surface-variant">±3 min tolerance</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Duration">
            {DURATIONS.map((d) => (
              <FilterChip
                key={d}
                id={`filter-duration-${d}`}
                label={DURATION_LABELS[d]}
                selected={filters.duration === d}
                onClick={() =>
                  onChangeFilters({ ...filters, duration: filters.duration === d ? null : d })
                }
              />
            ))}
          </div>
        </div>

        {/* Goal */}
        <div className="rounded-[24px] bg-surface-container-low p-4 sm:px-5 sm:py-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold tracking-tight text-on-surface">
              Goal
            </h2>
            <span className="text-xs text-on-surface-variant">Primary focus</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Goal">
            {GOALS.map((g) => (
              <FilterChip
                key={g}
                id={`filter-goal-${g}`}
                label={GOAL_LABELS[g]}
                selected={filters.goal === g}
                onClick={() =>
                  onChangeFilters({ ...filters, goal: filters.goal === g ? null : g })
                }
              />
            ))}
          </div>
        </div>

        {/* Equipment */}
        <div className="rounded-[24px] bg-surface-container-low p-4 sm:px-5 sm:py-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold tracking-tight text-on-surface">
              Equipment available
            </h2>
            <span className="text-xs text-on-surface-variant">Select all you have</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Equipment available">
            {EQUIPMENT.map((eq) => (
              <FilterChip
                key={eq}
                id={`filter-equipment-${eq}`}
                label={EQUIPMENT_LABELS[eq]}
                selected={filters.equipment.includes(eq)}
                onClick={() => toggleEquipment(eq)}
              />
            ))}
          </div>
        </div>

        {/* Constraints (persisted as defaults) */}
        <div className="rounded-[24px] border border-outline-variant/50 bg-surface-container-low p-4 sm:px-5 sm:py-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold tracking-tight text-on-surface">
              Physical constraints
            </h2>
            <span className="text-xs text-on-surface-variant">Saved as your defaults</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Physical constraints">
            {CONSTRAINTS.map((c) => (
              <FilterChip
                key={c}
                id={`filter-constraint-${c}`}
                label={CONSTRAINT_LABELS[c]}
                selected={filters.constraints.includes(c)}
                onClick={() => toggleConstraint(c)}
              />
            ))}
          </div>
        </div>

        {/* Coaching Style */}
        <div className="rounded-[24px] bg-surface-container-low p-4 sm:px-5 sm:py-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold tracking-tight text-on-surface">
              Coaching style
            </h2>
            <span className="text-xs text-on-surface-variant">Audio preference</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Coaching style">
            {COACHING_STYLES.map((style) => (
              <FilterChip
                key={style}
                id={`filter-coaching-${style}`}
                label={COACHING_LABELS[style]}
                selected={filters.coachingStyle === style}
                onClick={() => onChangeFilters({ ...filters, coachingStyle: style })}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Transparent local index metadata footer */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="tabular-nums">{totalCatalogCount}</span> vetted workouts indexed
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">Ranked in {queryTimeMs.toFixed(1)} ms locally</span>
        <span aria-hidden="true">·</span>
        <span>Zero AI at runtime</span>
      </div>

      {/* Sticky Bottom Extended M3 Action Button */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-surface via-surface/92 to-transparent px-4 pb-5 pt-8 sm:pb-6">
        <AnimatePresence mode="wait" initial={false}>
          {matchCount > 0 ? (
            <motion.button
              key="cta-matches"
              id="btn-show-top-3"
              type="button"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.22, ease: M3_EMPHASIZED }}
              onClick={onShowShortlist}
              className="pointer-events-auto flex min-h-[56px] w-full max-w-md items-center justify-center gap-2.5 rounded-full bg-primary px-7 text-[15px] font-semibold text-on-primary shadow-m3-fab transition-opacity hover:opacity-93"
            >
              <span>Show Top {Math.min(3, matchCount)}</span>
              <span className="opacity-50" aria-hidden="true">·</span>
              <span className="flex items-center gap-1 font-medium opacity-90">
                <span>from</span>
                <AnimatedNumber value={matchCount} className="font-semibold" />
                <span>{matchCount === 1 ? 'match' : 'matches'}</span>
              </span>
              <ArrowRight className="ml-0.5 h-4 w-4" aria-hidden="true" />
            </motion.button>
          ) : (
            <motion.button
              key="cta-relax"
              id="btn-relax-suggestion"
              type="button"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.22, ease: M3_EMPHASIZED }}
              onClick={() => relaxSuggestion && onApplyRelax(relaxSuggestion.nextFilters)}
              className="pointer-events-auto flex min-h-[56px] w-full max-w-lg items-center justify-center gap-2.5 rounded-full border border-primary/25 bg-primary-container px-6 text-sm font-medium text-on-primary-container shadow-m3-fab transition-colors hover:bg-tertiary-container"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {relaxSuggestion
                  ? `No exact match — ${relaxSuggestion.label} (${relaxSuggestion.matchCount} ${relaxSuggestion.matchCount === 1 ? 'match' : 'matches'})`
                  : 'No exact match — reset filters'}
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
