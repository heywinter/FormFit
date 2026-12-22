import {
  CONSTRAINT_LABELS,
  DURATION_LABELS,
  EQUIPMENT_LABELS,
  GOAL_LABELS,
  formatTime,
  type CheckInFeedback,
  type ConstraintKey,
  type DurationOption,
  type EquipmentOption,
  type ExcludedWorkout,
  type FilterState,
  type RankedWorkout,
  type RankingResult,
  type RelaxSuggestion,
  type ScoreBreakdown,
  type WorkoutRecord,
} from '../types/workout';

const DURATION_TOLERANCE_MIN = 3;
const MIN_ACTIVE_RATIO = 0.72;

/**
 * Deterministic scoring weights (sum = 1.00 before local check-in adjustments).
 */
const WEIGHTS = {
  credibility: 0.28,
  activeRatio: 0.30,
  repeatProxy: 0.16,
  commentLexicon: 0.26,
} as const;

const CONSTRAINT_MOVE_FLAG: Record<ConstraintKey, keyof WorkoutRecord['detected_moves'][number]['flags']> = {
  knee_friendly: 'knee_stress',
  no_jumping: 'jumping',
  silent_apartment: 'noisy',
  no_wrist_load: 'wrist_load',
  beginner_safe: 'beginner_unsafe',
};

function matchesDuration(durationMin: number, target: DurationOption | null): { ok: boolean; reason?: string } {
  if (!target) return { ok: true };
  if (target === '45+') {
    return durationMin >= 42
      ? { ok: true }
      : { ok: false, reason: `Duration ${durationMin} min is shorter than 45 min+ (tol. ±${DURATION_TOLERANCE_MIN}m)` };
  }
  const targetNum = Number(target);
  const diff = Math.abs(durationMin - targetNum);
  if (diff <= DURATION_TOLERANCE_MIN) return { ok: true };
  return {
    ok: false,
    reason: `Duration ${durationMin} min outside ${targetNum} min target (±${DURATION_TOLERANCE_MIN}m window)`,
  };
}

function matchesEquipment(workoutEq: EquipmentOption[], selectedEq: EquipmentOption[]): { ok: boolean; reason?: string } {
  if (selectedEq.length === 0) return { ok: true };
  // Strict subset: every required gear item in the workout must be in user's selected gear.
  // Bodyweight and mat_only are interchangeable when user selects either or has dumbbells/bands.
  const available = new Set<EquipmentOption>(selectedEq);
  if (selectedEq.includes('bodyweight')) available.add('mat_only');
  if (selectedEq.includes('mat_only')) available.add('bodyweight');

  const missing = workoutEq.filter((item) => !available.has(item));
  if (missing.length === 0) return { ok: true };

  const missingLabel = missing.map((m) => EQUIPMENT_LABELS[m]).join(', ');
  return {
    ok: false,
    reason: `Requires ${missingLabel}`,
  };
}

function checkConstraint(
  workout: WorkoutRecord,
  constraint: ConstraintKey,
): { ok: boolean; reason?: string } {
  if (workout.flags[constraint]) return { ok: true };

  const moveFlagKey = CONSTRAINT_MOVE_FLAG[constraint];
  const offendingMove = workout.detected_moves.find((m) => m.flags[moveFlagKey]);
  if (offendingMove) {
    return {
      ok: false,
      reason: `Filtered out: detected ${offendingMove.name} at ${formatTime(offendingMove.time_sec)}`,
    };
  }
  return {
    ok: false,
    reason: `Does not pass ${CONSTRAINT_LABELS[constraint]} check`,
  };
}

function computeUserAdjustment(workout: WorkoutRecord, feedback: CheckInFeedback[]): number {
  let delta = 0;

  for (const entry of feedback) {
    if (entry.workoutId === workout.id) {
      if (entry.constraintsAccurate === 'flag_issue') delta -= 0.18;
      if (entry.intensity === 'spot_on') delta += 0.08;
      if (entry.intensity === 'too_easy') delta -= 0.03;
      if (entry.intensity === 'brutal') delta -= 0.02;
      if (entry.coaching === 'too_much_chatter') delta -= 0.07;
      if (entry.coaching === 'great_cues' || entry.coaching === 'minimal_talk') delta += 0.05;
    } else if (entry.channelId === workout.channel_id) {
      // Smaller transferable channel-level prior
      if (entry.constraintsAccurate === 'flag_issue') delta -= 0.04;
      if (entry.intensity === 'spot_on') delta += 0.02;
      if (entry.coaching === 'too_much_chatter') delta -= 0.03;
      if (entry.coaching === 'great_cues' || entry.coaching === 'minimal_talk') delta += 0.015;
    }
  }

  return Math.max(-0.25, Math.min(0.15, delta));
}

function computeScoreBreakdown(workout: WorkoutRecord, feedback: CheckInFeedback[]): ScoreBreakdown {
  // Normalize like-to-view ratio (typical high-quality fitness videos sit around 0.02 - 0.07)
  const repeatProxyNorm = Math.min(1, workout.like_to_view_ratio / 0.065);
  const credibility = workout.credibility_score * WEIGHTS.credibility;
  const activeRatio = workout.active_ratio * WEIGHTS.activeRatio;
  const repeatProxy = repeatProxyNorm * WEIGHTS.repeatProxy;
  const commentLexicon = workout.comment_lexicon_score * WEIGHTS.commentLexicon;
  const userAdjustment = computeUserAdjustment(workout, feedback);

  const total = Math.max(0.05, Math.min(1.0, credibility + activeRatio + repeatProxy + commentLexicon + userAdjustment));
  return {
    credibility: Number(credibility.toFixed(3)),
    activeRatio: Number(activeRatio.toFixed(3)),
    repeatProxy: Number(repeatProxy.toFixed(3)),
    commentLexicon: Number(commentLexicon.toFixed(3)),
    userAdjustment: Number(userAdjustment.toFixed(3)),
    total: Number(total.toFixed(3)),
  };
}

function buildWhyMatched(workout: WorkoutRecord, filters: FilterState): string[] {
  const lines: string[] = [];

  if (filters.constraints.includes('knee_friendly') && filters.constraints.includes('no_jumping')) {
    lines.push(`Zero lunges or plyometrics across ${workout.chapters.length} chapters`);
  } else if (filters.constraints.includes('no_jumping')) {
    lines.push(`Verified zero jumping across ${workout.chapters.length} parsed chapters`);
  } else if (filters.constraints.includes('knee_friendly')) {
    lines.push(`No high-shear knee movements across ${workout.chapters.length} chapters`);
  } else if (filters.constraints.includes('silent_apartment')) {
    lines.push(`Silent floor footprint — verified apartment-friendly`);
  } else if (filters.constraints.includes('no_wrist_load')) {
    lines.push(`Zero weight-bearing wrist holds or floor push-ups`);
  }

  lines.push(workout.interval_summary);
  lines.push(`${workout.intensity_accuracy_pct}% rated intensity accurate`);

  if (workout.match_highlights.length > 0 && lines.length < 3) {
    lines.push(workout.match_highlights[0]);
  }

  return lines.slice(0, 3);
}

function evaluateFilters(
  workouts: WorkoutRecord[],
  filters: FilterState,
  feedback: CheckInFeedback[],
): { passing: RankedWorkout[]; excluded: ExcludedWorkout[] } {
  const passing: RankedWorkout[] = [];
  const excluded: ExcludedWorkout[] = [];

  for (const w of workouts) {
    const reasons: string[] = [];
    let primaryCategory: ExcludedWorkout['primaryCategory'] = 'constraint';

    // 1. Active ratio sanity gate (catches heavy intro-talking videos)
    if (w.active_ratio < MIN_ACTIVE_RATIO) {
      const talkSec = w.intro_talk_sec ?? w.start_at_sec;
      const mins = Math.floor(talkSec / 60);
      const secs = talkSec % 60;
      reasons.push(
        `Active ratio too low (${Math.round(w.active_ratio * 100)}%): ${mins}m ${String(secs).padStart(2, '0')}s intro talking`,
      );
      primaryCategory = 'active_ratio';
    }

    // 2. Hard constraint checks (deduplicated so a single move violating multiple flags prints once)
    const reasonToConstraints = new Map<string, string[]>();
    for (const c of filters.constraints) {
      const res = checkConstraint(w, c);
      if (!res.ok && res.reason) {
        const list = reasonToConstraints.get(res.reason) ?? [];
        list.push(CONSTRAINT_LABELS[c]);
        reasonToConstraints.set(res.reason, list);
        primaryCategory = 'constraint';
      }
    }
    for (const [baseReason, violatedLabels] of reasonToConstraints.entries()) {
      const suffix =
        violatedLabels.length > 1 && baseReason.startsWith('Filtered out:')
          ? ` (${violatedLabels.join(' & ')})`
          : '';
      reasons.push(`${baseReason}${suffix}`);
    }

    // 3. Goal match
    if (filters.goal && !w.goals.includes(filters.goal)) {
      const actualGoals = w.goals.map((g) => GOAL_LABELS[g]).join(' / ');
      reasons.push(`Tagged ${actualGoals}, not ${GOAL_LABELS[filters.goal]}`);
      if (reasons.length === 1) primaryCategory = 'goal';
    }

    // 4. Equipment match
    const eqRes = matchesEquipment(w.equipment, filters.equipment);
    if (!eqRes.ok && eqRes.reason) {
      reasons.push(eqRes.reason);
      if (reasons.length === 1) primaryCategory = 'equipment';
    }

    // 5. Duration tolerance (±3 min)
    const durRes = matchesDuration(w.duration_min, filters.duration);
    if (!durRes.ok && durRes.reason) {
      reasons.push(durRes.reason);
      if (reasons.length === 1) primaryCategory = 'duration';
    }

    // 6. Coaching style
    if (filters.coachingStyle !== 'any' && w.coaching_style !== filters.coachingStyle) {
      const styleName = w.coaching_style === 'timer_minimal' ? 'Timer / Minimal Talk' : 'Guided Form Cues';
      reasons.push(`Style is ${styleName}`);
      if (reasons.length === 1) primaryCategory = 'coaching';
    }

    if (reasons.length > 0) {
      excluded.push({ workout: w, reasons, primaryCategory });
    } else {
      const breakdown = computeScoreBreakdown(w, feedback);
      passing.push({
        workout: w,
        rankLabel: '',
        score: breakdown.total,
        breakdown,
        whyMatched: buildWhyMatched(w, filters),
      });
    }
  }

  // Deterministic sort: highest score, then active ratio, then shortest intro, then title
  passing.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.workout.active_ratio !== a.workout.active_ratio) return b.workout.active_ratio - a.workout.active_ratio;
    if (a.workout.start_at_sec !== b.workout.start_at_sec) return a.workout.start_at_sec - b.workout.start_at_sec;
    return a.workout.title.localeCompare(b.workout.title);
  });

  // Sort excluded so constraint violations & low active ratio surface first
  const categoryOrder: Record<ExcludedWorkout['primaryCategory'], number> = {
    constraint: 0,
    active_ratio: 1,
    equipment: 2,
    duration: 3,
    coaching: 4,
    goal: 5,
  };
  excluded.sort((a, b) => categoryOrder[a.primaryCategory] - categoryOrder[b.primaryCategory]);

  return { passing, excluded };
}

/**
 * Diversifies the Top 3 so users get varied creators/styles unless only one creator passes.
 * Assigns calm, deterministic role labels to the top 3 cards.
 */
function applyCreatorDiversity(passing: RankedWorkout[]): RankedWorkout[] {
  if (passing.length <= 1) {
    return passing.map((item) => ({ ...item, rankLabel: 'Best Overall' }));
  }

  const chosen: RankedWorkout[] = [];
  const deferred: RankedWorkout[] = [];
  const usedChannels = new Set<string>();

  for (const item of passing) {
    if (chosen.length < 3 && !usedChannels.has(item.workout.channel_id)) {
      chosen.push(item);
      usedChannels.add(item.workout.channel_id);
    } else {
      deferred.push(item);
    }
  }

  // Fill any remaining top-3 slots if fewer than 3 distinct creators matched
  while (chosen.length < 3 && deferred.length > 0) {
    chosen.push(deferred.shift()!);
  }

  const merged = [...chosen, ...deferred];

  // Assign deterministic qualitative labels to Top 3
  return merged.map((item, idx) => {
    if (idx === 0) return { ...item, rankLabel: 'Best Overall' };
    if (idx === 1) {
      const hasForm = item.workout.coaching_style === 'guided_form';
      return { ...item, rankLabel: hasForm ? 'Best Form Cues' : 'Highest Precision' };
    }
    if (idx === 2) {
      return {
        ...item,
        rankLabel: item.workout.active_ratio >= 0.94 ? 'Fastest Paced' : 'Strong Alternative',
      };
    }
    return { ...item, rankLabel: `Match #${idx + 1}` };
  });
}

function findClosestRelaxSuggestion(
  workouts: WorkoutRecord[],
  filters: FilterState,
  feedback: CheckInFeedback[],
): RelaxSuggestion | null {
  const candidates: RelaxSuggestion[] = [];

  // 1. Try relaxing Coaching Style first (least disruptive)
  if (filters.coachingStyle !== 'any') {
    const next: FilterState = { ...filters, coachingStyle: 'any' };
    const count = evaluateFilters(workouts, next, feedback).passing.length;
    if (count > 0) {
      candidates.push({
        label: 'Relax coaching style to Any',
        description: `Allow either Timer or Guided cues`,
        matchCount: count,
        nextFilters: next,
      });
    }
  }

  // 2. Try clearing Duration or shifting to nearest duration bucket
  if (filters.duration) {
    const durationOrder: DurationOption[] = ['10', '15', '20', '30', '45+'];
    const currentIdx = durationOrder.indexOf(filters.duration);
    const neighbors = [currentIdx + 1, currentIdx - 1]
      .filter((i) => i >= 0 && i < durationOrder.length)
      .map((i) => durationOrder[i]);

    for (const alt of neighbors) {
      const next: FilterState = { ...filters, duration: alt };
      const count = evaluateFilters(workouts, next, feedback).passing.length;
      if (count > 0) {
        candidates.push({
          label: `Relax Duration to ${DURATION_LABELS[alt]}`,
          description: `Keep all your safety constraints`,
          matchCount: count,
          nextFilters: next,
        });
      }
    }

    const anyDur: FilterState = { ...filters, duration: null };
    const anyDurCount = evaluateFilters(workouts, anyDur, feedback).passing.length;
    if (anyDurCount > 0 && candidates.every((c) => !c.label.startsWith('Relax Duration'))) {
      candidates.push({
        label: 'Allow any workout duration',
        description: 'Keep goal & safety constraints intact',
        matchCount: anyDurCount,
        nextFilters: anyDur,
      });
    }
  }

  // 3. Try adding equipment (e.g. Bodyweight -> + Mat Only or Dumbbells)
  if (filters.equipment.length > 0 && !filters.equipment.includes('dumbbells')) {
    const next: FilterState = { ...filters, equipment: [...filters.equipment, 'dumbbells'] };
    const count = evaluateFilters(workouts, next, feedback).passing.length;
    if (count > 0) {
      candidates.push({
        label: 'Include Dumbbells',
        description: 'Expand equipment options',
        matchCount: count,
        nextFilters: next,
      });
    }
  }

  // 4. Try clearing goal
  if (filters.goal) {
    const next: FilterState = { ...filters, goal: null };
    const count = evaluateFilters(workouts, next, feedback).passing.length;
    if (count > 0) {
      candidates.push({
        label: `Open up Goal (beyond ${GOAL_LABELS[filters.goal]})`,
        description: 'Keep all physical constraints',
        matchCount: count,
        nextFilters: next,
      });
    }
  }

  // 5. Last resort: relax one constraint
  if (candidates.length === 0 && filters.constraints.length > 0) {
    for (const c of filters.constraints) {
      const next: FilterState = { ...filters, constraints: filters.constraints.filter((x) => x !== c) };
      const count = evaluateFilters(workouts, next, feedback).passing.length;
      if (count > 0) {
        candidates.push({
          label: `Relax "${CONSTRAINT_LABELS[c]}"`,
          description: 'Single constraint change with most options',
          matchCount: count,
          nextFilters: next,
        });
      }
    }
  }

  if (candidates.length === 0) return null;
  // Prefer suggestions that yield >= 3 matches, breaking ties by first (least disruptive) priority
  const strongMatch = candidates.find((c) => c.matchCount >= 3);
  return strongMatch ?? candidates.sort((a, b) => b.matchCount - a.matchCount)[0];
}

export function rankWorkouts(
  workouts: WorkoutRecord[],
  filters: FilterState,
  feedback: CheckInFeedback[] = [],
): RankingResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const { passing, excluded } = evaluateFilters(workouts, filters, feedback);
  const ranked = applyCreatorDiversity(passing);
  const relaxSuggestion = ranked.length === 0 ? findClosestRelaxSuggestion(workouts, filters, feedback) : null;

  const t1 = typeof performance !== 'undefined' ? performance.now() : 0;

  return {
    ranked,
    allPassingCount: ranked.length,
    excluded,
    relaxSuggestion,
    queryTimeMs: Number((t1 - t0).toFixed(2)),
  };
}
