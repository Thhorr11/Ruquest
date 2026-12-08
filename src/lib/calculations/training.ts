import type {
  PlannedWorkout,
  RecoveryLog,
  StrengthWorkout,
  UserGoal,
} from "@/types/domain";

export interface AdherenceResult {
  completedCount: number;
  eligibleCount: number;
  adherencePct: number;
}

/**
 * Planned rest days are excluded from the adherence denominator per PRD Section 8.4.
 */
export function calculateWeeklyAdherence(
  workouts: PlannedWorkout[]
): AdherenceResult {
  const eligible = workouts.filter((w) => w.workout_type !== "rest");
  if (eligible.length === 0) {
    return { completedCount: 0, eligibleCount: 0, adherencePct: 0 };
  }
  const completedCount = eligible.filter((w) => w.status === "completed").length;
  return {
    completedCount,
    eligibleCount: eligible.length,
    adherencePct: Math.round((completedCount / eligible.length) * 100),
  };
}

export interface GoalProgressResult {
  actualValue: number;
  targetValue: number;
  rawPercent: number;
  displayPercent: number;
  achieved: boolean;
}

/**
 * Computes goal progress. Pace goals invert direction because lower seconds/km is faster.
 */
export function calculateGoalProgress(
  goal: Pick<UserGoal, "goal_type" | "target_value">,
  currentValue: number
): GoalProgressResult {
  if (goal.target_value <= 0 || currentValue <= 0) {
    return {
      actualValue: currentValue,
      targetValue: goal.target_value,
      rawPercent: 0,
      displayPercent: 0,
      achieved: false,
    };
  }

  let rawPercent: number;
  let achieved: boolean;

  if (goal.goal_type === "pace") {
    rawPercent = (goal.target_value / currentValue) * 100;
    achieved = currentValue <= goal.target_value;
  } else {
    rawPercent = (currentValue / goal.target_value) * 100;
    achieved = currentValue >= goal.target_value;
  }

  const roundedRaw = Math.round(rawPercent * 10) / 10;
  return {
    actualValue: currentValue,
    targetValue: goal.target_value,
    rawPercent: roundedRaw,
    displayPercent: Math.min(100, Math.round(rawPercent)),
    achieved,
  };
}

export function getWeekStartIso(date: Date = new Date()): string {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const diff = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - diff);
  return toLocalDateIso(copy);
}

export function toLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Counts consecutive adherence weeks (>= 70% completed eligible planned sessions).
 * Rest days never break streak; missed individual sessions do not trigger punishment.
 */
export function calculateWeeklyStreak(
  allPlannedWorkouts: PlannedWorkout[],
  referenceDate: Date = new Date()
): number {
  if (allPlannedWorkouts.length === 0) return 0;

  const byWeek = new Map<string, PlannedWorkout[]>();
  for (const w of allPlannedWorkouts) {
    const dt = new Date(`${w.scheduled_date}T00:00:00`);
    const weekKey = getWeekStartIso(dt);
    const list = byWeek.get(weekKey) ?? [];
    list.push(w);
    byWeek.set(weekKey, list);
  }

  let streak = 0;
  const cursor = new Date(`${getWeekStartIso(referenceDate)}T00:00:00`);

  for (let i = 0; i < 52; i += 1) {
    const key = toLocalDateIso(cursor);
    const weekItems = byWeek.get(key) ?? [];
    const { eligibleCount, adherencePct } = calculateWeeklyAdherence(weekItems);

    if (eligibleCount > 0 && adherencePct >= 70) {
      streak += 1;
    } else if (i === 0) {
      // Current week still in progress does not wipe prior completed weeks.
      cursor.setDate(cursor.getDate() - 7);
      continue;
    } else {
      break;
    }
    cursor.setDate(cursor.getDate() - 7);
  }

  return streak;
}

export interface RecoveryGuidance {
  level: "ready" | "caution" | "rest";
  headline: string;
  guidance: string[];
  avoidPlyometrics: boolean;
}

export function getRecoveryRecommendations(
  latestLog: RecoveryLog | null,
  currentWeeklyLoad: number,
  previousWeeklyLoad: number
): RecoveryGuidance {
  if (!latestLog) {
    return {
      level: "ready",
      headline: "Log today's readiness check-in",
      guidance: [
        "Record sleep, soreness, and fatigue before intense sessions to guide daily adjustments.",
      ],
      avoidPlyometrics: false,
    };
  }

  const guidance: string[] = [];
  let level: "ready" | "caution" | "rest" = "ready";
  let avoidPlyometrics = false;

  if (latestLog.pain_reported) {
    level = "rest";
    avoidPlyometrics = true;
    guidance.push(
      "You reported pain separately from normal training fatigue. Replace high-impact or intense sessions with rest and monitor whether discomfort persists."
    );
    guidance.push(
      "RUNQUEST cannot diagnose injuries. Consult a qualified health professional if pain continues or worsens."
    );
  }

  if (latestLog.fatigue >= 4 || latestLog.muscle_soreness >= 4 || latestLog.readiness <= 2) {
    if (level !== "rest") level = "caution";
    avoidPlyometrics = true;
    guidance.push(
      "Fatigue or soreness is elevated. Consider an easy run, mobility work, or an extra rest day instead of tempo or intervals."
    );
    guidance.push("Skip plyometric drills until legs feel responsive again.");
  }

  if (latestLog.sleep_quality <= 2) {
    if (level === "ready") level = "caution";
    guidance.push(
      "Low sleep quality reduces recovery capacity. Keep today's effort aerobic and avoid adding extra volume."
    );
  }

  if (previousWeeklyLoad > 0 && currentWeeklyLoad > previousWeeklyLoad * 1.25) {
    if (level === "ready") level = "caution";
    guidance.push(
      "Weekly session load is up more than 25% compared to last week. Keep upcoming days steady rather than stacking hard sessions."
    );
  }

  if (guidance.length === 0) {
    guidance.push(
      "Readiness indicators look balanced for your scheduled session. Keep warm-ups gradual and stop early if sharp pain appears."
    );
  }

  const headline =
    level === "rest"
      ? "Prioritize recovery and monitor pain"
      : level === "caution"
        ? "Consider an easy session today"
        : "Ready for planned training";

  return { level, headline, guidance, avoidPlyometrics };
}

export function getProgressiveOverloadHint(
  exerciseSlug: string,
  workouts: StrengthWorkout[],
  latestRecovery: RecoveryLog | null
): string {
  if (latestRecovery?.pain_reported || (latestRecovery && latestRecovery.fatigue >= 4)) {
    return "Hold current reps and load today because elevated fatigue or pain was reported.";
  }

  const matchingLogs = workouts
    .flatMap((w) => w.exercises)
    .filter((ex) => ex.exercise_slug === exerciseSlug && !ex.skipped);

  if (matchingLogs.length === 0) {
    return "Focus on smooth technique and controlled tempo before adding repetitions or load.";
  }

  if (matchingLogs.length < 2) {
    return "Repeat this setup once more to lock in consistent form before progressing.";
  }

  const last = matchingLogs[0]!;
  const avgReps =
    last.reps_per_set.length > 0
      ? Math.round(
          last.reps_per_set.reduce((sum, v) => sum + v, 0) / last.reps_per_set.length
        )
      : 0;

  if (avgReps >= 12) {
    return "You completed 12+ reps cleanly across sets. Consider slowing tempo or adding light resistance next session.";
  }

  return `Previous average: ${avgReps} reps across ${last.sets_completed} sets. Aim to add 1 clean rep per set within your target range.`;
}
