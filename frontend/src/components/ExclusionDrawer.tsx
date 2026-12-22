import { AlertCircle, Clock, FilterX, ShieldAlert } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import type { ExcludedWorkout } from '../types/workout';

interface ExclusionDrawerProps {
  open: boolean;
  onClose: () => void;
  excluded: ExcludedWorkout[];
}

export function ExclusionDrawer({ open, onClose, excluded }: ExclusionDrawerProps) {
  const categoryIcon = (cat: ExcludedWorkout['primaryCategory']) => {
    switch (cat) {
      case 'constraint':
        return ShieldAlert;
      case 'active_ratio':
        return Clock;
      default:
        return FilterX;
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Why others were hidden"
      subtitle={`${excluded.length} indexed workouts did not pass your deterministic filters`}
    >
      {excluded.length === 0 ? (
        <div className="py-10 text-center text-sm text-on-surface-variant">
          Every indexed workout in the catalog matched your current settings.
        </div>
      ) : (
        <ul className="space-y-3 pb-2">
          {excluded.slice(0, 30).map((entry) => {
            const Icon = categoryIcon(entry.primaryCategory);
            const isCritical =
              entry.primaryCategory === 'constraint' || entry.primaryCategory === 'active_ratio';

            return (
              <li
                key={entry.workout.id}
                className="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={[
                      'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                      isCritical
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-surface-container text-on-surface-variant',
                    ].join(' ')}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-on-surface">{entry.workout.title}</p>
                    <p className="mt-0.5 text-xs text-on-surface-variant">
                      {entry.workout.channel_name} · {entry.workout.duration_min} min ·{' '}
                      <span className="tabular-nums">{Math.round(entry.workout.active_ratio * 100)}% active</span>
                    </p>
                    <ul className="mt-2.5 space-y-1">
                      {entry.reasons.map((reason) => (
                        <li
                          key={reason}
                          className="flex items-start gap-1.5 text-xs text-on-surface-variant"
                        >
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-outline" aria-hidden="true" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
          {excluded.length > 30 && (
            <li className="pt-1 text-center text-xs text-on-surface-variant">
              Showing the first 30 most relevant exclusions out of {excluded.length}.
            </li>
          )}
        </ul>
      )}
    </BottomSheet>
  );
}
