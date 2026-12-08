"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  Flame,
  Play,
  Trophy,
} from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace-data";
import { RunnerAvatar } from "@/components/ui/brand-mark";
import { ThemeToggleButton } from "@/components/theme-provider";
import {
  Button,
  ModalDialog,
  Panel,
  StatePanel,
  StatusTag,
} from "@/components/ui/primitives";
import { RecoveryCheckinCard } from "@/components/dashboard/recovery-checkin-card";
import {
  calculateSessionLoad,
  formatDistanceKm,
  formatPace,
  isValidRunForRecords,
} from "@/lib/calculations/running";
import {
  calculateWeeklyAdherence,
  getRecoveryRecommendations,
  getWeekStartIso,
  toLocalDateIso,
} from "@/lib/calculations/training";
import {
  deriveEffortBaseline,
  getEffortGuideForActivity,
} from "@/lib/calculations/effort";

function formatShortTodayHeader(date: Date): string {
  const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
  const day = date.getDate();
  return `${weekday} ${day} · Today`;
}

export default function HomeDashboardPage() {
  const {
    loading,
    error,
    profile,
    activities,
    workouts,
    plannedWorkouts,
    recoveryLogs,
    gamification,
    quests,
    refresh,
  } = useWorkspace();

  const [remindersOpen, setRemindersOpen] = useState(false);

  if (loading) {
    return (
      <StatePanel
        kind="loading"
        title="Loading your training workspace"
        message="Fetching today's scheduled workout, weekly progress, and character progression."
      />
    );
  }

  if (error && !profile) {
    return (
      <StatePanel
        kind="error"
        title="Could not load dashboard"
        message={error}
        action={<Button onClick={() => void refresh()}>Retry</Button>}
      />
    );
  }

  const now = new Date();
  const todayIso = toLocalDateIso(now);
  const weekStartIso = getWeekStartIso(now);
  const prevWeekStartDate = new Date(`${weekStartIso}T00:00:00`);
  prevWeekStartDate.setDate(prevWeekStartDate.getDate() - 7);
  const prevWeekStartIso = toLocalDateIso(prevWeekStartDate);

  const todayWorkout = plannedWorkouts.find((p) => p.scheduled_date === todayIso) ?? null;
  const currentWeekPlanned = plannedWorkouts.filter((p) => {
    const dt = new Date(`${p.scheduled_date}T00:00:00`);
    return getWeekStartIso(dt) === weekStartIso;
  });
  const adherence = calculateWeeklyAdherence(currentWeekPlanned);

  const validRuns = activities.filter(isValidRunForRecords);
  const weeklyRuns = validRuns.filter((a) => a.started_at.slice(0, 10) >= weekStartIso);
  const weeklyDistanceMeters = weeklyRuns.reduce((sum, a) => sum + a.distance_meters, 0);
  const weeklyWorkouts = workouts.filter((w) => w.completed_at.slice(0, 10) >= weekStartIso);

  const currentWeekLoad =
    weeklyRuns.reduce(
      (sum, a) => sum + calculateSessionLoad(a.duration_seconds / 60, a.session_rpe),
      0
    ) +
    weeklyWorkouts.reduce(
      (sum, w) => sum + calculateSessionLoad(w.duration_seconds / 60, w.session_rpe),
      0
    );

  const prevWeekRuns = validRuns.filter(
    (a) =>
      a.started_at.slice(0, 10) >= prevWeekStartIso &&
      a.started_at.slice(0, 10) < weekStartIso
  );
  const prevWeekLoad = prevWeekRuns.reduce(
    (sum, a) => sum + calculateSessionLoad(a.duration_seconds / 60, a.session_rpe),
    0
  );

  const todayRecovery = recoveryLogs.find((r) => r.recorded_date === todayIso) ?? null;
  const latestRecovery = recoveryLogs[0] ?? null;
  const recoveryGuidance = getRecoveryRecommendations(
    latestRecovery,
    currentWeekLoad,
    prevWeekLoad
  );

  const featuredQuests = quests.filter((q) => q.quest.quest_type !== "monthly").slice(0, 3);
  const recentRun = validRuns[0] ?? null;

  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const displayName = profile?.display_name ?? "Runner";
  const firstName = displayName.trim().split(/\s+/)[0] || "Runner";

  const isStrengthDay =
    todayWorkout?.workout_type === "strength_a" ||
    todayWorkout?.workout_type === "strength_b";
  const isRecoveryDay = todayWorkout?.workout_type === "recovery";
  const isRestDay = todayWorkout?.workout_type === "rest";
  const isRunDay =
    todayWorkout?.workout_type === "easy_run" ||
    todayWorkout?.workout_type === "long_run" ||
    todayWorkout?.workout_type === "quality_run";

  const todayRunActivityType =
    todayWorkout?.workout_type === "quality_run"
      ? "tempo_run"
      : todayWorkout?.workout_type === "long_run"
        ? "long_run"
        : "easy_run";

  const todayEffortGuide = isRunDay
    ? getEffortGuideForActivity(
        todayRunActivityType,
        deriveEffortBaseline(activities, profile)
      )
    : null;

  const workoutXpReward = isStrengthDay ? 40 : isRecoveryDay ? 20 : isRestDay ? 0 : 50;

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringPct = Math.max(0, Math.min(100, adherence.adherencePct));
  const ringDashOffset = ringCircumference * (1 - ringPct / 100);

  const reminders: Array<{ id: string; title: string; detail: string; href: string; cta: string }> =
    [];
  if (todayWorkout && todayWorkout.status !== "completed" && !isRestDay) {
    reminders.push({
      id: "today-workout",
      title: `Scheduled today: ${todayWorkout.title}`,
      detail: todayWorkout.target_distance_km
        ? `Target ${todayWorkout.target_distance_km} km (${todayWorkout.target_duration_minutes ?? 30} min).`
        : `Target ${todayWorkout.target_duration_minutes ?? 25} min session.`,
      href: isStrengthDay ? `/train?template=${todayWorkout.workout_type}` : "/run",
      cta: isStrengthDay ? "Open Train" : "Open Run",
    });
  }
  if (!todayRecovery) {
    reminders.push({
      id: "readiness-checkin",
      title: "Daily readiness check-in pending",
      detail: "Log sleep, soreness, and fatigue below to earn +10 XP and get pacing guidance.",
      href: "#readiness-section",
      cta: "Log below",
    });
  }
  if (recoveryGuidance.level !== "ready") {
    reminders.push({
      id: "recovery-alert",
      title: recoveryGuidance.headline,
      detail: recoveryGuidance.guidance[0] ?? "Consider dialing back intensity today.",
      href: "/planner",
      cta: "Adjust plan",
    });
  }

  async function markTodayComplete() {
    if (!todayWorkout) return;
    await fetch(`/api/planner/${todayWorkout.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });
    await refresh();
  }

  return (
    <div className="space-y-5">
      {/* Android-first Greeting Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-[var(--text-secondary)]">
            {formatShortTodayHeader(now)}
          </p>
          <h1 className="font-display mt-0.5 text-[24px] leading-[30px] font-bold tracking-[-0.4px] text-[var(--text-primary)] sm:text-[28px] sm:leading-[34px] sm:tracking-[-0.5px]">
            {greeting}, {firstName}.
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRemindersOpen(true)}
            aria-label={
              reminders.length > 0
                ? `Training reminders (${reminders.length} pending)`
                : "Training reminders"
            }
            className="surface-enter relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-control)] hover:bg-[var(--bg-elevated)] active:scale-[0.97]"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {reminders.length > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-surface)]"
              />
            )}
          </button>

          <Link
            href="/profile"
            aria-label="Open runner profile"
            className="surface-enter rounded-full hover:opacity-90 active:scale-[0.97]"
          >
            <RunnerAvatar
              name={displayName}
              level={gamification?.current_level ?? 1}
              size="md"
              variant="circle"
              showLevel={false}
            />
          </Link>
        </div>
      </header>

      {/* Primary Focus Card: Today's Workout (Elevated #1D2520 surface + SVG adherence ring) */}
      <Panel elevated className="border-[var(--border-subtle)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  todayWorkout?.status === "completed"
                    ? "bg-[var(--status-success)]"
                    : isRestDay || !todayWorkout
                      ? "bg-[var(--text-muted)]"
                      : "bg-[var(--accent)]"
                }`}
              />
              <span
                className={`text-xs font-semibold ${
                  todayWorkout?.status === "completed"
                    ? "text-[var(--status-success)]"
                    : isRestDay || !todayWorkout
                      ? "text-[var(--text-secondary)]"
                      : "text-[var(--accent)]"
                }`}
              >
                {todayWorkout?.status === "completed"
                  ? "Completed Today"
                  : isRestDay
                    ? "Planned Rest Day"
                    : "Today's Workout"}
              </span>
            </div>

            <h2 className="font-display mt-2 text-[22px] leading-[28px] font-bold tracking-[-0.25px] text-[var(--text-primary)] sm:text-[24px]">
              {todayWorkout ? todayWorkout.title : "Open Training Day"}
            </h2>

            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {isRestDay
                ? "Recovery builds durability. Rest days protect your streak."
                : todayWorkout
                  ? [
                      todayWorkout.target_distance_km
                        ? `${todayWorkout.target_distance_km} km`
                        : null,
                      todayWorkout.target_duration_minutes
                        ? `${todayWorkout.target_duration_minutes} min`
                        : null,
                      todayWorkout.workout_type.replaceAll("_", " "),
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "No session scheduled today. Start an ad-hoc run or generate a plan."}
            </p>

            {todayEffortGuide && (
              <p className="mt-1.5 text-xs font-medium text-[var(--text-secondary)]">
                Effort cue:{" "}
                <span className="text-[var(--text-primary)]">
                  {todayEffortGuide.rpeRange} · {todayEffortGuide.talkTest}
                </span>
                {todayEffortGuide.fastPaceSec
                  ? ` (${todayEffortGuide.paceRangeLabel})`
                  : ""}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[var(--status-warning)]">
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-telemetry">
                {gamification?.weekly_streak ?? 0}-week streak
                {workoutXpReward > 0 ? ` · +${workoutXpReward} XP` : ""}
              </span>
            </div>
          </div>

          {/* Real Weekly Plan Adherence SVG Ring */}
          <div
            className="relative flex h-20 w-20 shrink-0 items-center justify-center"
            role="img"
            aria-label={`Weekly plan adherence ${ringPct} percent (${adherence.completedCount} of ${adherence.eligibleCount} sessions)`}
          >
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="var(--bg-muted)"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="xp-bar-fill"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-telemetry text-base leading-none font-bold text-[var(--text-primary)]">
                {ringPct}%
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                Week
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          {isStrengthDay ? (
            <Link
              href={`/train?template=${todayWorkout.workout_type}`}
              className="surface-enter inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[12px] bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <Dumbbell className="h-4 w-4" aria-hidden="true" />
              <span>Start Strength Session</span>
            </Link>
          ) : isRecoveryDay && todayWorkout?.status !== "completed" ? (
            <Button
              onClick={() => void markTodayComplete()}
              size="lg"
              className="flex-1"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Complete Recovery (+20 XP)</span>
            </Button>
          ) : (
            <Link
              href="/run"
              className="surface-enter inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[12px] bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Start Running</span>
            </Link>
          )}

          <div className="flex gap-2.5">
            <Link
              href="/planner"
              className="surface-enter inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] active:scale-[0.98] sm:flex-none"
            >
              <Calendar className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Plan</span>
            </Link>
            <Link
              href="/analytics"
              className="surface-enter inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] active:scale-[0.98] sm:flex-none"
            >
              <BarChart3 className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Stats</span>
            </Link>
          </div>
        </div>
      </Panel>

      {/* Runner Character Card (Interactive link to /quests) */}
      <Link
        href="/quests"
        className="surface-enter group flex items-center gap-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)]"
      >
        <RunnerAvatar
          name={displayName}
          level={gamification?.current_level ?? 1}
          size="character"
          variant="crest"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display truncate text-base font-bold text-[var(--text-primary)]">
              {gamification?.rank ?? "Beginner Runner"}
            </p>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
              aria-hidden="true"
            />
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-telemetry font-semibold text-[var(--text-secondary)]">
              Level {gamification?.current_level ?? 1} · {gamification?.total_xp ?? 0} XP
            </span>
            <span className="font-telemetry text-[var(--text-muted)]">
              {gamification?.xp_into_level ?? 0}/{gamification?.xp_needed_for_level ?? 100} XP
            </span>
          </div>

          <div
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
            role="progressbar"
            aria-valuenow={gamification?.level_progress_pct ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Level XP progress"
          >
            <div
              className="xp-bar-fill h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${gamification?.level_progress_pct ?? 0}%` }}
            />
          </div>
        </div>
      </Link>

      {/* Secondary Asymmetric Split: Weekly Progress & Quests + Daily Readiness */}
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          {/* Weekly Progress Summary */}
          <Panel>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold">This Week&apos;s Progress</h2>
              </div>
              <Link
                href="/analytics"
                className="text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Full analytics
              </Link>
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Mileage
                </dt>
                <dd className="font-telemetry mt-1 text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                  {formatDistanceKm(weeklyDistanceMeters)}
                  <span className="ml-0.5 text-xs font-medium text-[var(--text-muted)]">km</span>
                </dd>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {weeklyRuns.length} {weeklyRuns.length === 1 ? "run" : "runs"}
                </p>
              </div>

              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Strength
                </dt>
                <dd className="font-telemetry mt-1 text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                  {weeklyWorkouts.length}
                </dd>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {weeklyWorkouts.length === 1 ? "session" : "sessions"}
                </p>
              </div>

              <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Adherence
                </dt>
                <dd className="font-telemetry mt-1 text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                  {adherence.eligibleCount > 0 ? `${adherence.adherencePct}%` : "0%"}
                </dd>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {adherence.completedCount}/{adherence.eligibleCount} done
                </p>
              </div>
            </dl>

            {recentRun ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <span className="text-[var(--text-secondary)]">
                  Latest run ({recentRun.started_at.slice(0, 10)})
                </span>
                <span className="font-telemetry font-semibold text-[var(--text-primary)]">
                  {formatDistanceKm(recentRun.distance_meters)} km at{" "}
                  {formatPace(recentRun.average_pace_seconds_per_km)} /km
                </span>
              </div>
            ) : (
              <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                No runs recorded yet. Tap Start Running above to track with GPS or log manually.
              </p>
            )}
          </Panel>

          {/* Active Quests Snapshot */}
          <Panel>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold">Active Quests</h2>
              </div>
              <Link
                href="/quests"
                className="text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                All quests
              </Link>
            </div>

            <ul className="mt-4 space-y-3">
              {featuredQuests.map((item) => (
                <li
                  key={item.quest.id}
                  className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.quest.title}
                    </p>
                    <StatusTag tone={item.completed ? "success" : "accent"}>
                      {item.completed ? "Done" : `+${item.quest.xp_reward} XP`}
                    </StatusTag>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="xp-bar-fill h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${item.progress_pct}%` }}
                      />
                    </div>
                    <span className="font-telemetry text-xs text-[var(--text-secondary)]">
                      {item.current_value}/{item.target_value}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        {/* Daily Recovery Reminder & Check-in */}
        <div id="readiness-section">
          <RecoveryCheckinCard
            todayLog={todayRecovery}
            guidance={recoveryGuidance}
            onSaved={refresh}
          />
        </div>
      </div>

      {/* Training Reminders & Quick Appearance Modal */}
      <ModalDialog
        open={remindersOpen}
        onClose={() => setRemindersOpen(false)}
        title="Training Reminders"
        description="Real-time cues from your schedule and daily readiness logs."
      >
        <div className="space-y-3">
          {reminders.length === 0 ? (
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-sm text-[var(--text-secondary)]">
              All caught up for today. Your workout and readiness status are up to date.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {reminders.map((item) => (
                <li
                  key={item.id}
                  className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <p className="text-sm font-bold text-[var(--text-primary)]">{item.title}</p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.detail}</p>
                  <div className="mt-2.5">
                    {item.href.startsWith("#") ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRemindersOpen(false);
                          document
                            .querySelector(item.href)
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="text-xs font-semibold text-[var(--accent)] hover:underline"
                      >
                        {item.cta}
                      </button>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={() => setRemindersOpen(false)}
                        className="text-xs font-semibold text-[var(--accent)] hover:underline"
                      >
                        {item.cta}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Display Theme</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Switch between Dark Track and Daylight mode.
              </p>
            </div>
            <ThemeToggleButton />
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
