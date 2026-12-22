export type DurationOption = '10' | '15' | '20' | '30' | '45+';

export type GoalOption = 'strength' | 'cardio' | 'mobility' | 'core' | 'full_body';

export type EquipmentOption = 'bodyweight' | 'dumbbells' | 'resistance_band' | 'mat_only';

export type ConstraintKey =
  | 'knee_friendly'
  | 'no_jumping'
  | 'silent_apartment'
  | 'no_wrist_load'
  | 'beginner_safe';

export type CoachingStyle = 'any' | 'timer_minimal' | 'guided_form';

export type VideoCoachingStyle = 'timer_minimal' | 'guided_form';

export type CredibilityTier = 'A+' | 'A' | 'B+';

export interface ChapterItem {
  time_sec: number;
  label: string;
}

export interface MoveFlags {
  knee_stress: boolean;
  jumping: boolean;
  noisy: boolean;
  wrist_load: boolean;
  beginner_unsafe: boolean;
}

export interface DetectedMove {
  name: string;
  time_sec: number;
  source: 'title' | 'chapter' | 'transcript' | 'curated';
  flags: MoveFlags;
}

export interface WorkoutFlags {
  knee_friendly: boolean;
  no_jumping: boolean;
  silent_apartment: boolean;
  no_wrist_load: boolean;
  beginner_safe: boolean;
}

export interface WorkoutRecord {
  id: string;
  youtube_id: string;
  title: string;
  channel_id: string;
  channel_name: string;
  credibility_tier: CredibilityTier;
  credibility_score: number;
  duration_sec: number;
  duration_min: number;
  start_at_sec: number;
  active_ratio: number;
  goals: GoalOption[];
  equipment: EquipmentOption[];
  coaching_style: VideoCoachingStyle;
  interval_summary: string;
  like_to_view_ratio: number;
  comment_lexicon_score: number;
  intensity_accuracy_pct: number;
  intensity_label: string;
  flags: WorkoutFlags;
  chapters: ChapterItem[];
  detected_moves: DetectedMove[];
  match_highlights: string[];
  indexed_at: string;
  // Optional intentional curation flag explaining low active ratio in transparency view
  intro_talk_sec?: number;
}

export interface CatalogFile {
  schema_version: string;
  generated_at: string;
  source: string;
  workouts: WorkoutRecord[];
}

export interface FilterState {
  duration: DurationOption | null;
  goal: GoalOption | null;
  equipment: EquipmentOption[];
  constraints: ConstraintKey[];
  coachingStyle: CoachingStyle;
}

export interface CheckInFeedback {
  workoutId: string;
  channelId: string;
  intensity: 'too_easy' | 'spot_on' | 'brutal';
  coaching: 'minimal_talk' | 'great_cues' | 'too_much_chatter';
  constraintsAccurate: 'yes' | 'flag_issue';
  submittedAt: string;
}

export interface ScoreBreakdown {
  credibility: number;
  activeRatio: number;
  repeatProxy: number;
  commentLexicon: number;
  userAdjustment: number;
  total: number;
}

export interface RankedWorkout {
  workout: WorkoutRecord;
  rankLabel: string;
  score: number;
  breakdown: ScoreBreakdown;
  whyMatched: string[];
}

export interface ExcludedWorkout {
  workout: WorkoutRecord;
  reasons: string[];
  primaryCategory: 'constraint' | 'duration' | 'equipment' | 'goal' | 'coaching' | 'active_ratio';
}

export interface RelaxSuggestion {
  label: string;
  description: string;
  matchCount: number;
  nextFilters: FilterState;
}

export interface RankingResult {
  ranked: RankedWorkout[];
  allPassingCount: number;
  excluded: ExcludedWorkout[];
  relaxSuggestion: RelaxSuggestion | null;
  queryTimeMs: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export const DURATION_LABELS: Record<DurationOption, string> = {
  '10': '10 min',
  '15': '15 min',
  '20': '20 min',
  '30': '30 min',
  '45+': '45 min+',
};

export const GOAL_LABELS: Record<GoalOption, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  mobility: 'Mobility',
  core: 'Core',
  full_body: 'Full Body',
};

export const EQUIPMENT_LABELS: Record<EquipmentOption, string> = {
  bodyweight: 'Bodyweight',
  dumbbells: 'Dumbbells',
  resistance_band: 'Resistance Band',
  mat_only: 'Mat Only',
};

export const CONSTRAINT_LABELS: Record<ConstraintKey, string> = {
  knee_friendly: 'Knee-Friendly',
  no_jumping: 'No Jumping',
  silent_apartment: 'Silent / Apt',
  no_wrist_load: 'No Wrist Load',
  beginner_safe: 'Beginner Safe',
};

export const COACHING_LABELS: Record<CoachingStyle, string> = {
  any: 'Any',
  timer_minimal: 'Timer / Minimal Talk',
  guided_form: 'Guided Form Cues',
};

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}
