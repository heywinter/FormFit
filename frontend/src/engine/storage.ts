import type { CheckInFeedback, ConstraintKey } from '../types/workout';

const KEYS = {
  CONSTRAINTS: 'formfit-default-constraints',
  SAVED_IDS: 'formfit-saved-workouts',
  FEEDBACK: 'formfit-feedback-log',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadDefaultConstraints(): ConstraintKey[] {
  return safeRead<ConstraintKey[]>(KEYS.CONSTRAINTS, []);
}

export function saveDefaultConstraints(constraints: ConstraintKey[]): void {
  safeWrite(KEYS.CONSTRAINTS, constraints);
}

export function loadSavedWorkoutIds(): string[] {
  return safeRead<string[]>(KEYS.SAVED_IDS, []);
}

export function saveSavedWorkoutIds(ids: string[]): void {
  safeWrite(KEYS.SAVED_IDS, ids);
}

export function loadFeedbackLog(): CheckInFeedback[] {
  return safeRead<CheckInFeedback[]>(KEYS.FEEDBACK, []);
}

export function appendFeedback(entry: CheckInFeedback): CheckInFeedback[] {
  const existing = loadFeedbackLog();
  const next = [entry, ...existing.filter((item) => item.workoutId !== entry.workoutId)];
  safeWrite(KEYS.FEEDBACK, next);
  return next;
}
