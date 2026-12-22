import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, Monitor, Moon, Sun, ArrowLeft } from 'lucide-react';
import type { ThemePreference } from '../types/workout';

interface TopAppBarProps {
  savedCount: number;
  onOpenSaved: () => void;
  themePreference: ThemePreference;
  resolvedScheme: 'light' | 'dark';
  onCycleTheme: () => void;
  onBack?: () => void;
  backLabel?: string;
  onLogoClick?: () => void;
}

const THEME_META: Record<ThemePreference, { label: string; short: string }> = {
  system: { label: 'Theme: System (tap for Light)', short: 'Auto' },
  light: { label: 'Theme: Light (tap for Dark)', short: 'Light' },
  dark: { label: 'Theme: Dark (tap for System)', short: 'Dark' },
};

export function TopAppBar({
  savedCount,
  onOpenSaved,
  themePreference,
  resolvedScheme,
  onCycleTheme,
  onBack,
  backLabel = 'Back',
  onLogoClick,
}: TopAppBarProps) {
  const ThemeIcon = themePreference === 'system' ? Monitor : resolvedScheme === 'dark' ? Moon : Sun;

  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant/40 bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack ? (
            <motion.button
              type="button"
              onClick={onBack}
              whileTap={{ scale: 0.94 }}
              className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-high"
              aria-label={backLabel}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{backLabel}</span>
            </motion.button>
          ) : null}

          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center gap-2.5 rounded-full py-1 pr-2 text-left transition-opacity hover:opacity-80"
            aria-label="FormFit home"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-on-primary"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <rect x="4" y="5.5" width="16" height="2.6" rx="1.3" fill="currentColor" />
                <rect x="4" y="10.7" width="12" height="2.6" rx="1.3" fill="currentColor" opacity="0.82" />
                <rect x="4" y="15.9" width="8" height="2.6" rx="1.3" fill="currentColor" opacity="0.62" />
              </svg>
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-on-surface">
              FormFit
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            onClick={onOpenSaved}
            whileTap={{ scale: 0.94 }}
            className="relative flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            aria-label={`Saved workouts (${savedCount})`}
          >
            <Bookmark className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden text-xs font-medium sm:inline">Saved</span>
            <AnimatePresence initial={false}>
              {savedCount > 0 && (
                <motion.span
                  key={savedCount}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                  className="tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-on-primary"
                >
                  {savedCount}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          <motion.button
            type="button"
            onClick={onCycleTheme}
            whileTap={{ scale: 0.94 }}
            className="flex h-10 items-center gap-1.5 rounded-full bg-surface-container-low px-3 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
            aria-label={THEME_META[themePreference].label}
            title={THEME_META[themePreference].label}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={`${themePreference}-${resolvedScheme}`}
                initial={{ rotate: -25, opacity: 0, scale: 0.8 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 25, opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="flex items-center"
              >
                <ThemeIcon className="h-4 w-4" aria-hidden="true" />
              </motion.span>
            </AnimatePresence>
            <span className="hidden sm:inline">{THEME_META[themePreference].short}</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
