import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Play,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import {
  formatTime,
  type RankedWorkout,
  type WorkoutRecord,
} from '../types/workout';

interface WorkoutCardProps {
  item: RankedWorkout;
  index: number;
  saved: boolean;
  hasFeedback: boolean;
  onStart: (workout: WorkoutRecord) => void;
  onToggleSave: (workoutId: string) => void;
}

const M3_EMPHASIZED = [0.2, 0, 0, 1] as const;

export function WorkoutCard({
  item,
  index,
  saved,
  hasFeedback,
  onStart,
  onToggleSave,
}: WorkoutCardProps) {
  const { workout, rankLabel, score, whyMatched } = item;
  const [expanded, setExpanded] = useState(false);

  const activePct = Math.round(workout.active_ratio * 100);
  const activeMinutes = Math.max(1, Math.round((workout.duration_sec * workout.active_ratio) / 60));
  const startLabel = formatTime(workout.start_at_sec);
  const displayMoves = workout.detected_moves.length > 0 ? workout.detected_moves : [];

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.36,
        delay: Math.min(index * 0.06, 0.24),
        ease: M3_EMPHASIZED,
      }}
      className="overflow-hidden rounded-[26px] border border-outline-variant/60 bg-surface-container-low transition-colors"
    >
      <div className="p-5 sm:p-6">
        {/* Top editorial rank header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-on-surface-variant">
              <span className="tabular-nums font-semibold tracking-wide text-primary">
                #{index + 1} {rankLabel}
              </span>
              <span className="text-outline-variant" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1" title={`Channel credibility tier ${workout.credibility_tier}`}>
                <ShieldCheck className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                <span>{workout.channel_name}</span>
                <span className="tabular-nums text-[11px] opacity-80">({workout.credibility_tier})</span>
              </span>
            </div>

            <h2 className="font-display text-lg font-semibold leading-snug tracking-tight text-on-surface sm:text-[1.2rem]">
              {workout.title}
            </h2>
          </div>

          <div
            className="tabular-nums flex shrink-0 flex-col items-end rounded-2xl bg-surface-container px-2.5 py-1.5 text-right"
            title="Deterministic quality score out of 100"
          >
            <span className="text-[10px] font-medium uppercase tracking-wider text-on-surface-variant">
              Score
            </span>
            <span className="text-sm font-semibold text-on-surface">
              {Math.round(score * 100)}
            </span>
          </div>
        </div>

        {/* Nutrition-label Key Metric Strip */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-outline-variant/50 rounded-2xl bg-surface-container-lowest/90 py-3">
          <div className="flex flex-col items-center px-2 text-center">
            <span className="flex items-center gap-1 text-[11px] font-medium text-on-surface-variant">
              <Clock className="h-3 w-3" aria-hidden="true" />
              Active
            </span>
            <span className="tabular-nums mt-0.5 text-sm font-semibold text-on-surface sm:text-[15px]">
              {activeMinutes} min
            </span>
          </div>

          <div className="flex flex-col items-center px-2 text-center">
            <span className="flex items-center gap-1 text-[11px] font-medium text-on-surface-variant">
              <Timer className="h-3 w-3" aria-hidden="true" />
              Starts at
            </span>
            <span className="tabular-nums mt-0.5 text-sm font-semibold text-on-surface sm:text-[15px]">
              {startLabel}
            </span>
          </div>

          <div className="flex flex-col items-center px-2 text-center">
            <span className="text-[11px] font-medium text-on-surface-variant">
              Active ratio
            </span>
            <span className="tabular-nums mt-0.5 text-sm font-semibold text-on-surface sm:text-[15px]">
              {activePct}%
            </span>
          </div>
        </div>

        {/* Thin horizontal active-ratio bar (visual clarity, zero clutter) */}
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-container-highest" aria-hidden="true">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: workout.active_ratio }}
            transition={{ duration: 0.5, delay: 0.12 + index * 0.05, ease: M3_EMPHASIZED }}
            style={{ transformOrigin: 'left' }}
            className="h-full rounded-full bg-primary/75"
          />
        </div>

        {/* Why It Matched — calm verification lines */}
        <ul className="mt-4 space-y-2 border-t border-outline-variant/45 pt-4" aria-label="Verification checks">
          {whyMatched.map((line) => (
            <li key={line} className="flex items-start gap-2.5 text-sm text-on-surface-variant">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
              </span>
              <span className="leading-snug">{line}</span>
            </li>
          ))}
        </ul>

        {hasFeedback && (
          <p className="mt-3 text-xs font-medium text-tertiary">
            Personalized from your post-workout check-in.
          </p>
        )}

        {/* Expandable Move Preview */}
        {displayMoves.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <span>
                {expanded ? 'Hide' : 'Preview'} detected moves ({displayMoves.length}) · {workout.chapters.length} chapters
              </span>
              <motion.span
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ duration: 0.22, ease: M3_EMPHASIZED }}
                className="flex items-center"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.26, ease: M3_EMPHASIZED }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 rounded-2xl bg-surface-container-lowest/80 p-3">
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {displayMoves.map((move) => (
                        <div
                          key={`${move.name}-${move.time_sec}`}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs"
                        >
                          <span className="truncate font-medium text-on-surface">{move.name}</span>
                          <span className="tabular-nums shrink-0 text-on-surface-variant">
                            {formatTime(move.time_sec)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Primary Card Actions */}
        <div className="mt-5 flex items-center gap-2.5">
          <motion.button
            type="button"
            onClick={() => onStart(workout)}
            whileTap={{ scale: 0.97 }}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-on-primary transition-opacity hover:opacity-92"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span className="tabular-nums">Start at {startLabel}</span>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => onToggleSave(workout.id)}
            whileTap={{ scale: 0.94 }}
            aria-pressed={saved}
            aria-label={saved ? 'Remove from saved workouts' : 'Save workout'}
            className={[
              'flex h-[46px] items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
              saved
                ? 'border-primary/25 bg-primary-container text-on-primary-container'
                : 'border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
            ].join(' ')}
          >
            <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{saved ? 'Saved' : 'Save'}</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
