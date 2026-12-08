"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspace } from "@/hooks/use-workspace-data";
import { Panel, StatePanel, StatusTag } from "@/components/ui/primitives";
import { EffortZonesOverviewPanel } from "@/components/running/effort-guide-card";
import {
  calculatePaceSecondsPerKm,
  calculatePersonalRecords,
  calculateSessionLoad,
  formatDistanceKm,
  formatDuration,
  formatPace,
  isValidRunForRecords,
} from "@/lib/calculations/running";
import {
  calculateGoalProgress,
  getWeekStartIso,
  toLocalDateIso,
} from "@/lib/calculations/training";

export default function AnalyticsPage() {
  const { loading, profile, activities, workouts, goals } = useWorkspace();

  const validRuns = useMemo(
    () => activities.filter(isValidRunForRecords),
    [activities]
  );

  const totalDistanceMeters = validRuns.reduce((s, r) => s + r.distance_meters, 0);
  const totalDurationSeconds = validRuns.reduce((s, r) => s + r.duration_seconds, 0);
  const overallAvgPace = calculatePaceSecondsPerKm(
    totalDurationSeconds,
    totalDistanceMeters
  );
  const bestPace = validRuns.reduce<number | null>((best, r) => {
    const p =
      r.average_pace_seconds_per_km ??
      calculatePaceSecondsPerKm(r.duration_seconds, r.distance_meters);
    if (!p) return best;
    return best === null || p < best ? p : best;
  }, null);

  const personalRecords = useMemo(
    () => calculatePersonalRecords(activities),
    [activities]
  );

  // Build last 6 weeks series (weekly distance, strength sessions, session load)
  const weeklySeries = useMemo(() => {
    const currentWeekStart = new Date(`${getWeekStartIso(new Date())}T00:00:00`);
    const buckets: Array<{
      weekKey: string;
      label: string;
      distanceKm: number;
      strengthSessions: number;
      trainingLoad: number;
    }> = [];

    for (let i = 5; i >= 0; i -= 1) {
      const start = new Date(currentWeekStart);
      start.setDate(start.getDate() - i * 7);
      const key = toLocalDateIso(start);
      buckets.push({
        weekKey: key,
        label: key.slice(5),
        distanceKm: 0,
        strengthSessions: 0,
        trainingLoad: 0,
      });
    }

    const map = new Map(buckets.map((b) => [b.weekKey, b]));
    for (const run of validRuns) {
      const wk = getWeekStartIso(new Date(run.started_at));
      const b = map.get(wk);
      if (b) {
        b.distanceKm = Math.round((b.distanceKm + run.distance_meters / 1000) * 100) / 100;
        b.trainingLoad += calculateSessionLoad(run.duration_seconds / 60, run.session_rpe);
      }
    }
    for (const w of workouts) {
      const wk = getWeekStartIso(new Date(w.completed_at));
      const b = map.get(wk);
      if (b) {
        b.strengthSessions += 1;
        b.trainingLoad += calculateSessionLoad(w.duration_seconds / 60, w.session_rpe);
      }
    }

    return buckets;
  }, [validRuns, workouts]);

  const paceSeries = useMemo(() => {
    return [...validRuns]
      .reverse()
      .slice(-10)
      .map((run) => {
        const paceSec =
          run.average_pace_seconds_per_km ??
          calculatePaceSecondsPerKm(run.duration_seconds, run.distance_meters) ??
          0;
        return {
          date: run.started_at.slice(5, 10),
          paceMinPerKm: Math.round((paceSec / 60) * 100) / 100,
        };
      });
  }, [validRuns]);

  const currentWeekKey = getWeekStartIso(new Date());
  const thisWeekBucket = weeklySeries.find((b) => b.weekKey === currentWeekKey);
  const currentMonthPrefix = new Date().toISOString().slice(0, 7);
  const monthlyDistanceKm =
    validRuns
      .filter((r) => r.started_at.slice(0, 7) === currentMonthPrefix)
      .reduce((s, r) => s + r.distance_meters, 0) / 1000;

  const tooltipStyle = {
    backgroundColor: "var(--bg-elevated)",
    border: "1px solid var(--border-subtle)",
    borderRadius: "12px",
    color: "var(--text-primary)",
    fontSize: "12px",
  };

  if (loading) {
    return (
      <StatePanel
        kind="loading"
        title="Loading performance analytics"
        message="Aggregating your persisted runs, strength workouts, and training load."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Performance Analytics</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Calculated strictly from your saved GPS runs, manual runs, and strength logs.
        </p>
      </div>

      {/* Totals Summary */}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel>
          <dt className="text-xs font-semibold text-[var(--text-secondary)]">
            Total Distance
          </dt>
          <dd className="font-telemetry mt-1 text-xl font-extrabold">
            {formatDistanceKm(totalDistanceMeters)} km
          </dd>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {monthlyDistanceKm.toFixed(1)} km this month
          </p>
        </Panel>
        <Panel>
          <dt className="text-xs font-semibold text-[var(--text-secondary)]">
            Total Running Time
          </dt>
          <dd className="font-telemetry mt-1 text-xl font-extrabold">
            {formatDuration(totalDurationSeconds)}
          </dd>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {validRuns.length} valid runs
          </p>
        </Panel>
        <Panel>
          <dt className="text-xs font-semibold text-[var(--text-secondary)]">
            Average Pace
          </dt>
          <dd className="font-telemetry mt-1 text-xl font-extrabold">
            {formatPace(overallAvgPace)} /km
          </dd>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Best: {formatPace(bestPace)} /km
          </p>
        </Panel>
        <Panel>
          <dt className="text-xs font-semibold text-[var(--text-secondary)]">
            Weekly Load
          </dt>
          <dd className="font-telemetry mt-1 text-xl font-extrabold">
            {thisWeekBucket?.trainingLoad ?? 0} AU
          </dd>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Duration x RPE monitor
          </p>
        </Panel>
      </dl>

      {validRuns.length === 0 && workouts.length === 0 ? (
        <StatePanel
          kind="empty"
          title="No training history to chart yet"
          message="Record at least one run or home strength session so RUNQUEST can calculate your weekly mileage, pace trend, and training load."
          action={
            <Link
              href="/run"
              className="inline-flex min-h-11 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              Record Your First Run
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              How many kilometers did you run each week? (Last 6 weeks)
            </h2>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="distanceKm" name="Distance (km)" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              How is your average pace trending? (min/km, lower is faster)
            </h2>
            {paceSeries.length < 2 ? (
              <p className="mt-8 text-sm text-[var(--text-secondary)]">
                Log at least two runs to plot pace progression over time.
              </p>
            ) : (
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={paceSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <YAxis reversed tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line
                      type="monotone"
                      dataKey="paceMinPerKm"
                      name="Pace (min/km)"
                      stroke="var(--accent)"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "var(--accent)" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          <Panel>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              How is your weekly session training load changing? (Duration x RPE)
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Simple monitoring metric in arbitrary units (AU), not a medical injury prediction
              model.
            </p>
            <div className="mt-3 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="trainingLoad" name="Load (AU)" fill="var(--status-info)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              How consistent are your weekly strength sessions?
            </h2>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="strengthSessions"
                    name="Strength Sessions"
                    fill="var(--status-success)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
      )}

      {/* Training Pace Zones & Talk Test (No-Watch Pacing) */}
      <EffortZonesOverviewPanel activities={activities} profile={profile} />

      {/* Personal Records & Goals */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <h2 className="text-base font-bold">Personal Records (Valid Runs Only)</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <th className="py-2 pr-3">Distance</th>
                  <th className="py-2 pr-3">Best Pace</th>
                  <th className="py-2 pr-3">Est. Time</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="font-telemetry text-xs">
                {personalRecords.map((pr) => (
                  <tr key={pr.label} className="border-b border-[var(--border-subtle)]">
                    <td className="py-2.5 pr-3 font-bold">{pr.label}</td>
                    <td className="py-2.5 pr-3">
                      {pr.bestPaceSecondsPerKm
                        ? `${formatPace(pr.bestPaceSecondsPerKm)} /km`
                        : "Not set"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {pr.estimatedTimeSeconds
                        ? formatDuration(pr.estimatedTimeSeconds)
                        : "--:--"}
                    </td>
                    <td className="py-2.5 text-[var(--text-secondary)]">
                      {pr.recordedAt ? pr.recordedAt.slice(0, 10) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Active Goal Progress</h2>
            <Link
              href="/profile"
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Manage goals
            </Link>
          </div>
          {goals.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              No active goals configured yet. Set a weekly mileage, pace, or strength goal on your
              Profile page.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {goals
                .filter((g) => g.status === "active")
                .map((goal) => {
                  let currentVal = 0;
                  if (goal.goal_type === "weekly_mileage") {
                    currentVal = thisWeekBucket?.distanceKm ?? 0;
                  } else if (goal.goal_type === "distance") {
                    currentVal = Math.round(monthlyDistanceKm * 10) / 10;
                  } else if (goal.goal_type === "pace") {
                    currentVal = bestPace ? Math.round(bestPace) : 0;
                  } else if (goal.goal_type === "weekly_runs") {
                    currentVal = validRuns.filter(
                      (r) => getWeekStartIso(new Date(r.started_at)) === currentWeekKey
                    ).length;
                  } else if (goal.goal_type === "weekly_strength") {
                    currentVal = thisWeekBucket?.strengthSessions ?? 0;
                  } else {
                    currentVal = validRuns.length + workouts.length;
                  }

                  const prog = calculateGoalProgress(goal, currentVal);
                  return (
                    <li
                      key={goal.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{goal.title}</span>
                        <StatusTag tone={prog.achieved ? "success" : "neutral"}>
                          {prog.displayPercent}%
                        </StatusTag>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${prog.displayPercent}%` }}
                        />
                      </div>
                      <p className="font-telemetry mt-1.5 text-xs text-[var(--text-secondary)]">
                        {goal.goal_type === "pace"
                          ? `Current best: ${formatPace(currentVal)} /km (Target: ${formatPace(
                              goal.target_value
                            )} /km)`
                          : `${currentVal} / ${goal.target_value} ${goal.unit}`}
                      </p>
                    </li>
                  );
                })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
