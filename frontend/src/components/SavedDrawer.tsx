import { Bookmark, Play, Trash2 } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { formatTime, type WorkoutRecord } from '../types/workout';

interface SavedDrawerProps {
  open: boolean;
  onClose: () => void;
  savedWorkouts: WorkoutRecord[];
  onStart: (workout: WorkoutRecord) => void;
  onRemove: (workoutId: string) => void;
}

export function SavedDrawer({
  open,
  onClose,
  savedWorkouts,
  onStart,
  onRemove,
}: SavedDrawerProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Saved workouts"
      subtitle={`${savedWorkouts.length} bookmarked for quick repeat sessions`}
    >
      {savedWorkouts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-medium text-on-surface">No saved workouts yet</p>
          <p className="mt-1 max-w-xs text-xs text-on-surface-variant">
            Tap Save on any shortlist card to keep reliable go-to workouts one tap away.
          </p>
        </div>
      ) : (
        <ul className="space-y-3 pb-2">
          {savedWorkouts.map((w) => (
            <li
              key={w.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-on-surface">{w.title}</p>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  {w.channel_name} · <span className="tabular-nums">{w.duration_min}m</span> · Starts{' '}
                  <span className="tabular-nums">{formatTime(w.start_at_sec)}</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onStart(w)}
                  className="inline-flex h-9 items-center gap-1 rounded-full bg-primary px-3.5 text-xs font-medium text-on-primary transition-opacity hover:opacity-90"
                  aria-label={`Start ${w.title}`}
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Start</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(w.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container"
                  aria-label={`Remove ${w.title} from saved`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
