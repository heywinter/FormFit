import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Play,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { formatTime, type WorkoutRecord } from '../types/workout';

interface PlayerViewProps {
  workout: WorkoutRecord;
  saved: boolean;
  onToggleSave: (workoutId: string) => void;
  onFinishWorkout: () => void;
}

const M3_EMPHASIZED = [0.2, 0, 0, 1] as const;

export function PlayerView({
  workout,
  saved,
  onToggleSave,
  onFinishWorkout,
}: PlayerViewProps) {
  const [activeStartSec, setActiveStartSec] = useState(workout.start_at_sec);
  const [iframeKey, setIframeKey] = useState(0);

  const embedUrl = `https://www.youtube-nocookie.com/embed/${workout.youtube_id}?start=${activeStartSec}&rel=0&modestbranding=1`;
  const deepLinkUrl = `https://www.youtube.com/watch?v=${workout.youtube_id}&t=${activeStartSec}s`;

  const jumpToChapter = (sec: number) => {
    setActiveStartSec(sec);
    setIframeKey((k) => k + 1);
  };

  return (
    <motion.section
      key="player"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 18 }}
      transition={{ duration: 0.28, ease: M3_EMPHASIZED }}
      className="mx-auto max-w-3xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6"
    >
      {/* Distraction-free YouTube embed */}
      <div className="overflow-hidden rounded-[24px] border border-outline-variant/60 bg-surface-container-lowest">
        <div className="relative aspect-video w-full bg-surface-container-highest">
          <iframe
            key={`${workout.id}-${iframeKey}`}
            src={embedUrl}
            title={workout.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-on-surface-variant">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-tertiary" aria-hidden="true" />
              {workout.channel_name} ({workout.credibility_tier})
            </span>
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{workout.duration_min} min</span>
            </span>
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <span aria-hidden="true">·</span>
              <span className="tabular-nums inline-flex items-center gap-1">
                <Timer className="h-3 w-3" aria-hidden="true" />
                {Math.round(workout.active_ratio * 100)}% active
              </span>
            </span>
          </div>

          <h1 className="mt-2 font-display text-xl font-semibold leading-snug tracking-tight text-on-surface sm:text-2xl">
            {workout.title}
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              id="btn-finish-workout"
              whileTap={{ scale: 0.97 }}
              onClick={onFinishWorkout}
              className="flex min-h-[46px] basis-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-92 sm:basis-auto sm:flex-none"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Finish Workout</span>
            </motion.button>

            <a
              href={deepLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-outline-variant/80 bg-surface-container-low px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-high sm:flex-none"
            >
              <span className="tabular-nums">Open at {formatTime(activeStartSec)}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => onToggleSave(workout.id)}
              aria-pressed={saved}
              className={[
                'inline-flex h-[46px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors',
                saved
                  ? 'border-primary/25 bg-primary-container text-on-primary-container'
                  : 'border-outline-variant/80 bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
              ].join(' ')}
            >
              <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>{saved ? 'Saved' : 'Save'}</span>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Synchronized / Scrollable Chapter Move List */}
      <div className="mt-5 rounded-[24px] border border-outline-variant/50 bg-surface-container-low p-5 sm:p-6">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-display text-sm font-semibold tracking-tight text-on-surface">
            Chapter move list
          </h2>
          <span className="text-xs text-on-surface-variant">Tap any row to jump</span>
        </div>

        <ul className="divide-y divide-outline-variant/40">
          {workout.chapters.map((ch) => {
            const isActive = ch.time_sec === activeStartSec;
            return (
              <li key={`${ch.time_sec}-${ch.label}`}>
                <button
                  type="button"
                  onClick={() => jumpToChapter(ch.time_sec)}
                  className={[
                    'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition-colors',
                    isActive
                      ? 'bg-primary-container/75 text-on-primary-container'
                      : 'text-on-surface hover:bg-surface-container',
                  ].join(' ')}
                >
                  <span className="flex min-w-0 items-center gap-2.5 text-sm font-medium">
                    <Play
                      className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'fill-current opacity-100' : 'opacity-40'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{ch.label}</span>
                  </span>
                  <span className="tabular-nums shrink-0 text-xs font-medium opacity-80">
                    {formatTime(ch.time_sec)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </motion.section>
  );
}
