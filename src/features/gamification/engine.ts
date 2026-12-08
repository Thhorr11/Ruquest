import {
  calculateLevelProgress,
  evaluateXpTransactionEligibility,
} from "@/lib/calculations/gamification";
import { isValidRunForRecords } from "@/lib/calculations/running";
import {
  calculateWeeklyAdherence,
  calculateWeeklyStreak,
  getWeekStartIso,
  toLocalDateIso,
} from "@/lib/calculations/training";
import { ACHIEVEMENT_CATALOG, QUEST_CATALOG } from "@/lib/catalog/static-catalog";
import type {
  EarnedAchievement,
  GamificationProfile,
  PlannedWorkout,
  QuestStatusView,
  RecoveryLog,
  RunningActivity,
  StrengthWorkout,
  UserGoal,
  UserProfile,
  XpSourceType,
  XpTransaction,
} from "@/types/domain";

export interface GamificationInputs {
  userId: string;
  profile: UserProfile | null;
  goals: UserGoal[];
  activities: RunningActivity[];
  workouts: StrengthWorkout[];
  plannedWorkouts: PlannedWorkout[];
  recoveryLogs: RecoveryLog[];
  transactions: XpTransaction[];
  earnedAchievements: EarnedAchievement[];
  now?: Date;
}

export function getPeriodKey(questType: "daily" | "weekly" | "monthly", now: Date): string {
  if (questType === "daily") return toLocalDateIso(now);
  if (questType === "weekly") return `week:${getWeekStartIso(now)}`;
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `month:${now.getFullYear()}-${month}`;
}

export function evaluateQuests(inputs: GamificationInputs): QuestStatusView[] {
  const now = inputs.now ?? new Date();
  const todayIso = toLocalDateIso(now);
  const weekStartIso = getWeekStartIso(now);
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const validRuns = inputs.activities.filter(isValidRunForRecords);

  const weekRuns = validRuns.filter((a) => a.started_at.slice(0, 10) >= weekStartIso);
  const weekStrength = inputs.workouts.filter(
    (w) => w.completed_at.slice(0, 10) >= weekStartIso
  );
  const weekPlanned = inputs.plannedWorkouts.filter((p) => {
    const dt = new Date(`${p.scheduled_date}T00:00:00`);
    return getWeekStartIso(dt) === weekStartIso;
  });
  const weekAdherence = calculateWeeklyAdherence(weekPlanned);

  const monthRuns = validRuns.filter((a) => a.started_at.slice(0, 7) === monthPrefix);
  const monthStrength = inputs.workouts.filter(
    (w) => w.completed_at.slice(0, 7) === monthPrefix
  );
  const monthDistanceKm =
    monthRuns.reduce((sum, a) => sum + a.distance_meters, 0) / 1000;

  const todayPlannedDone = inputs.plannedWorkouts.some(
    (p) =>
      p.scheduled_date === todayIso &&
      p.workout_type !== "rest" &&
      p.status === "completed"
  );
  const todayRecoveryLogged = inputs.recoveryLogs.some(
    (r) => r.recorded_date === todayIso
  );

  // Adapt quest targets to user profile and active goals.
  const weeklyRunTarget = Math.max(
    1,
    inputs.goals.find((g) => g.goal_type === "weekly_runs" && g.status === "active")
      ?.target_value ??
      inputs.profile?.preferred_running_days.length ??
      3
  );
  const weeklyStrengthTarget = Math.max(
    1,
    inputs.goals.find((g) => g.goal_type === "weekly_strength" && g.status === "active")
      ?.target_value ??
      inputs.profile?.preferred_strength_days.length ??
      2
  );
  const monthlyDistanceTarget = Math.max(
    10,
    inputs.goals.find((g) => g.goal_type === "distance" && g.status === "active")
      ?.target_value ??
      Math.round((inputs.profile?.current_weekly_mileage_km ?? 10) * 4)
  );

  return QUEST_CATALOG.map((quest) => {
    const periodKey = getPeriodKey(quest.quest_type, now);
    let current = 0;
    let target = quest.requirements.target;

    switch (quest.requirements.metric) {
      case "today_planned_completed":
        current = todayPlannedDone ? 1 : 0;
        break;
      case "today_recovery_logged":
        current = todayRecoveryLogged ? 1 : 0;
        break;
      case "weekly_runs":
        current = weekRuns.length;
        target = weeklyRunTarget;
        break;
      case "weekly_strength":
        current = weekStrength.length;
        target = weeklyStrengthTarget;
        break;
      case "weekly_long_runs":
        current = weekRuns.filter((r) => r.activity_type === "long_run").length;
        break;
      case "weekly_adherence_pct":
        current = weekAdherence.eligibleCount > 0 ? weekAdherence.adherencePct : 0;
        break;
      case "monthly_runs":
        current = monthRuns.length;
        target = Math.max(4, weeklyRunTarget * 4);
        break;
      case "monthly_strength":
        current = monthStrength.length;
        target = Math.max(4, weeklyStrengthTarget * 4);
        break;
      case "monthly_distance_km":
        current = Math.round(monthDistanceKm * 10) / 10;
        target = monthlyDistanceTarget;
        break;
      default:
        current = 0;
    }

    const completed = target > 0 && current >= target;
    const progressPct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

    return {
      quest,
      period_key: periodKey,
      current_value: current,
      target_value: target,
      progress_pct: progressPct,
      completed,
      completed_at: completed ? now.toISOString() : null,
    };
  });
}

export function evaluateNewlyEarnedAchievements(
  inputs: GamificationInputs
): string[] {
  const validRuns = inputs.activities.filter(isValidRunForRecords);
  const totalRuns = validRuns.length;
  const maxRunDistance = validRuns.reduce(
    (max, r) => Math.max(max, r.distance_meters),
    0
  );
  const totalDistance = validRuns.reduce((sum, r) => sum + r.distance_meters, 0);
  const totalStrength = inputs.workouts.length;
  const weeklyStreak = calculateWeeklyStreak(inputs.plannedWorkouts, inputs.now);

  const completedWeeklyQuests = inputs.transactions.filter(
    (t) => t.source_type === "quest" && t.source_id.includes("weekly")
  ).length;
  const completedMonthlyQuests = inputs.transactions.filter(
    (t) => t.source_type === "quest" && t.source_id.includes("monthly")
  ).length;

  const earnedSet = new Set(inputs.earnedAchievements.map((e) => e.achievement_id));
  const newlyEarned: string[] = [];

  for (const ach of ACHIEVEMENT_CATALOG) {
    if (earnedSet.has(ach.id)) continue;

    let metricValue = 0;
    switch (ach.requirement.metric) {
      case "total_runs":
        metricValue = totalRuns;
        break;
      case "max_run_distance_m":
        metricValue = maxRunDistance;
        break;
      case "total_distance_m":
        metricValue = totalDistance;
        break;
      case "total_strength_workouts":
        metricValue = totalStrength;
        break;
      case "weekly_streak":
        metricValue = weeklyStreak;
        break;
      case "completed_weekly_quests":
        metricValue = completedWeeklyQuests;
        break;
      case "completed_monthly_quests":
        metricValue = completedMonthlyQuests;
        break;
      default:
        metricValue = 0;
    }

    if (metricValue >= ach.requirement.target) {
      newlyEarned.push(ach.id);
    }
  }

  return newlyEarned;
}

export function buildGamificationProfile(
  inputs: GamificationInputs
): GamificationProfile {
  const totalXp = inputs.transactions.reduce((sum, tx) => sum + tx.xp_amount, 0);
  const levelInfo = calculateLevelProgress(totalXp);
  const validRuns = inputs.activities.filter(isValidRunForRecords);
  const totalRunningDistance = validRuns.reduce((sum, a) => sum + a.distance_meters, 0);
  const weeklyStreak = calculateWeeklyStreak(inputs.plannedWorkouts, inputs.now);
  const completedQuestsCount = inputs.transactions.filter(
    (tx) => tx.source_type === "quest"
  ).length;

  return {
    total_xp: totalXp,
    ...levelInfo,
    weekly_streak: weeklyStreak,
    total_completed_quests: completedQuestsCount,
    total_running_distance_m: Math.round(totalRunningDistance),
    total_strength_workouts: inputs.workouts.length,
    earned_achievements: inputs.earnedAchievements,
    transactions: inputs.transactions,
  };
}

export function createXpTransactionIfEligible(
  existingTransactions: XpTransaction[],
  userId: string,
  sourceType: XpSourceType,
  sourceId: string,
  xpAmount: number,
  now: Date = new Date()
): { transaction: XpTransaction | null; reason: string } {
  const decision = evaluateXpTransactionEligibility(
    existingTransactions,
    userId,
    sourceType,
    sourceId,
    xpAmount,
    now
  );

  if (!decision.allowed) {
    return { transaction: null, reason: decision.reason };
  }

  return {
    transaction: {
      id: crypto.randomUUID(),
      user_id: userId,
      source_type: sourceType,
      source_id: sourceId,
      xp_amount: xpAmount,
      created_at: now.toISOString(),
    },
    reason: "awarded",
  };
}
