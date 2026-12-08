"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  flushSyncQueue,
  listSyncQueue,
  loadWorkspaceCache,
  saveWorkspaceCache,
} from "@/lib/storage/indexeddb";
import type {
  GamificationProfile,
  PlannedWorkout,
  QuestStatusView,
  RecoveryLog,
  RunningActivity,
  StrengthWorkout,
  UserGoal,
  UserProfile,
} from "@/types/domain";

export interface WorkspaceSnapshot {
  loading: boolean;
  error: string | null;
  online: boolean;
  pendingSyncCount: number;
  authMode: "supabase" | "local";
  profile: UserProfile | null;
  goals: UserGoal[];
  activities: RunningActivity[];
  workouts: StrengthWorkout[];
  plannedWorkouts: PlannedWorkout[];
  recoveryLogs: RecoveryLog[];
  gamification: GamificationProfile | null;
  quests: QuestStatusView[];
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceSnapshot | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [authMode, setAuthMode] = useState<"supabase" | "local">("local");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [goals, setGoals] = useState<UserGoal[]>([]);
  const [activities, setActivities] = useState<RunningActivity[]>([]);
  const [workouts, setWorkouts] = useState<StrengthWorkout[]>([]);
  const [plannedWorkouts, setPlannedWorkouts] = useState<PlannedWorkout[]>([]);
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>([]);
  const [gamification, setGamification] = useState<GamificationProfile | null>(null);
  const [quests, setQuests] = useState<QuestStatusView[]>([]);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const queue = await listSyncQueue();
      setPendingSyncCount(queue.length);

      const profileRes = await fetch("/api/profile", { cache: "no-store" });
      if (profileRes.status === 401) {
        router.replace("/login");
        return;
      }
      if (!profileRes.ok) {
        throw new Error("Could not load your profile.");
      }
      const profileJson = (await profileRes.json()) as {
        profile: UserProfile;
        mode: "supabase" | "local";
      };

      setProfile(profileJson.profile);
      setAuthMode(profileJson.mode);

      const [
        goalsRes,
        activitiesRes,
        workoutsRes,
        plannerRes,
        recoveryRes,
        gamProfileRes,
        questsRes,
      ] = await Promise.all([
        fetch("/api/goals", { cache: "no-store" }),
        fetch("/api/activities", { cache: "no-store" }),
        fetch("/api/workouts", { cache: "no-store" }),
        fetch("/api/planner/week", { cache: "no-store" }),
        fetch("/api/recovery", { cache: "no-store" }),
        fetch("/api/gamification/profile", { cache: "no-store" }),
        fetch("/api/gamification/quests", { cache: "no-store" }),
      ]);

      const [
        goalsJson,
        activitiesJson,
        workoutsJson,
        plannerJson,
        recoveryJson,
        gamProfileJson,
        questsJson,
      ] = await Promise.all([
        goalsRes.json(),
        activitiesRes.json(),
        workoutsRes.json(),
        plannerRes.json(),
        recoveryRes.json(),
        gamProfileRes.json(),
        questsRes.json(),
      ]);

      const nextGoals = (goalsJson.goals ?? []) as UserGoal[];
      const nextActivities = (activitiesJson.activities ?? []) as RunningActivity[];
      const nextWorkouts = (workoutsJson.workouts ?? []) as StrengthWorkout[];
      const nextPlanned = (plannerJson.all_planned_workouts ?? []) as PlannedWorkout[];
      const nextRecovery = (recoveryJson.recovery_logs ?? []) as RecoveryLog[];
      const nextGam = (gamProfileJson.gamification ?? null) as GamificationProfile | null;
      const nextQuests = (questsJson.quests ?? []) as QuestStatusView[];

      setGoals(nextGoals);
      setActivities(nextActivities);
      setWorkouts(nextWorkouts);
      setPlannedWorkouts(nextPlanned);
      setRecoveryLogs(nextRecovery);
      setGamification(nextGam);
      setQuests(nextQuests);

      await saveWorkspaceCache(profileJson.profile.id, {
        profile: profileJson.profile,
        goals: nextGoals,
        activities: nextActivities,
        workouts: nextWorkouts,
        planned_workouts: nextPlanned,
        recovery_logs: nextRecovery,
        xp_transactions: nextGam?.transactions ?? [],
        earned_achievements: nextGam?.earned_achievements ?? [],
      });
    } catch (err) {
      if (profile?.id) {
        const cached = await loadWorkspaceCache(profile.id);
        if (cached) {
          setGoals(cached.goals);
          setActivities(cached.activities);
          setWorkouts(cached.workouts);
          setPlannedWorkouts(cached.planned_workouts);
          setRecoveryLogs(cached.recovery_logs);
        }
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect right now. Offline cache will be used where available."
      );
    } finally {
      setLoading(false);
    }
  }, [profile?.id, router]);

  const syncNow = useCallback(async () => {
    const result = await flushSyncQueue();
    setPendingSyncCount(result.remaining);
    if (result.synced > 0) {
      await refresh();
    }
  }, [refresh]);

  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const handleOnline = () => {
      setOnline(true);
      void syncNow();
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void refresh();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refresh, syncNow]);

  return (
    <WorkspaceContext.Provider
      value={{
        loading,
        error,
        online,
        pendingSyncCount,
        authMode,
        profile,
        goals,
        activities,
        workouts,
        plannedWorkouts,
        recoveryLogs,
        gamification,
        quests,
        refresh,
        syncNow,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
