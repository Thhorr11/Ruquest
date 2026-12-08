"use client";

import React, { useState } from "react";
import { Award, CheckCircle2, Flame, Shield, Trophy } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace-data";
import { ACHIEVEMENT_CATALOG } from "@/lib/catalog/static-catalog";
import { RunnerAvatar } from "@/components/ui/brand-mark";
import { Panel, StatePanel, StatusTag } from "@/components/ui/primitives";
import { formatDistanceKm } from "@/lib/calculations/running";
import type { QuestType } from "@/types/domain";

export default function QuestsPage() {
  const { loading, profile, gamification, quests } = useWorkspace();
  const [questFilter, setQuestFilter] = useState<QuestType | "all">("all");

  if (loading) {
    return (
      <StatePanel
        kind="loading"
        title="Loading RPG progression"
        message="Calculating your server-validated XP, quests, and achievements."
      />
    );
  }

  const earnedMap = new Map(
    (gamification?.earned_achievements ?? []).map((a) => [a.achievement_id, a.earned_at])
  );

  const visibleQuests =
    questFilter === "all"
      ? quests
      : quests.filter((q) => q.quest.quest_type === questFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Runner Quests &amp; Rank</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          XP rewards sustainable adherence, balanced strength, and recovery rather than excessive
          volume.
        </p>
      </div>

      {/* Runner Character Sheet */}
      <Panel elevated className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <RunnerAvatar
              name={profile?.display_name ?? "Runner"}
              level={gamification?.current_level ?? 1}
              size="character"
              variant="crest"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  {gamification?.rank ?? "Beginner Runner"}
                </h2>
                <StatusTag tone="accent">
                  Level {gamification?.current_level ?? 1}
                </StatusTag>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Next level requires{" "}
                <span className="font-telemetry font-semibold text-[var(--text-primary)]">
                  {(gamification?.xp_needed_for_level ?? 100) -
                    (gamification?.xp_into_level ?? 0)}{" "}
                  XP
                </span>{" "}
                more ({gamification?.total_xp ?? 0} XP total).
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
            <Flame className="h-4 w-4 text-[var(--status-warning)]" aria-hidden="true" />
            <div>
              <p className="font-telemetry text-sm font-bold text-[var(--text-primary)]">
                {gamification?.weekly_streak ?? 0} week streak
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Rest days do not break streak
              </p>
            </div>
          </div>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
          role="progressbar"
          aria-valuenow={gamification?.level_progress_pct ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Runner level progress"
        >
          <div
            className="xp-bar-fill h-full rounded-full bg-[var(--accent)]"
            style={{ width: `${gamification?.level_progress_pct ?? 0}%` }}
          />
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <dt className="text-xs text-[var(--text-secondary)]">Total Running</dt>
            <dd className="font-telemetry mt-0.5 text-base font-bold">
              {formatDistanceKm(gamification?.total_running_distance_m ?? 0)} km
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <dt className="text-xs text-[var(--text-secondary)]">Strength Workouts</dt>
            <dd className="font-telemetry mt-0.5 text-base font-bold">
              {gamification?.total_strength_workouts ?? 0}
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <dt className="text-xs text-[var(--text-secondary)]">Quests Cleared</dt>
            <dd className="font-telemetry mt-0.5 text-base font-bold">
              {gamification?.total_completed_quests ?? 0}
            </dd>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <dt className="text-xs text-[var(--text-secondary)]">Achievements</dt>
            <dd className="font-telemetry mt-0.5 text-base font-bold">
              {earnedMap.size}/{ACHIEVEMENT_CATALOG.length}
            </dd>
          </div>
        </dl>
      </Panel>

      {/* Quests Section */}
      <section aria-labelledby="quests-list-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="quests-list-heading" className="text-lg font-bold">
              Active Quests &amp; Challenges
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter quests by timeframe"
            className="inline-flex flex-wrap gap-1 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] p-1"
          >
            {(["all", "daily", "weekly", "monthly"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={questFilter === tab}
                onClick={() => setQuestFilter(tab)}
                className={`min-h-11 rounded-md px-3 text-xs font-semibold capitalize ${
                  questFilter === tab
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {visibleQuests.map((item) => (
            <Panel key={item.quest.id} className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <StatusTag tone="neutral" className="mb-1 capitalize">
                    {item.quest.quest_type}
                  </StatusTag>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {item.quest.title}
                  </h3>
                </div>
                <StatusTag tone={item.completed ? "success" : "accent"}>
                  {item.completed ? "Completed" : `+${item.quest.xp_reward} XP`}
                </StatusTag>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {item.quest.description}
              </p>
              <div className="flex items-center gap-3 pt-1">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${item.progress_pct}%` }}
                  />
                </div>
                <span className="font-telemetry text-xs font-semibold text-[var(--text-primary)]">
                  {item.current_value}/{item.target_value}
                </span>
              </div>
            </Panel>
          ))}
        </div>
      </section>

      {/* Achievements Catalog */}
      <section aria-labelledby="achievements-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 id="achievements-heading" className="text-lg font-bold">
            Achievement Collection
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENT_CATALOG.map((ach) => {
            const earnedAt = earnedMap.get(ach.id);
            const earned = Boolean(earnedAt);
            return (
              <Panel
                key={ach.id}
                className={earned ? "border-[var(--status-success)]" : undefined}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {ach.name}
                  </h3>
                  {earned ? (
                    <StatusTag tone="success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Earned</span>
                    </StatusTag>
                  ) : (
                    <StatusTag tone="neutral">+{ach.xp_reward} XP</StatusTag>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  {ach.description}
                </p>
                {earnedAt && (
                  <p className="font-telemetry mt-2 text-[11px] text-[var(--status-success)]">
                    Unlocked {earnedAt.slice(0, 10)}
                  </p>
                )}
              </Panel>
            );
          })}
        </div>
      </section>

      {/* Server XP Ledger */}
      <section aria-labelledby="xp-ledger-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
          <h2 id="xp-ledger-heading" className="text-base font-bold">
            Verified XP Transaction Ledger
          </h2>
        </div>
        {(gamification?.transactions ?? []).length === 0 ? (
          <StatePanel
            kind="empty"
            title="No XP transactions yet"
            message="Complete a run, home strength session, or daily readiness check-in to earn your first XP."
          />
        ) : (
          <Panel className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 text-right">XP</th>
                </tr>
              </thead>
              <tbody>
                {(gamification?.transactions ?? []).slice(0, 12).map((tx) => (
                  <tr key={tx.id} className="border-b border-[var(--border-subtle)]">
                    <td className="font-telemetry py-2 pr-4">
                      {tx.created_at.slice(0, 10)}
                    </td>
                    <td className="py-2 pr-4 capitalize text-[var(--text-primary)]">
                      {tx.source_type}
                    </td>
                    <td className="font-telemetry py-2 text-right font-bold text-[var(--status-success)]">
                      +{tx.xp_amount} XP
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
      </section>
    </div>
  );
}
