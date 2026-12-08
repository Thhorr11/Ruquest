"use client";

import React from "react";
import { Pause, Play, Timer, Volume2, VolumeX, X } from "lucide-react";
import { formatDuration } from "@/lib/calculations/running";

export interface RestTimerState {
  exerciseName: string;
  nextSetLabel: string;
  totalSeconds: number;
  remainingSeconds: number;
  paused: boolean;
  finished: boolean;
}

export function RestTimerBar({
  timer,
  soundEnabled,
  onToggleSound,
  onAdjustSeconds,
  onTogglePause,
  onDismiss,
}: {
  timer: RestTimerState;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAdjustSeconds: (delta: number) => void;
  onTogglePause: () => void;
  onDismiss: () => void;
}) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const progress =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(1, timer.remainingSeconds / timer.totalSeconds))
      : 0;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-3 bottom-[76px] z-30 mx-auto max-w-lg rounded-[16px] border p-3.5 shadow-2xl lg:bottom-6 ${
        timer.finished
          ? "border-[var(--accent)] bg-[var(--bg-elevated)]"
          : "border-[var(--border-control)] bg-[var(--bg-elevated)]"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
            <svg className="h-11 w-11 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
              <circle
                cx="22"
                cy="22"
                r={radius}
                fill="none"
                stroke="var(--bg-muted)"
                strokeWidth="4"
              />
              <circle
                cx="22"
                cy="22"
                r={radius}
                fill="none"
                stroke={timer.finished ? "var(--status-success)" : "var(--accent)"}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="xp-bar-fill"
              />
            </svg>
            <Timer
              className={`absolute h-4 w-4 ${
                timer.finished ? "text-[var(--status-success)]" : "text-[var(--accent)]"
              }`}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--text-secondary)]">
              {timer.finished
                ? `Rest done · ${timer.nextSetLabel}`
                : `${timer.nextSetLabel} · ${timer.exerciseName}`}
            </p>
            <p
              className={`font-telemetry text-xl leading-tight font-bold ${
                timer.finished ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
              }`}
            >
              {timer.finished ? "Ready for next set" : formatDuration(timer.remainingSeconds)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Skip or dismiss rest timer"
          className="surface-enter inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!timer.finished && (
          <>
            <button
              type="button"
              onClick={() => onAdjustSeconds(-15)}
              className="font-telemetry surface-enter min-h-11 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => onAdjustSeconds(15)}
              className="font-telemetry surface-enter min-h-11 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              className="surface-enter inline-flex min-h-11 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              {timer.paused ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? "Mute rest timer chime" : "Enable rest timer chime"}
          className="surface-enter ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
          )}
          <span>{soundEnabled ? "Chime On" : "Muted"}</span>
        </button>

        {timer.finished && (
          <button
            type="button"
            onClick={onDismiss}
            className="surface-enter inline-flex min-h-11 items-center rounded-[10px] bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            Start Next Set
          </button>
        )}
      </div>
    </div>
  );
}
