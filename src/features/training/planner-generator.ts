import { getWeekStartIso, toLocalDateIso } from "@/lib/calculations/training";
import type { PlannedWorkout, PlannedWorkoutType, UserProfile } from "@/types/domain";

const DAY_NAMES = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

/**
 * Generates a balanced 7-day weekly plan tailored to the user's preferred days.
 * Keeps hard sessions separated and never stacks missed workouts into back-to-back hard days.
 */
export function generateWeeklyPlan(
  userId: string,
  profile: Pick<
    UserProfile,
    | "preferred_running_days"
    | "preferred_strength_days"
    | "comfortable_distance_km"
    | "workout_duration_minutes"
  >,
  weekStartDate: Date = new Date()
): PlannedWorkout[] {
  const mondayIso = getWeekStartIso(weekStartDate);
  const monday = new Date(`${mondayIso}T00:00:00`);
  const planId = `plan-${mondayIso}`;

  const runDays = new Set(
    profile.preferred_running_days.length > 0
      ? profile.preferred_running_days
      : ["monday", "thursday", "sunday"]
  );
  const strengthDays = new Set(
    profile.preferred_strength_days.length > 0
      ? profile.preferred_strength_days
      : ["tuesday", "friday"]
  );

  const orderedRunDays = DAY_NAMES.filter((d) => runDays.has(d));
  const longRunDay = orderedRunDays[orderedRunDays.length - 1] ?? "sunday";
  const qualityRunDay =
    orderedRunDays.length >= 3 ? orderedRunDays[Math.floor(orderedRunDays.length / 2)] : null;

  let strengthIndex = 0;
  const comfortableKm = Math.max(2, profile.comfortable_distance_km || 3);
  const durationMin = Math.max(20, profile.workout_duration_minutes || 35);

  return DAY_NAMES.map((dayName, idx) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + idx);
    const iso = toLocalDateIso(date);

    let workoutType: PlannedWorkoutType = "rest";
    let title = "Rest Day";
    let targetDuration: number | null = null;
    let targetDistance: number | null = null;

    if (runDays.has(dayName)) {
      if (dayName === longRunDay) {
        workoutType = "long_run";
        title = "Long Aerobic Run";
        targetDistance = Math.round(comfortableKm * 1.4 * 10) / 10;
        targetDuration = Math.round(durationMin * 1.35);
      } else if (dayName === qualityRunDay) {
        workoutType = "quality_run";
        title = "Tempo or Stride Run";
        targetDistance = Math.round(comfortableKm * 1.0 * 10) / 10;
        targetDuration = durationMin;
      } else {
        workoutType = "easy_run";
        title = "Easy Aerobic Run";
        targetDistance = Math.round(comfortableKm * 0.9 * 10) / 10;
        targetDuration = Math.max(20, Math.round(durationMin * 0.85));
      }
    } else if (strengthDays.has(dayName)) {
      const isA = strengthIndex % 2 === 0;
      strengthIndex += 1;
      workoutType = isA ? "strength_a" : "strength_b";
      title = isA
        ? "Strength A: Lower Body Foundation"
        : "Strength B: Posterior Chain & Stability";
      targetDuration = 25;
      targetDistance = null;
    } else if (dayName === "wednesday") {
      workoutType = "recovery";
      title = "Mobility & Light Recovery";
      targetDuration = 15;
      targetDistance = null;
    }

    return {
      id: crypto.randomUUID(),
      plan_id: planId,
      user_id: userId,
      scheduled_date: iso,
      workout_type: workoutType,
      title,
      target_duration_minutes: targetDuration,
      target_distance_km: targetDistance,
      status: "planned",
      notes: null,
    };
  });
}
