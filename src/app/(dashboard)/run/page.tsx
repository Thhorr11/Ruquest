"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  MapPin,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace-data";
import { RouteMap } from "@/components/running/route-map";
import {
  Button,
  FieldLabel,
  Panel,
  SelectInput,
  StatePanel,
  StatusTag,
  TextArea,
  TextInput,
} from "@/components/ui/primitives";
import {
  calculateAverageSpeedKmh,
  calculatePaceSecondsPerKm,
  calculateSessionLoad,
  calculateSplitsFromGps,
  formatDistanceKm,
  formatDuration,
  formatPace,
} from "@/lib/calculations/running";
import {
  DEFAULT_GPS_CONFIG,
  haversineDistanceMeters,
  processGpsTrack,
  type RawGpsSample,
} from "@/lib/gps/haversine";
import {
  clearActiveGpsDraft,
  enqueueSyncItem,
  getActiveGpsDraft,
  saveActiveGpsDraft,
  type ActiveGpsSessionDraft,
} from "@/lib/storage/indexeddb";
import { toLocalDateIso } from "@/lib/calculations/training";
import type { ActivityType, GpsConfig, RunningActivity } from "@/types/domain";

const RUN_TYPE_LABELS: Record<ActivityType, string> = {
  easy_run: "Easy Run",
  long_run: "Long Run",
  tempo_run: "Tempo Run",
  interval: "Interval Session",
  recovery_run: "Recovery Run",
  race: "Race",
  other: "Other Run",
};

export default function RunPage() {
  const { loading, activities, refresh } = useWorkspace();
  const [activeTab, setActiveTab] = useState<"gps" | "manual">("gps");

  // GPS tracking state
  const [gpsConfig, setGpsConfig] = useState<GpsConfig>(DEFAULT_GPS_CONFIG);
  const [showGpsSettings, setShowGpsSettings] = useState(false);
  const [gpsActivityType, setGpsActivityType] = useState<ActivityType>("easy_run");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [trackingState, setTrackingState] = useState<"idle" | "running" | "paused">("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [rawSamples, setRawSamples] = useState<RawGpsSample[]>([]);
  const [gpsStatus, setGpsStatus] = useState<string>("Ready (location requested only when you start)");
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsInterrupted, setGpsInterrupted] = useState(false);
  const [lastFixAt, setLastFixAt] = useState<number | null>(null);
  const [gpsStaleWarning, setGpsStaleWarning] = useState(false);
  const [recoveredDraft, setRecoveredDraft] = useState<ActiveGpsSessionDraft | null>(null);
  const [gpsRpe, setGpsRpe] = useState("5");
  const [gpsNotes, setGpsNotes] = useState("");
  const [savingRun, setSavingRun] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);

  // Manual entry state
  const [manualDate, setManualDate] = useState(() => toLocalDateIso(new Date()));
  const [manualDistanceKm, setManualDistanceKm] = useState("");
  const [manualMinutes, setManualMinutes] = useState("");
  const [manualSeconds, setManualSeconds] = useState("0");
  const [manualType, setManualType] = useState<ActivityType>("easy_run");
  const [manualRpe, setManualRpe] = useState("5");
  const [manualNotes, setManualNotes] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Expanded history activity for splits & route inspection
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);

  // Check IndexedDB for interrupted GPS session on load
  useEffect(() => {
    void getActiveGpsDraft().then((draft) => {
      if (draft && draft.elapsed_seconds > 0) {
        setRecoveredDraft(draft);
      }
    });
  }, []);

  // Stopwatch timer & GPS stale-signal monitor
  useEffect(() => {
    if (trackingState !== "running") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (lastFixAt && Date.now() - lastFixAt > 25_000) {
        setGpsStaleWarning(true);
        setGpsInterrupted(true);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [trackingState, lastFixAt]);

  // Flag interruption if page becomes hidden during active GPS tracking
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && trackingState === "running") {
        setGpsInterrupted(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [trackingState]);

  const processedTrack = useMemo(
    () => processGpsTrack(sessionId ?? "draft", rawSamples, gpsConfig),
    [sessionId, rawSamples, gpsConfig]
  );

  // Persist live draft locally to IndexedDB whenever points or timer advance
  useEffect(() => {
    if (trackingState === "idle" || !sessionId || !startedAt) return;
    void saveActiveGpsDraft({
      id: sessionId,
      activity_type: gpsActivityType,
      started_at: startedAt,
      elapsed_seconds: elapsedSeconds,
      paused: trackingState === "paused",
      gps_interrupted: gpsInterrupted,
      last_gps_at: lastFixAt ? new Date(lastFixAt).toISOString() : null,
      points: processedTrack.points,
      updated_at: new Date().toISOString(),
    });
  }, [
    trackingState,
    sessionId,
    startedAt,
    gpsActivityType,
    elapsedSeconds,
    gpsInterrupted,
    lastFixAt,
    processedTrack.points,
  ]);

  const currentPace = useMemo(() => {
    const valid = processedTrack.validPoints;
    if (valid.length < 2) return null;
    const tail = valid.slice(-4);
    let dist = 0;
    for (let i = 1; i < tail.length; i += 1) {
      dist += haversineDistanceMeters(
        tail[i - 1]!.latitude,
        tail[i - 1]!.longitude,
        tail[i]!.latitude,
        tail[i]!.longitude
      );
    }
    const dt =
      (Date.parse(tail[tail.length - 1]!.recorded_at) -
        Date.parse(tail[0]!.recorded_at)) /
      1000;
    return calculatePaceSecondsPerKm(dt, dist);
  }, [processedTrack.validPoints]);

  const averagePace = calculatePaceSecondsPerKm(
    elapsedSeconds,
    processedTrack.totalDistanceMeters
  );

  const liveSplits = useMemo(
    () => calculateSplitsFromGps(sessionId ?? "draft", processedTrack.points),
    [sessionId, processedTrack.points]
  );

  function stopGeolocationWatch() {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }

  useEffect(() => {
    return () => stopGeolocationWatch();
  }, []);

  function beginWatchPosition() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError(
        "Browser Geolocation is not available on this device. Switch to Manual Entry to log your run."
      );
      setGpsStatus("GPS unavailable");
      return;
    }

    stopGeolocationWatch();
    setGpsStatus("Requesting GPS lock...");

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const nowMs = Date.now();
        setLastFixAt(nowMs);
        setGpsStaleWarning(false);
        setGpsError(null);
        const accuracy = Math.round(position.coords.accuracy);
        setGpsStatus(`GPS locked (±${accuracy}m accuracy)`);

        setRawSamples((prev) => [
          ...prev,
          {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            altitude: position.coords.altitude,
            accuracy_meters: position.coords.accuracy,
            recorded_at: new Date(position.timestamp || nowMs).toISOString(),
          },
        ]);
      },
      (err) => {
        setGpsInterrupted(true);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            "Location permission was denied. Allow location access in browser settings or log your run manually."
          );
          setGpsStatus("Permission denied");
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError("GPS signal temporarily lost. Recorded points remain saved locally.");
          setGpsStatus("Signal lost");
        } else {
          setGpsError("GPS fix timed out. Waiting for next signal or finish manually.");
          setGpsStatus("Signal timeout");
        }
      },
      {
        enableHighAccuracy: gpsConfig.enableHighAccuracy,
        timeout: gpsConfig.positionTimeoutMs,
        maximumAge: 3000,
      }
    );
  }

  function startGpsRun() {
    setSaveNotice(null);
    setGpsError(null);
    const id = crypto.randomUUID();
    setSessionId(id);
    setStartedAt(new Date().toISOString());
    setElapsedSeconds(0);
    setRawSamples([]);
    setGpsInterrupted(false);
    setGpsStaleWarning(false);
    setRecoveredDraft(null);
    setTrackingState("running");
    beginWatchPosition();
  }

  function pauseGpsRun() {
    stopGeolocationWatch();
    setTrackingState("paused");
    setGpsStatus("Run paused (points preserved locally)");
  }

  function resumeGpsRun() {
    setTrackingState("running");
    beginWatchPosition();
  }

  function restoreInterruptedDraft() {
    if (!recoveredDraft) return;
    setSessionId(recoveredDraft.id);
    setGpsActivityType(recoveredDraft.activity_type);
    setStartedAt(recoveredDraft.started_at);
    setElapsedSeconds(recoveredDraft.elapsed_seconds);
    setRawSamples(
      recoveredDraft.points.map((p) => ({
        id: p.id,
        latitude: p.latitude,
        longitude: p.longitude,
        altitude: p.altitude,
        accuracy_meters: p.accuracy_meters,
        recorded_at: p.recorded_at,
      }))
    );
    setGpsInterrupted(true);
    setTrackingState("paused");
    setGpsStatus("Recovered interrupted session (paused)");
    setRecoveredDraft(null);
  }

  async function discardRecoveredDraft() {
    if (recoveredDraft) {
      await clearActiveGpsDraft(recoveredDraft.id);
      setRecoveredDraft(null);
    }
  }

  async function finishAndSaveGpsRun() {
    if (!sessionId || !startedAt) return;
    stopGeolocationWatch();
    setSavingRun(true);
    setSaveNotice(null);

    const payload = {
      id: sessionId,
      activity_type: gpsActivityType,
      recording_method: "gps" as const,
      started_at: startedAt,
      ended_at: new Date().toISOString(),
      duration_seconds: Math.max(1, elapsedSeconds),
      distance_meters: processedTrack.totalDistanceMeters,
      average_pace_seconds_per_km: averagePace,
      session_rpe: gpsRpe ? Number(gpsRpe) : null,
      notes: gpsNotes.trim() || null,
      status: "completed" as const,
      gps_interrupted: gpsInterrupted,
      gps_points: processedTrack.points,
    };

    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error("Server rejected activity save");
      }
      const json = await res.json();
      await clearActiveGpsDraft(sessionId);
      setTrackingState("idle");
      setSessionId(null);
      setRawSamples([]);
      setElapsedSeconds(0);
      setGpsNotes("");
      setSaveNotice(
        json.xp_awarded > 0
          ? `Run saved (${formatDistanceKm(payload.distance_meters)} km, +${json.xp_awarded} XP).`
          : `Run saved (${formatDistanceKm(payload.distance_meters)} km).`
      );
      await refresh();
    } catch {
      await enqueueSyncItem({
        id: `activity:${sessionId}`,
        endpoint: "/api/activities",
        method: "POST",
        payload,
        created_at: new Date().toISOString(),
        retry_count: 0,
        last_error: "Saved offline; pending sync",
      });
      await clearActiveGpsDraft(sessionId);
      setTrackingState("idle");
      setSessionId(null);
      setSaveNotice(
        "Network unavailable. Your run was saved locally in IndexedDB and queued for sync."
      );
      await refresh();
    } finally {
      setSavingRun(false);
    }
  }

  // Manual entry computed preview
  const manualTotalSeconds =
    (Number(manualMinutes) || 0) * 60 + (Number(manualSeconds) || 0);
  const manualDistanceMeters = Math.round((Number(manualDistanceKm) || 0) * 1000);
  const manualPreviewPace = calculatePaceSecondsPerKm(
    manualTotalSeconds,
    manualDistanceMeters
  );

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    setManualError(null);
    setSaveNotice(null);

    if (manualDistanceMeters < 100) {
      setManualError("Enter a distance of at least 0.1 km.");
      return;
    }
    if (manualTotalSeconds < 60) {
      setManualError("Enter a duration of at least 1 minute.");
      return;
    }

    setManualSubmitting(true);
    const activityId = crypto.randomUUID();
    const startIso = new Date(`${manualDate}T07:00:00`).toISOString();
    const endIso = new Date(
      Date.parse(startIso) + manualTotalSeconds * 1000
    ).toISOString();

    const payload = {
      id: activityId,
      activity_type: manualType,
      recording_method: "manual" as const,
      started_at: startIso,
      ended_at: endIso,
      duration_seconds: manualTotalSeconds,
      distance_meters: manualDistanceMeters,
      average_pace_seconds_per_km: manualPreviewPace,
      session_rpe: manualRpe ? Number(manualRpe) : null,
      notes: manualNotes.trim() || null,
      status: "completed" as const,
      gps_interrupted: false,
    };

    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setManualError(json.error ?? "Unable to save manual run.");
        return;
      }

      setManualDistanceKm("");
      setManualMinutes("");
      setManualSeconds("0");
      setManualNotes("");
      setSaveNotice(
        json.xp_awarded > 0
          ? `Manual run logged (${formatDistanceKm(manualDistanceMeters)} km, +${json.xp_awarded} XP).`
          : `Manual run logged (${formatDistanceKm(manualDistanceMeters)} km).`
      );
      await refresh();
    } catch {
      await enqueueSyncItem({
        id: `activity:${activityId}`,
        endpoint: "/api/activities",
        method: "POST",
        payload,
        created_at: new Date().toISOString(),
        retry_count: 0,
        last_error: "Saved offline; pending sync",
      });
      setSaveNotice("Offline mode: manual run saved locally and queued for synchronization.");
      await refresh();
    } finally {
      setManualSubmitting(false);
    }
  }

  async function handleDeleteActivity(id: string) {
    await fetch(`/api/activities/${id}`, { method: "DELETE" });
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Running Tracker</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track live with Browser GPS or log a completed run manually.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Recording method"
          className="inline-flex rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "gps"}
            onClick={() => setActiveTab("gps")}
            className={`surface-enter min-h-11 rounded-[10px] px-4 text-sm font-bold ${
              activeTab === "gps"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            GPS Tracker
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "manual"}
            onClick={() => setActiveTab("manual")}
            className={`surface-enter min-h-11 rounded-[10px] px-4 text-sm font-bold ${
              activeTab === "manual"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Manual Entry
          </button>
        </div>
      </div>

      {saveNotice && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success)]/40 bg-[var(--status-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-success)]"
        >
          {saveNotice}
        </div>
      )}

      {recoveredDraft && trackingState === "idle" && (
        <Panel className="border-[var(--status-warning)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--status-warning)]">
                Interrupted GPS session found
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Started {recoveredDraft.started_at.slice(0, 16).replace("T", " ")} with{" "}
                {formatDuration(recoveredDraft.elapsed_seconds)} elapsed and{" "}
                {recoveredDraft.points.length} saved GPS points.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={restoreInterruptedDraft}>
                Recover Session
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void discardRecoveredDraft()}>
                Discard Draft
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {activeTab === "gps" ? (
        <Panel className="space-y-5">
          {/* Transparent Browser GPS Notice (FR-004) */}
          <div className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Browser GPS limitation notice
              </p>
              <p className="mt-0.5">
                Web browsers may pause geolocation if you lock your screen or background the tab.
                Points are saved to IndexedDB during your run, and you can switch to Manual Entry
                anytime if GPS drops.
              </p>
            </div>
          </div>

          {/* Telemetry Readout */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Duration</p>
              <p className="font-telemetry mt-1 text-[28px] leading-tight font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
                {formatDuration(elapsedSeconds)}
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Est. Distance</p>
              <p className="font-telemetry mt-1 text-[28px] leading-tight font-bold tracking-tight text-[var(--accent)] sm:text-[32px]">
                {formatDistanceKm(processedTrack.totalDistanceMeters)}
                <span className="ml-1 text-xs font-semibold text-[var(--text-secondary)]">km</span>
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Avg Pace</p>
              <p className="font-telemetry mt-1 text-[28px] leading-tight font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
                {formatPace(averagePace)}
                <span className="ml-1 text-xs font-medium text-[var(--text-secondary)]">/km</span>
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Current Pace</p>
              <p className="font-telemetry mt-1 text-[28px] leading-tight font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
                {formatPace(currentPace)}
                <span className="ml-1 text-xs font-medium text-[var(--text-secondary)]">/km</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{gpsStatus}</span>
              {gpsInterrupted && (
                <StatusTag tone="warning">Tracking interrupted</StatusTag>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGpsSettings((prev) => !prev)}
              aria-expanded={showGpsSettings}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-control)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GPS Filter Settings</span>
            </button>
          </div>

          {gpsStaleWarning && (
            <p
              role="alert"
              className="rounded-lg border border-[var(--status-warning)]/40 bg-[var(--status-warning-soft)] px-3 py-2 text-xs font-semibold text-[var(--status-warning)]"
            >
              GPS updates have stopped for over 25 seconds. Distance may be incomplete until signal
              returns.
            </p>
          )}

          {gpsError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
            >
              <span>{gpsError}</span>
              <button
                type="button"
                onClick={() => setActiveTab("manual")}
                className="underline font-semibold"
              >
                Switch to Manual Entry
              </button>
            </div>
          )}

          {showGpsSettings && (
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex min-h-11 items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={gpsConfig.enableHighAccuracy}
                  onChange={(e) =>
                    setGpsConfig((c) => ({ ...c, enableHighAccuracy: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>High accuracy GPS</span>
              </label>
              <div>
                <FieldLabel htmlFor="gps-acc">Max accuracy (m)</FieldLabel>
                <TextInput
                  id="gps-acc"
                  type="number"
                  min={5}
                  max={100}
                  value={gpsConfig.maxAccuracyMeters}
                  onChange={(e) =>
                    setGpsConfig((c) => ({
                      ...c,
                      maxAccuracyMeters: Math.max(5, Number(e.target.value) || 35),
                    }))
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="gps-move">Min movement (m)</FieldLabel>
                <TextInput
                  id="gps-move"
                  type="number"
                  min={1}
                  max={25}
                  value={gpsConfig.minMovementMeters}
                  onChange={(e) =>
                    setGpsConfig((c) => ({
                      ...c,
                      minMovementMeters: Math.max(1, Number(e.target.value) || 3),
                    }))
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="gps-smooth">Smoothing (m)</FieldLabel>
                <TextInput
                  id="gps-smooth"
                  type="number"
                  min={1}
                  max={25}
                  value={gpsConfig.distanceSmoothingThresholdMeters}
                  onChange={(e) =>
                    setGpsConfig((c) => ({
                      ...c,
                      distanceSmoothingThresholdMeters: Math.max(1, Number(e.target.value) || 4),
                    }))
                  }
                />
              </div>
            </div>
          )}

          {/* Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="gps-run-type">Run type</FieldLabel>
              <SelectInput
                id="gps-run-type"
                value={gpsActivityType}
                onChange={(e) => setGpsActivityType(e.target.value as ActivityType)}
              >
                {Object.entries(RUN_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div>
              <FieldLabel htmlFor="gps-rpe" hint="1 = very easy, 10 = max effort">
                Perceived effort (RPE)
              </FieldLabel>
              <SelectInput
                id="gps-rpe"
                value={gpsRpe}
                onChange={(e) => setGpsRpe(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                  <option key={v} value={v}>
                    RPE {v}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>

          {trackingState !== "idle" && (
            <div>
              <FieldLabel htmlFor="gps-notes" hint="Optional">
                Session notes
              </FieldLabel>
              <TextInput
                id="gps-notes"
                value={gpsNotes}
                onChange={(e) => setGpsNotes(e.target.value)}
                placeholder="Surface, weather, or how your legs felt"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {trackingState === "idle" && (
              <Button size="lg" onClick={startGpsRun}>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Start GPS Run</span>
              </Button>
            )}
            {trackingState === "running" && (
              <>
                <Button variant="secondary" size="lg" onClick={pauseGpsRun}>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pause</span>
                </Button>
                <Button
                  size="lg"
                  disabled={savingRun}
                  onClick={() => void finishAndSaveGpsRun()}
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  <span>{savingRun ? "Saving..." : "Finish & Save Run"}</span>
                </Button>
              </>
            )}
            {trackingState === "paused" && (
              <>
                <Button size="lg" onClick={resumeGpsRun}>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Resume</span>
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={savingRun}
                  onClick={() => void finishAndSaveGpsRun()}
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  <span>{savingRun ? "Saving..." : "Finish & Save Run"}</span>
                </Button>
              </>
            )}
          </div>

          <RouteMap points={processedTrack.points} />

          {liveSplits.length > 0 && (
            <div>
              <h2 className="text-sm font-bold">Live Kilometer Splits</h2>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <th className="py-2 pr-3">KM</th>
                      <th className="py-2 pr-3">Distance</th>
                      <th className="py-2 pr-3">Split Time</th>
                      <th className="py-2">Pace</th>
                    </tr>
                  </thead>
                  <tbody className="font-telemetry">
                    {liveSplits.map((split) => (
                      <tr key={split.id} className="border-b border-[var(--border-subtle)]">
                        <td className="py-2 pr-3 font-semibold">{split.split_number}</td>
                        <td className="py-2 pr-3">{formatDistanceKm(split.distance_meters)} km</td>
                        <td className="py-2 pr-3">{formatDuration(split.duration_seconds)}</td>
                        <td className="py-2">{formatPace(split.pace_seconds_per_km)} /km</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Panel>
      ) : (
        <Panel>
          <h2 className="text-base font-bold">Log a Run Manually</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Manual entries count consistently toward weekly mileage, pace trends, personal records,
            and quests.
          </p>

          <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="man-date">Activity date</FieldLabel>
                <TextInput
                  id="man-date"
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="man-type">Running type</FieldLabel>
                <SelectInput
                  id="man-type"
                  value={manualType}
                  onChange={(e) => setManualType(e.target.value as ActivityType)}
                >
                  {Object.entries(RUN_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="man-dist">Distance (km)</FieldLabel>
                <TextInput
                  id="man-dist"
                  type="number"
                  step="0.01"
                  min="0.1"
                  max="200"
                  required
                  placeholder="5.00"
                  value={manualDistanceKm}
                  onChange={(e) => setManualDistanceKm(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="man-min">Duration (minutes)</FieldLabel>
                <TextInput
                  id="man-min"
                  type="number"
                  min="1"
                  max="1440"
                  required
                  placeholder="30"
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="man-sec">Extra seconds</FieldLabel>
                <TextInput
                  id="man-sec"
                  type="number"
                  min="0"
                  max="59"
                  value={manualSeconds}
                  onChange={(e) => setManualSeconds(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm">
              <span className="text-[var(--text-secondary)]">Calculated average pace</span>
              <span className="font-telemetry font-bold text-[var(--text-primary)]">
                {formatPace(manualPreviewPace)} /km{" "}
                {manualPreviewPace
                  ? `(${calculateAverageSpeedKmh(manualTotalSeconds, manualDistanceMeters)} km/h)`
                  : ""}
              </span>
            </div>

            <div>
              <FieldLabel htmlFor="man-rpe" hint="Session load = duration x RPE">
                Perceived effort (RPE 1-10)
              </FieldLabel>
              <SelectInput
                id="man-rpe"
                value={manualRpe}
                onChange={(e) => setManualRpe(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                  <option key={v} value={v}>
                    RPE {v}
                  </option>
                ))}
              </SelectInput>
            </div>

            <div>
              <FieldLabel htmlFor="man-notes" hint="Optional">
                Notes
              </FieldLabel>
              <TextArea
                id="man-notes"
                placeholder="How did your breathing, cadence, and legs feel?"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
              />
            </div>

            {manualError && (
              <p role="alert" className="text-sm font-semibold text-[var(--status-danger)]">
                {manualError}
              </p>
            )}

            <Button type="submit" disabled={manualSubmitting}>
              <Activity className="h-4 w-4" aria-hidden="true" />
              <span>{manualSubmitting ? "Saving run..." : "Save Manual Run"}</span>
            </Button>
          </form>
        </Panel>
      )}

      {/* Activity History */}
      <section aria-labelledby="run-history-heading" className="space-y-3">
        <h2 id="run-history-heading" className="text-lg font-bold">
          Recorded Runs ({activities.length})
        </h2>

        {loading ? (
          <StatePanel
            kind="loading"
            title="Loading run history"
            message="Retrieving your saved GPS and manual running activities."
          />
        ) : activities.length === 0 ? (
          <StatePanel
            kind="empty"
            title="No runs logged yet"
            message="Start a live GPS run above or switch to Manual Entry to record your first run."
          />
        ) : (
          <ul className="space-y-3">
            {activities.map((run: RunningActivity) => {
              const expanded = expandedActivityId === run.id;
              const load = calculateSessionLoad(run.duration_seconds / 60, run.session_rpe);
              return (
                <li key={run.id}>
                  <Panel className="space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-[var(--text-primary)]">
                            {RUN_TYPE_LABELS[run.activity_type] ?? run.activity_type}
                          </span>
                          <StatusTag tone="neutral">
                            {run.recording_method === "gps" ? "GPS" : "Manual"}
                          </StatusTag>
                          {run.gps_interrupted && (
                            <StatusTag tone="warning">Partial GPS</StatusTag>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {run.started_at.slice(0, 10)}
                          {run.session_rpe ? ` · RPE ${run.session_rpe} (Load ${load} AU)` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <div className="font-telemetry text-right">
                          <p className="text-base font-bold">
                            {formatDistanceKm(run.distance_meters)} km
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {formatDuration(run.duration_seconds)} ·{" "}
                            {formatPace(run.average_pace_seconds_per_km)} /km
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-expanded={expanded}
                            onClick={() =>
                              setExpandedActivityId(expanded ? null : run.id)
                            }
                          >
                            {expanded ? "Hide Details" : "Splits & Notes"}
                          </Button>
                          <button
                            type="button"
                            aria-label={`Delete run from ${run.started_at.slice(0, 10)}`}
                            onClick={() => void handleDeleteActivity(run.id)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {expanded && (
                      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                        {run.notes && (
                          <p className="text-sm text-[var(--text-secondary)]">{run.notes}</p>
                        )}
                        {run.gps_points && run.gps_points.length > 0 && (
                          <RouteMap points={run.gps_points} className="h-56 w-full" />
                        )}
                        {run.splits && run.splits.length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                  <th className="py-1.5 pr-3">Split</th>
                                  <th className="py-1.5 pr-3">Distance</th>
                                  <th className="py-1.5 pr-3">Duration</th>
                                  <th className="py-1.5 pr-3">Split Pace</th>
                                  <th className="py-1.5">vs Avg</th>
                                </tr>
                              </thead>
                              <tbody className="font-telemetry">
                                {run.splits.map((s) => {
                                  const diff = run.average_pace_seconds_per_km
                                    ? Math.round(
                                        s.pace_seconds_per_km -
                                          run.average_pace_seconds_per_km
                                      )
                                    : 0;
                                  return (
                                    <tr
                                      key={s.id}
                                      className="border-b border-[var(--border-subtle)]"
                                    >
                                      <td className="py-1.5 pr-3 font-semibold">
                                        KM {s.split_number}
                                      </td>
                                      <td className="py-1.5 pr-3">
                                        {formatDistanceKm(s.distance_meters)} km
                                      </td>
                                      <td className="py-1.5 pr-3">
                                        {formatDuration(s.duration_seconds)}
                                      </td>
                                      <td className="py-1.5 pr-3">
                                        {formatPace(s.pace_seconds_per_km)} /km
                                      </td>
                                      <td className="py-1.5">
                                        {diff === 0
                                          ? "0s"
                                          : diff > 0
                                            ? `+${diff}s`
                                            : `${diff}s`}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-xs text-[var(--text-secondary)]">
                            No kilometer splits recorded for this session (manual run or short
                            distance).
                          </p>
                        )}
                      </div>
                    )}
                  </Panel>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
