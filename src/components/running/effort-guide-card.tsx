"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Compass, MessageSquare } from "lucide-react";
import { Panel, StatusTag } from "@/components/ui/primitives";
import {
  buildEffortZones,
  deriveEffortBaseline,
  evaluateLivePaceStatus,
  getEffortGuideForActivity,
} from "@/lib/calculations/effort";
import type { ActivityType, RunningActivity, UserProfile } from "@/types/domain";

export function EffortGuideCard({
  activityType,
  activities,
  profile,
  livePaceSecondsPerKm = null,
  compact = false,
}: {
  activityType: ActivityType;
  activities: RunningActivity[];
  profile?: Pick<UserProfile, "current_pace_seconds_per_km"> | null;
  livePaceSecondsPerKm?: number | null;
  compact?: boolean;
}) {
  const [expandedAll, setExpandedAll] = useState(false);

  const baseline = useMemo(
    () => deriveEffortBaseline(activities, profile),
    [activities, profile]
  );
  const activeZone = useMemo(
    () => getEffortGuideForActivity(activityType, baseline),
    [activityType, baseline]
  );
  const allZones = useMemo(() => buildEffortZones(baseline), [baseline]);
  const liveStatus = useMemo(
    () => evaluateLivePaceStatus(livePaceSecondsPerKm, activityType, baseline),
    [livePaceSecondsPerKm, activityType, baseline]
  );

  return (
    <div
      className={`rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] ${
        compact ? "p-3.5" : "p-4"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <p className="font-display text-sm font-bold text-[var(--text-primary)]">
            No-Watch Effort Guide: {activeZone.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusTag tone="accent">{activeZone.rpeRange}</StatusTag>
          <StatusTag tone="neutral">{activeZone.hrEquivalent}</StatusTag>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <MessageSquare className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Talk Test (No HR sensor needed)</span>
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">
            {activeZone.talkTest}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {activeZone.breathingCue}
          </p>
        </div>

        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Suggested Target Pace
          </p>
          <p className="font-telemetry mt-1 text-base font-bold text-[var(--accent)]">
            {activeZone.paceRangeLabel}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {baseline
              ? baseline.sourceLabel
              : "Record at least 1 run (1 km+) to unlock personalized pace ranges."}
          </p>
        </div>
      </div>

      {liveStatus && (
        <div
          role="status"
          className={`mt-2.5 rounded-[10px] border px-3 py-2 text-xs font-semibold ${
            liveStatus.status === "on_target"
              ? "border-[var(--status-success)]/40 bg-[var(--status-success-soft)] text-[var(--status-success)]"
              : liveStatus.status === "too_fast"
                ? "border-[var(--status-warning)]/40 bg-[var(--status-warning-soft)] text-[var(--status-warning)]"
                : "border-[var(--status-info)]/40 bg-[var(--status-info-soft)] text-[var(--status-info)]"
          }`}
        >
          {liveStatus.label}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpandedAll((prev) => !prev)}
          aria-expanded={expandedAll}
          className="surface-enter inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--bg-muted)]"
        >
          {expandedAll ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{expandedAll ? "Hide all 4 effort zones" : "Compare all 4 effort zones"}</span>
        </button>
      </div>

      {expandedAll && (
        <div className="mt-2 overflow-x-auto border-t border-[var(--border-subtle)] pt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="py-1.5 pr-3">Zone</th>
                <th className="py-1.5 pr-3">Effort</th>
                <th className="py-1.5 pr-3">Talk Test</th>
                <th className="py-1.5">Target Pace</th>
              </tr>
            </thead>
            <tbody>
              {allZones.map((z) => {
                const isCurrent = z.key === activeZone.key;
                return (
                  <tr
                    key={z.key}
                    className={`border-b border-[var(--border-subtle)] ${
                      isCurrent ? "bg-[var(--accent-soft)]/50 font-semibold" : ""
                    }`}
                  >
                    <td className="py-2 pr-3 font-bold text-[var(--text-primary)]">{z.name}</td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{z.rpeRange}</td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{z.talkTest}</td>
                    <td className="font-telemetry py-2 font-semibold text-[var(--text-primary)]">
                      {z.paceRangeLabel}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function EffortZonesOverviewPanel({
  activities,
  profile,
}: {
  activities: RunningActivity[];
  profile?: Pick<UserProfile, "current_pace_seconds_per_km"> | null;
}) {
  const baseline = useMemo(
    () => deriveEffortBaseline(activities, profile),
    [activities, profile]
  );
  const zones = useMemo(() => buildEffortZones(baseline), [baseline]);

  return (
    <Panel className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
            Training Pace Zones &amp; Talk Test
          </h2>
        </div>
        <StatusTag tone={baseline ? "accent" : "neutral"}>
          {baseline ? "Personalized" : "Talk Test Mode"}
        </StatusTag>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        {baseline
          ? `${baseline.sourceLabel}. Designed for pacing by feel without needing a heart-rate watch.`
          : "No watch required. Log at least one run of 1 km or longer to add personalized pace windows alongside the Talk Test."}
      </p>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {zones.map((z) => (
          <div
            key={z.key}
            className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
          >
            <div className="flex items-center justify-between gap-1.5">
              <p className="font-display text-sm font-bold text-[var(--text-primary)]">{z.name}</p>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {z.rpeRange}
              </span>
            </div>
            <p className="font-telemetry mt-1.5 text-sm font-bold text-[var(--accent)]">
              {z.paceRangeLabel}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{z.talkTest}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}
