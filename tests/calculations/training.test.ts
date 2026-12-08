import { describe, expect, it } from "vitest";
import {
  calculateGoalProgress,
  calculateWeeklyAdherence,
  calculateWeeklyStreak,
  getProgressiveOverloadHint,
  getRecoveryRecommendations,
} from "@/lib/calculations/training";
import type { PlannedWorkout, RecoveryLog } from "@/types/domain";

describe("Training adherence, goals, streak, and recovery logic", () => {
  it("excludes planned rest days from weekly adherence denominator", () => {
    const week: PlannedWorkout[] = [
      {
        id: "1",
        plan_id: "p1",
        user_id: "u1",
        scheduled_date: "2026-12-07",
        workout_type: "easy_run",
        title: "Easy Run",
        target_duration_minutes: 30,
        target_distance_km: 4,
        status: "completed",
        notes: null,
      },
      {
        id: "2",
        plan_id: "p1",
        user_id: "u1",
        scheduled_date: "2026-12-08",
        workout_type: "rest",
        title: "Rest Day",
        target_duration_minutes: null,
        target_distance_km: null,
        status: "planned",
        notes: null,
      },
      {
        id: "3",
        plan_id: "p1",
        user_id: "u1",
        scheduled_date: "2026-12-09",
        workout_type: "strength_a",
        title: "Strength A",
        target_duration_minutes: 25,
        target_distance_km: null,
        status: "completed",
        notes: null,
      },
    ];

    const adherence = calculateWeeklyAdherence(week);
    expect(adherence.eligibleCount).toBe(2);
    expect(adherence.completedCount).toBe(2);
    expect(adherence.adherencePct).toBe(100);
  });

  it("handles pace goals inversely (lower seconds/km is better) and caps display at 100%", () => {
    const paceAchieved = calculateGoalProgress(
      { goal_type: "pace", target_value: 360 },
      340
    );
    expect(paceAchieved.achieved).toBe(true);
    expect(paceAchieved.displayPercent).toBe(100);
    expect(paceAchieved.rawPercent).toBeGreaterThan(100);

    const paceInProgress = calculateGoalProgress(
      { goal_type: "pace", target_value: 300 },
      375
    );
    expect(paceInProgress.achieved).toBe(false);
    expect(paceInProgress.displayPercent).toBe(80);
  });

  it("counts weekly streaks without letting planned rest days break them", () => {
    const workouts: PlannedWorkout[] = [
      {
        id: "w1-1",
        plan_id: "p1",
        user_id: "u1",
        scheduled_date: "2026-11-30",
        workout_type: "easy_run",
        title: "Easy",
        target_duration_minutes: 30,
        target_distance_km: 4,
        status: "completed",
        notes: null,
      },
      {
        id: "w1-2",
        plan_id: "p1",
        user_id: "u1",
        scheduled_date: "2026-12-01",
        workout_type: "rest",
        title: "Rest",
        target_duration_minutes: null,
        target_distance_km: null,
        status: "planned",
        notes: null,
      },
      {
        id: "w2-1",
        plan_id: "p2",
        user_id: "u1",
        scheduled_date: "2026-12-07",
        workout_type: "easy_run",
        title: "Easy",
        target_duration_minutes: 30,
        target_distance_km: 4,
        status: "completed",
        notes: null,
      },
    ];

    expect(calculateWeeklyStreak(workouts, new Date("2026-12-08T10:00:00"))).toBe(2);
  });

  it("treats pain separately from normal fatigue and avoids increasing intensity", () => {
    const painLog: RecoveryLog = {
      id: "r1",
      user_id: "u1",
      recorded_date: "2026-12-08",
      sleep_quality: 4,
      muscle_soreness: 2,
      fatigue: 2,
      motivation: 4,
      readiness: 4,
      pain_reported: true,
      pain_location: "Right shin",
      notes: null,
      created_at: "2026-12-08T06:00:00Z",
    };

    const rec = getRecoveryRecommendations(painLog, 200, 180);
    expect(rec.level).toBe("rest");
    expect(rec.avoidPlyometrics).toBe(true);

    const overloadHint = getProgressiveOverloadHint("bodyweight-squat", [], painLog);
    expect(overloadHint.toLowerCase()).toContain("hold current reps");
  });
});
