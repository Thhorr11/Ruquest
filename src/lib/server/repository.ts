import {
  ACTIVITY_XP_TABLE,
  RECOVERY_XP,
  WORKOUT_XP,
} from "@/lib/calculations/gamification";
import {
  calculatePaceSecondsPerKm,
  calculateSplitsFromGps,
  isValidRunForRecords,
} from "@/lib/calculations/running";
import { getWeekStartIso } from "@/lib/calculations/training";
import { ACHIEVEMENT_CATALOG } from "@/lib/catalog/static-catalog";
import {
  buildGamificationProfile,
  createXpTransactionIfEligible,
  evaluateNewlyEarnedAchievements,
  evaluateQuests,
} from "@/features/gamification/engine";
import { generateWeeklyPlan } from "@/features/training/planner-generator";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import type {
  EarnedAchievement,
  GamificationProfile,
  PlannedWorkout,
  QuestStatusView,
  RecoveryLog,
  RunningActivity,
  StravaConnectionRecord,
  StrengthWorkout,
  UserGoal,
  UserProfile,
  XpSourceType,
  XpTransaction,
} from "@/types/domain";
import { readLocalDb, writeLocalDb } from "./local-store";

function createDefaultProfile(userId: string, email: string, displayName?: string): UserProfile {
  const now = new Date().toISOString();
  return {
    id: userId,
    email,
    display_name: displayName || email.split("@")[0] || "Runner",
    age: null,
    height_cm: null,
    weight_kg: null,
    experience_level: "beginner",
    preferred_equipment: "bodyweight",
    weekly_frequency: 3,
    current_weekly_mileage_km: 10,
    comfortable_distance_km: 3,
    current_pace_seconds_per_km: null,
    target_race_distance: "5K",
    fitness_goals: ["improve_consistency"],
    available_days: ["monday", "tuesday", "thursday", "friday", "sunday"],
    preferred_running_days: ["monday", "thursday", "sunday"],
    preferred_strength_days: ["tuesday", "friday"],
    workout_duration_minutes: 35,
    perceived_fitness: 3,
    injury_notes: null,
    notifications_enabled: true,
    onboarding_completed: false,
    created_at: now,
    updated_at: now,
  };
}

export async function getUserProfile(
  userId: string,
  email: string
): Promise<UserProfile> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (data) {
        return { ...(data as UserProfile), email };
      }
    }
  }

  const db = readLocalDb();
  if (!db.profiles[userId]) {
    db.profiles[userId] = createDefaultProfile(userId, email);
    writeLocalDb(db);
  }
  return db.profiles[userId]!;
}

export async function updateUserProfile(
  userId: string,
  email: string,
  patch: Partial<UserProfile>
): Promise<UserProfile> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { email: _ignored, ...dbPatch } = patch;
      const { data, error } = await supabase
        .from("profiles")
        .update({ ...dbPatch, updated_at: now })
        .eq("id", userId)
        .select("*")
        .single();
      if (!error && data) {
        return { ...(data as UserProfile), email };
      }
    }
  }

  const db = readLocalDb();
  const current = db.profiles[userId] ?? createDefaultProfile(userId, email);
  const updated: UserProfile = {
    ...current,
    ...patch,
    id: userId,
    email,
    updated_at: now,
  };
  db.profiles[userId] = updated;

  // Generate an initial weekly plan automatically when onboarding completes and no plan exists yet.
  if (updated.onboarding_completed) {
    const hasPlan = db.planned_workouts.some((p) => p.user_id === userId);
    if (!hasPlan) {
      const generated = generateWeeklyPlan(userId, updated);
      db.planned_workouts.push(...generated);
    }
  }

  writeLocalDb(db);
  return updated;
}

export async function listGoals(userId: string): Promise<UserGoal[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("user_goals")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      return (data as UserGoal[]) ?? [];
    }
  }

  const db = readLocalDb();
  return db.goals
    .filter((g) => g.user_id === userId)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export async function createGoal(
  userId: string,
  input: Omit<UserGoal, "id" | "user_id" | "status" | "created_at">
): Promise<UserGoal> {
  const goal: UserGoal = {
    ...input,
    id: crypto.randomUUID(),
    user_id: userId,
    status: "active",
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("user_goals")
        .insert(goal)
        .select("*")
        .single();
      if (!error && data) return data as UserGoal;
    }
  }

  const db = readLocalDb();
  db.goals.push(goal);
  writeLocalDb(db);
  return goal;
}

export async function updateGoal(
  userId: string,
  goalId: string,
  patch: Partial<UserGoal>
): Promise<UserGoal | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("user_goals")
        .update(patch)
        .eq("id", goalId)
        .eq("user_id", userId)
        .select("*")
        .single();
      return (data as UserGoal) ?? null;
    }
  }

  const db = readLocalDb();
  const idx = db.goals.findIndex((g) => g.id === goalId && g.user_id === userId);
  if (idx === -1) return null;
  db.goals[idx] = { ...db.goals[idx]!, ...patch, id: goalId, user_id: userId };
  writeLocalDb(db);
  return db.goals[idx]!;
}

export async function deleteGoal(userId: string, goalId: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase
        .from("user_goals")
        .delete()
        .eq("id", goalId)
        .eq("user_id", userId);
      return !error;
    }
  }

  const db = readLocalDb();
  const before = db.goals.length;
  db.goals = db.goals.filter((g) => !(g.id === goalId && g.user_id === userId));
  writeLocalDb(db);
  return db.goals.length < before;
}

export async function listActivities(userId: string): Promise<RunningActivity[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("activities")
        .select("*, gps_points(*), running_splits(*)")
        .eq("user_id", userId)
        .order("started_at", { ascending: false });
      return (data as RunningActivity[]) ?? [];
    }
  }

  const db = readLocalDb();
  return db.activities
    .filter((a) => a.user_id === userId)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
}

export async function getActivityById(
  userId: string,
  activityId: string
): Promise<RunningActivity | null> {
  const all = await listActivities(userId);
  return all.find((a) => a.id === activityId) ?? null;
}

export async function createActivityAndEvaluate(
  userId: string,
  email: string,
  payload: Omit<RunningActivity, "id" | "user_id" | "created_at"> & { id?: string }
): Promise<{
  activity: RunningActivity;
  xp_awarded: number;
  xp_reason: string;
  unlocked_achievements: string[];
}> {
  const activityId = payload.id ?? crypto.randomUUID();
  const pace =
    payload.average_pace_seconds_per_km ??
    calculatePaceSecondsPerKm(payload.duration_seconds, payload.distance_meters);

  const normalizedPoints = (payload.gps_points ?? []).map((pt, i) => ({
    ...pt,
    id: pt.id || `${activityId}-pt-${i}`,
    activity_id: activityId,
  }));

  const splits =
    normalizedPoints.length >= 2
      ? calculateSplitsFromGps(activityId, normalizedPoints)
      : payload.splits ?? [];

  const activity: RunningActivity = {
    ...payload,
    id: activityId,
    user_id: userId,
    average_pace_seconds_per_km: pace,
    gps_points: normalizedPoints,
    splits,
    sync_status: "synced",
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    if (supabase) {
      const { gps_points: _g, splits: _s, sync_status: _st, external_id, ...baseRow } = activity;
      const row = external_id ? { ...baseRow, external_id } : baseRow;
      await supabase.from("activities").upsert(row);
      if (normalizedPoints.length > 0) {
        await supabase.from("gps_points").delete().eq("activity_id", activityId);
        await supabase.from("gps_points").insert(normalizedPoints);
      }
      if (splits.length > 0) {
        await supabase.from("running_splits").delete().eq("activity_id", activityId);
        await supabase.from("running_splits").insert(splits);
      }

      let xpAwarded = 0;
      let xpReason = "not_eligible";
      const xpClient = admin ?? supabase;
      if (isValidRunForRecords(activity) && xpClient) {
        const amount = ACTIVITY_XP_TABLE[activity.activity_type] ?? 50;
        const { data } = await xpClient.rpc("award_xp_transaction", {
          p_user_id: userId,
          p_source_type: "activity",
          p_source_id: activityId,
          p_xp_amount: amount,
        });
        const first = Array.isArray(data) ? data[0] : null;
        if (first?.awarded) {
          xpAwarded = amount;
          xpReason = "awarded";
        } else if (first?.reason) {
          xpReason = first.reason;
        }
      }
      return {
        activity,
        xp_awarded: xpAwarded,
        xp_reason: xpReason,
        unlocked_achievements: [],
      };
    }
  }

  const db = readLocalDb();
  const existingIdx = db.activities.findIndex(
    (a) => a.id === activityId && a.user_id === userId
  );
  if (existingIdx >= 0) {
    db.activities[existingIdx] = activity;
  } else {
    db.activities.push(activity);
  }

  // Mark matching planned run for the same date as completed automatically.
  const activityDate = activity.started_at.slice(0, 10);
  const matchingPlan = db.planned_workouts.find(
    (p) =>
      p.user_id === userId &&
      p.scheduled_date === activityDate &&
      (p.workout_type === "easy_run" ||
        p.workout_type === "long_run" ||
        p.workout_type === "quality_run") &&
      p.status === "planned"
  );
  if (matchingPlan) {
    matchingPlan.status = "completed";
  }

  let xpAwarded = 0;
  let xpReason = "not_eligible";
  if (isValidRunForRecords(activity)) {
    const amount = ACTIVITY_XP_TABLE[activity.activity_type] ?? 50;
    const res = awardLocalXp(db, userId, "activity", activity.id, amount);
    xpAwarded = res.awarded;
    xpReason = res.reason;
  }

  const unlocked = reconcileQuestsAndAchievementsLocal(db, userId, email);
  writeLocalDb(db);

  return {
    activity,
    xp_awarded: xpAwarded,
    xp_reason: xpReason,
    unlocked_achievements: unlocked,
  };
}

export async function deleteActivity(
  userId: string,
  activityId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase
        .from("activities")
        .delete()
        .eq("id", activityId)
        .eq("user_id", userId);
      return !error;
    }
  }

  const db = readLocalDb();
  const before = db.activities.length;
  db.activities = db.activities.filter(
    (a) => !(a.id === activityId && a.user_id === userId)
  );
  writeLocalDb(db);
  return db.activities.length < before;
}

export async function listWorkouts(userId: string): Promise<StrengthWorkout[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("workouts")
        .select("*, workout_exercises(*)")
        .eq("user_id", userId)
        .order("started_at", { ascending: false });
      return (data as StrengthWorkout[]) ?? [];
    }
  }

  const db = readLocalDb();
  return db.workouts
    .filter((w) => w.user_id === userId)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
}

export async function createWorkoutAndEvaluate(
  userId: string,
  email: string,
  payload: Omit<StrengthWorkout, "id" | "user_id" | "created_at"> & { id?: string }
): Promise<{
  workout: StrengthWorkout;
  xp_awarded: number;
  xp_reason: string;
  unlocked_achievements: string[];
}> {
  const workoutId = payload.id ?? crypto.randomUUID();
  const workout: StrengthWorkout = {
    ...payload,
    id: workoutId,
    user_id: userId,
    exercises: payload.exercises.map((ex, idx) => ({
      ...ex,
      id: ex.id || `${workoutId}-ex-${idx}`,
      workout_id: workoutId,
    })),
    sync_status: "synced",
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    if (supabase) {
      const { exercises: _ex, sync_status: _st, ...row } = workout;
      await supabase.from("workouts").upsert(row);
      let xpAwarded = 0;
      let xpReason = "not_eligible";
      const xpClient = admin ?? supabase;
      if (xpClient) {
        const { data } = await xpClient.rpc("award_xp_transaction", {
          p_user_id: userId,
          p_source_type: "workout",
          p_source_id: workoutId,
          p_xp_amount: WORKOUT_XP,
        });
        const first = Array.isArray(data) ? data[0] : null;
        if (first?.awarded) {
          xpAwarded = WORKOUT_XP;
          xpReason = "awarded";
        } else if (first?.reason) {
          xpReason = first.reason;
        }
      }
      return {
        workout,
        xp_awarded: xpAwarded,
        xp_reason: xpReason,
        unlocked_achievements: [],
      };
    }
  }

  const db = readLocalDb();
  db.workouts.push(workout);

  const workoutDate = workout.completed_at.slice(0, 10);
  const matchingPlan = db.planned_workouts.find(
    (p) =>
      p.user_id === userId &&
      p.scheduled_date === workoutDate &&
      (p.workout_type === "strength_a" || p.workout_type === "strength_b") &&
      p.status === "planned"
  );
  if (matchingPlan) {
    matchingPlan.status = "completed";
  }

  const xpRes = awardLocalXp(db, userId, "workout", workout.id, WORKOUT_XP);
  const unlocked = reconcileQuestsAndAchievementsLocal(db, userId, email);
  writeLocalDb(db);

  return {
    workout,
    xp_awarded: xpRes.awarded,
    xp_reason: xpRes.reason,
    unlocked_achievements: unlocked,
  };
}

export async function listPlannedWorkouts(
  userId: string,
  email: string
): Promise<PlannedWorkout[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("planned_workouts")
        .select("*")
        .eq("user_id", userId)
        .order("scheduled_date", { ascending: true });
      return (data as PlannedWorkout[]) ?? [];
    }
  }

  const db = readLocalDb();
  let items = db.planned_workouts.filter((p) => p.user_id === userId);
  const currentWeekStart = getWeekStartIso(new Date());
  const hasCurrentWeek = items.some((p) => {
    const dt = new Date(`${p.scheduled_date}T00:00:00`);
    return getWeekStartIso(dt) === currentWeekStart;
  });

  if (!hasCurrentWeek) {
    const profile = db.profiles[userId] ?? createDefaultProfile(userId, email);
    const generated = generateWeeklyPlan(userId, profile, new Date());
    db.planned_workouts.push(...generated);
    writeLocalDb(db);
    items = db.planned_workouts.filter((p) => p.user_id === userId);
  }

  return items.sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
}

export async function createPlannedWorkout(
  userId: string,
  input: Omit<PlannedWorkout, "id" | "plan_id" | "user_id">
): Promise<PlannedWorkout> {
  const dt = new Date(`${input.scheduled_date}T00:00:00`);
  const item: PlannedWorkout = {
    ...input,
    id: crypto.randomUUID(),
    plan_id: `plan-${getWeekStartIso(dt)}`,
    user_id: userId,
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("planned_workouts")
        .insert(item)
        .select("*")
        .single();
      if (data) return data as PlannedWorkout;
    }
  }

  const db = readLocalDb();
  db.planned_workouts.push(item);
  writeLocalDb(db);
  return item;
}

export async function updatePlannedWorkout(
  userId: string,
  email: string,
  workoutId: string,
  patch: Partial<PlannedWorkout>
): Promise<PlannedWorkout | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("planned_workouts")
        .update(patch)
        .eq("id", workoutId)
        .eq("user_id", userId)
        .select("*")
        .single();
      return (data as PlannedWorkout) ?? null;
    }
  }

  const db = readLocalDb();
  const idx = db.planned_workouts.findIndex(
    (p) => p.id === workoutId && p.user_id === userId
  );
  if (idx === -1) return null;
  const updated: PlannedWorkout = {
    ...db.planned_workouts[idx]!,
    ...patch,
    id: workoutId,
    user_id: userId,
  };
  db.planned_workouts[idx] = updated;

  // Award planned recovery XP only once per completed planned recovery workout.
  if (updated.workout_type === "recovery" && updated.status === "completed") {
    awardLocalXp(db, userId, "recovery", `planned-recovery:${updated.id}`, RECOVERY_XP);
  }

  reconcileQuestsAndAchievementsLocal(db, userId, email);
  writeLocalDb(db);
  return updated;
}

export async function listRecoveryLogs(userId: string): Promise<RecoveryLog[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("recovery_logs")
        .select("*")
        .eq("user_id", userId)
        .order("recorded_date", { ascending: false });
      return (data as RecoveryLog[]) ?? [];
    }
  }

  const db = readLocalDb();
  return db.recovery_logs
    .filter((r) => r.user_id === userId)
    .sort((a, b) => b.recorded_date.localeCompare(a.recorded_date));
}

export async function upsertRecoveryLog(
  userId: string,
  email: string,
  input: Omit<RecoveryLog, "id" | "user_id" | "created_at">
): Promise<{ log: RecoveryLog; xp_awarded: number; xp_reason: string }> {
  const db = readLocalDb();
  const existingIdx = db.recovery_logs.findIndex(
    (r) => r.user_id === userId && r.recorded_date === input.recorded_date
  );

  const log: RecoveryLog =
    existingIdx >= 0
      ? {
          ...db.recovery_logs[existingIdx]!,
          ...input,
        }
      : {
          ...input,
          id: crypto.randomUUID(),
          user_id: userId,
          created_at: new Date().toISOString(),
        };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase
        .from("recovery_logs")
        .upsert(log, { onConflict: "user_id,recorded_date" });
      return { log, xp_awarded: 0, xp_reason: "logged" };
    }
  }

  if (existingIdx >= 0) {
    db.recovery_logs[existingIdx] = log;
  } else {
    db.recovery_logs.push(log);
  }

  // Unique per recorded_date prevents farming repeated recovery logs on the same day.
  const xpRes = awardLocalXp(
    db,
    userId,
    "recovery",
    `recovery-log:${input.recorded_date}`,
    RECOVERY_XP
  );
  reconcileQuestsAndAchievementsLocal(db, userId, email);
  writeLocalDb(db);

  return { log, xp_awarded: xpRes.awarded, xp_reason: xpRes.reason };
}

export async function getGamificationSnapshot(
  userId: string,
  email: string
): Promise<{
  profile: GamificationProfile;
  quests: QuestStatusView[];
}> {
  const userProfile = await getUserProfile(userId, email);
  const goals = await listGoals(userId);
  const activities = await listActivities(userId);
  const workouts = await listWorkouts(userId);
  const plannedWorkouts = await listPlannedWorkouts(userId, email);
  const recoveryLogs = await listRecoveryLogs(userId);

  let transactions: XpTransaction[] = [];
  let earnedAchievements: EarnedAchievement[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data: txData } = await supabase
        .from("xp_transactions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      const { data: achData } = await supabase
        .from("user_achievements")
        .select("achievement_id, earned_at")
        .eq("user_id", userId);
      transactions = (txData as XpTransaction[]) ?? [];
      earnedAchievements = (achData as EarnedAchievement[]) ?? [];
    }
  } else {
    const db = readLocalDb();
    reconcileQuestsAndAchievementsLocal(db, userId, email);
    writeLocalDb(db);
    transactions = db.xp_transactions
      .filter((t) => t.user_id === userId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    earnedAchievements = db.earned_achievements
      .filter((a) => a.user_id === userId)
      .map(({ achievement_id, earned_at }) => ({ achievement_id, earned_at }));
  }

  const inputs = {
    userId,
    profile: userProfile,
    goals,
    activities,
    workouts,
    plannedWorkouts,
    recoveryLogs,
    transactions,
    earnedAchievements,
  };

  return {
    profile: buildGamificationProfile(inputs),
    quests: evaluateQuests(inputs),
  };
}

function awardLocalXp(
  db: ReturnType<typeof readLocalDb>,
  userId: string,
  sourceType: XpSourceType,
  sourceId: string,
  xpAmount: number
): { awarded: number; reason: string } {
  const userTxs = db.xp_transactions.filter((t) => t.user_id === userId);
  const { transaction, reason } = createXpTransactionIfEligible(
    userTxs,
    userId,
    sourceType,
    sourceId,
    xpAmount
  );
  if (!transaction) {
    return { awarded: 0, reason };
  }
  db.xp_transactions.push(transaction);
  return { awarded: transaction.xp_amount, reason: "awarded" };
}

function reconcileQuestsAndAchievementsLocal(
  db: ReturnType<typeof readLocalDb>,
  userId: string,
  email: string
): string[] {
  const profile = db.profiles[userId] ?? createDefaultProfile(userId, email);
  const goals = db.goals.filter((g) => g.user_id === userId);
  const activities = db.activities.filter((a) => a.user_id === userId);
  const workouts = db.workouts.filter((w) => w.user_id === userId);
  const plannedWorkouts = db.planned_workouts.filter((p) => p.user_id === userId);
  const recoveryLogs = db.recovery_logs.filter((r) => r.user_id === userId);

  const quests = evaluateQuests({
    userId,
    profile,
    goals,
    activities,
    workouts,
    plannedWorkouts,
    recoveryLogs,
    transactions: db.xp_transactions.filter((t) => t.user_id === userId),
    earnedAchievements: db.earned_achievements.filter((a) => a.user_id === userId),
  });

  for (const q of quests) {
    if (q.completed) {
      awardLocalXp(
        db,
        userId,
        "quest",
        `${q.quest.quest_type}:${q.quest.slug}:${q.period_key}`,
        q.quest.xp_reward
      );
    }
  }

  const newlyEarnedIds = evaluateNewlyEarnedAchievements({
    userId,
    profile,
    goals,
    activities,
    workouts,
    plannedWorkouts,
    recoveryLogs,
    transactions: db.xp_transactions.filter((t) => t.user_id === userId),
    earnedAchievements: db.earned_achievements.filter((a) => a.user_id === userId),
  });

  const now = new Date().toISOString();
  for (const achId of newlyEarnedIds) {
    db.earned_achievements.push({
      user_id: userId,
      achievement_id: achId,
      earned_at: now,
    });
    const def = ACHIEVEMENT_CATALOG.find((a) => a.id === achId);
    if (def && def.xp_reward > 0) {
      awardLocalXp(db, userId, "achievement", achId, def.xp_reward);
    }
  }

  return newlyEarnedIds;
}

export async function exportAllUserData(userId: string, email: string) {
  const [profile, goals, activities, workouts, planned_workouts, recovery_logs, gamification] =
    await Promise.all([
      getUserProfile(userId, email),
      listGoals(userId),
      listActivities(userId),
      listWorkouts(userId),
      listPlannedWorkouts(userId, email),
      listRecoveryLogs(userId),
      getGamificationSnapshot(userId, email),
    ]);

  return {
    exported_at: new Date().toISOString(),
    app: "RUNQUEST",
    profile,
    goals,
    activities,
    workouts,
    planned_workouts,
    recovery_logs,
    gamification,
  };
}

export async function deleteLocalAccount(userId: string): Promise<void> {
  const db = readLocalDb();
  db.accounts = db.accounts.filter((a) => a.id !== userId);
  delete db.profiles[userId];
  db.goals = db.goals.filter((g) => g.user_id !== userId);
  db.activities = db.activities.filter((a) => a.user_id !== userId);
  db.workouts = db.workouts.filter((w) => w.user_id !== userId);
  db.planned_workouts = db.planned_workouts.filter((p) => p.user_id !== userId);
  db.recovery_logs = db.recovery_logs.filter((r) => r.user_id !== userId);
  db.xp_transactions = db.xp_transactions.filter((t) => t.user_id !== userId);
  db.earned_achievements = db.earned_achievements.filter((a) => a.user_id !== userId);
  delete db.strava_connections[userId];
  for (const [token, session] of Object.entries(db.sessions)) {
    if (session.user_id === userId) {
      delete db.sessions[token];
    }
  }
  writeLocalDb(db);
}

export async function getStravaConnection(
  userId: string
): Promise<StravaConnectionRecord | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("strava_connections")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      return (data as StravaConnectionRecord | null) ?? null;
    }
  }

  const db = readLocalDb();
  return db.strava_connections[userId] ?? null;
}

export async function upsertStravaConnection(
  record: Omit<StravaConnectionRecord, "created_at" | "updated_at"> & {
    created_at?: string;
  }
): Promise<StravaConnectionRecord> {
  const now = new Date().toISOString();
  const full: StravaConnectionRecord = {
    ...record,
    created_at: record.created_at ?? now,
    updated_at: now,
  };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("strava_connections")
        .upsert(full, { onConflict: "user_id" })
        .select("*")
        .single();
      if (!error && data) {
        return data as StravaConnectionRecord;
      }
      if (error) {
        throw new Error(
          `Unable to save Strava connection (${error.message}). Make sure migration 0003_strava_integration.sql has been applied.`
        );
      }
    }
  }

  const db = readLocalDb();
  const existing = db.strava_connections[record.user_id];
  const saved: StravaConnectionRecord = {
    ...full,
    created_at: existing?.created_at ?? full.created_at,
  };
  db.strava_connections[record.user_id] = saved;
  writeLocalDb(db);
  return saved;
}

export async function deleteStravaConnection(userId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.from("strava_connections").delete().eq("user_id", userId);
      return;
    }
  }

  const db = readLocalDb();
  delete db.strava_connections[userId];
  writeLocalDb(db);
}
