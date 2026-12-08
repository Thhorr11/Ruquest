"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Link2, RefreshCw, Unlink } from "lucide-react";
import { Button, Panel, StatusTag } from "@/components/ui/primitives";
import { formatDistanceKm } from "@/lib/calculations/running";
import type { StravaConnectionStatus, StravaSyncResult } from "@/types/domain";

const OAUTH_QUERY_MESSAGES: Record<string, { tone: "success" | "warning" | "danger"; text: string }> = {
  connected: {
    tone: "success",
    text: "Strava account connected. Tap Sync Runs Now to import your recent runs.",
  },
  denied: {
    tone: "warning",
    text: "Strava authorization was canceled. No account data was linked.",
  },
  missing_scope: {
    tone: "warning",
    text: "Strava needs permission to read your activities so runs can sync into RUNQUEST.",
  },
  not_configured: {
    tone: "warning",
    text: "Add STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET in your server environment variables first.",
  },
  invalid_state: {
    tone: "danger",
    text: "Strava authorization session expired. Please tap Connect with Strava again.",
  },
  error: {
    tone: "danger",
    text: "Could not finish connecting Strava. Verify your Callback Domain and API keys, then retry.",
  },
};

export function StravaConnectCard({
  onSynced,
}: {
  onSynced: () => Promise<void>;
}) {
  const [status, setStatus] = useState<StravaConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "success" | "warning" | "danger";
    text: string;
  } | null>(null);
  const [lastResult, setLastResult] = useState<StravaSyncResult | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/strava/status", { cache: "no-store" });
      if (res.ok) {
        setStatus((await res.json()) as StravaConnectionStatus);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("strava");
      if (code && OAUTH_QUERY_MESSAGES[code]) {
        setBanner(OAUTH_QUERY_MESSAGES[code]!);
      }
    }
  }, [loadStatus]);

  async function handleSync() {
    setSyncing(true);
    setBanner(null);
    setLastResult(null);
    try {
      const res = await fetch("/api/integrations/strava/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          tone: "danger",
          text: data.error ?? "Failed to sync activities from Strava.",
        });
        return;
      }
      const result = data as StravaSyncResult;
      setLastResult(result);
      setBanner({
        tone: "success",
        text:
          result.imported > 0
            ? `Imported ${result.imported} new ${result.imported === 1 ? "run" : "runs"}${
                result.xp_awarded > 0 ? ` (+${result.xp_awarded} XP)` : ""
              }.`
            : `Already up to date (${result.skipped_existing} existing runs verified).`,
      });
      await loadStatus();
      await onSynced();
    } catch {
      setBanner({
        tone: "danger",
        text: "Network error while contacting Strava.",
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setBanner(null);
    setLastResult(null);
    try {
      const res = await fetch("/api/integrations/strava/disconnect", { method: "POST" });
      if (res.ok) {
        setBanner({
          tone: "warning",
          text: "Strava disconnected. Previously imported runs remain safely in your history.",
        });
        await loadStatus();
      }
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <Panel id="strava" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Strava Sync
            </h2>
            {loading ? (
              <StatusTag tone="neutral">Checking</StatusTag>
            ) : status?.connected ? (
              <StatusTag tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Connected</span>
              </StatusTag>
            ) : status?.configured ? (
              <StatusTag tone="neutral">Not connected</StatusTag>
            ) : (
              <StatusTag tone="warning">Setup required</StatusTag>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            Record runs in the native Strava app with your phone locked in your pocket, then sync
            distance, pace, GPS map, and splits straight into RUNQUEST XP and quests.
          </p>
        </div>
      </div>

      {banner && (
        <div
          role={banner.tone === "danger" ? "alert" : "status"}
          className={`rounded-[12px] border px-3.5 py-2.5 text-xs font-semibold ${
            banner.tone === "success"
              ? "border-[var(--status-success)]/40 bg-[var(--status-success-soft)] text-[var(--status-success)]"
              : banner.tone === "warning"
                ? "border-[var(--status-warning)]/40 bg-[var(--status-warning-soft)] text-[var(--status-warning)]"
                : "border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] text-[var(--status-danger)]"
          }`}
        >
          {banner.text}
        </div>
      )}

      {status?.connected ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs">
            <span className="text-[var(--text-secondary)]">
              Athlete:{" "}
              <strong className="text-[var(--text-primary)]">
                {status.athlete_name || `ID #${status.athlete_id}`}
              </strong>
            </span>
            <span className="font-telemetry text-[var(--text-muted)]">
              {status.last_synced_at
                ? `Last sync: ${status.last_synced_at.slice(0, 16).replace("T", " ")}`
                : "Not synced yet"}
            </span>
          </div>

          {lastResult && lastResult.runs.length > 0 && (
            <ul className="space-y-1.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              {lastResult.runs.slice(0, 5).map((run) => (
                <li key={run.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {run.name} ({run.started_at.slice(0, 10)})
                  </span>
                  <span className="font-telemetry shrink-0 text-[var(--accent)]">
                    {formatDistanceKm(run.distance_meters)} km
                    {run.xp_awarded > 0 ? ` · +${run.xp_awarded} XP` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <Button onClick={() => void handleSync()} disabled={syncing}>
              <RefreshCw
                className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{syncing ? "Syncing runs..." : "Sync Runs Now"}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => void handleDisconnect()}
              disabled={disconnecting}
            >
              <Unlink className="h-4 w-4" aria-hidden="true" />
              <span>{disconnecting ? "Disconnecting..." : "Disconnect"}</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {!loading && status && !status.configured && (
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                How to enable Strava OAuth on your deployment:
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>
                  Create a free API app at{" "}
                  <a
                    href="https://www.strava.com/settings/api"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                  >
                    <span>strava.com/settings/api</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>{" "}
                  and set the Authorization Callback Domain to your app hostname.
                </li>
                <li>
                  Add <code className="font-telemetry text-[var(--text-primary)]">STRAVA_CLIENT_ID</code>{" "}
                  and{" "}
                  <code className="font-telemetry text-[var(--text-primary)]">STRAVA_CLIENT_SECRET</code>{" "}
                  in Vercel Environment Variables, then redeploy.
                </li>
              </ol>
            </div>
          )}

          <a
            href="/api/integrations/strava/connect"
            aria-disabled={Boolean(status && !status.configured)}
            className={`surface-enter inline-flex min-h-11 items-center gap-2 rounded-[12px] px-4 text-sm font-bold ${
              status && !status.configured
                ? "border border-[var(--border-control)] bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                : "bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            }`}
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>Connect with Strava</span>
          </a>
        </div>
      )}
    </Panel>
  );
}
