"use client";

import React, { useState } from "react";
import { HeartPulse } from "lucide-react";
import {
  Button,
  FieldLabel,
  Panel,
  StatusTag,
  TextInput,
} from "@/components/ui/primitives";
import { toLocalDateIso, type RecoveryGuidance } from "@/lib/calculations/training";
import type { RecoveryLog } from "@/types/domain";

const SCALE_OPTIONS = [1, 2, 3, 4, 5];

export function RecoveryCheckinCard({
  todayLog,
  guidance,
  onSaved,
}: {
  todayLog: RecoveryLog | null;
  guidance: RecoveryGuidance;
  onSaved: () => Promise<void>;
}) {
  const [sleepQuality, setSleepQuality] = useState(todayLog?.sleep_quality ?? 4);
  const [soreness, setSoreness] = useState(todayLog?.muscle_soreness ?? 2);
  const [fatigue, setFatigue] = useState(todayLog?.fatigue ?? 2);
  const [motivation, setMotivation] = useState(todayLog?.motivation ?? 4);
  const [readiness, setReadiness] = useState(todayLog?.readiness ?? 4);
  const [painReported, setPainReported] = useState(todayLog?.pain_reported ?? false);
  const [painLocation, setPainLocation] = useState(todayLog?.pain_location ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);

    try {
      const res = await fetch("/api/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recorded_date: toLocalDateIso(new Date()),
          sleep_quality: sleepQuality,
          muscle_soreness: soreness,
          fatigue,
          motivation,
          readiness,
          pain_reported: painReported,
          pain_location: painReported ? painLocation.trim() || null : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to save check-in.");
        return;
      }
      setFeedback(
        json.xp_awarded > 0
          ? `Readiness saved (+${json.xp_awarded} XP).`
          : "Readiness check-in updated for today."
      );
      await onSaved();
    } catch {
      setError("Network error while saving readiness check-in.");
    } finally {
      setSaving(false);
    }
  }

  const tone =
    guidance.level === "rest"
      ? "danger"
      : guidance.level === "caution"
        ? "warning"
        : "success";

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HeartPulse className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
            Daily Readiness & Recovery
          </h2>
        </div>
        <StatusTag tone={tone}>
          {guidance.level === "rest"
            ? "Rest Advised"
            : guidance.level === "caution"
              ? "Go Easy"
              : "Ready"}
        </StatusTag>
      </div>

      <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
        {guidance.headline}
      </p>
      <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--text-secondary)]">
        {guidance.guidance.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <form
        onSubmit={handleSave}
        className="mt-4 space-y-3.5 border-t border-[var(--border-subtle)] pt-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ScalePicker
            label="Sleep quality"
            value={sleepQuality}
            onChange={setSleepQuality}
          />
          <ScalePicker
            label="General readiness"
            value={readiness}
            onChange={setReadiness}
          />
          <ScalePicker
            label="Muscle soreness (5 = high)"
            value={soreness}
            onChange={setSoreness}
          />
          <ScalePicker
            label="Fatigue (5 = high)"
            value={fatigue}
            onChange={setFatigue}
          />
          <ScalePicker
            label="Motivation"
            value={motivation}
            onChange={setMotivation}
          />
        </div>

        <label className="flex min-h-11 items-center gap-2.5 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={painReported}
            onChange={(e) => setPainReported(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>I am feeling localized pain (tracked separately from normal soreness)</span>
        </label>

        {painReported && (
          <div>
            <FieldLabel htmlFor="pain-location" hint="Private note">
              Pain location
            </FieldLabel>
            <TextInput
              id="pain-location"
              value={painLocation}
              onChange={(e) => setPainLocation(e.target.value)}
              placeholder="Example: left Achilles tendon or outer right knee"
            />
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-[var(--status-danger)]">
            {error}
          </p>
        )}
        {feedback && (
          <p role="status" className="text-xs font-semibold text-[var(--status-success)]">
            {feedback}
          </p>
        )}

        <Button type="submit" variant="secondary" disabled={saving} className="w-full sm:w-auto">
          {saving
            ? "Saving check-in..."
            : todayLog
              ? "Update Today's Check-In"
              : "Save Readiness Check-In"}
        </Button>
      </form>
    </Panel>
  );
}

function ScalePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
        {label}
      </legend>
      <div className="flex gap-1.5">
        {SCALE_OPTIONS.map((num) => {
          const active = value === num;
          return (
            <button
              key={num}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(num)}
              className={`font-telemetry surface-enter min-h-11 flex-1 rounded-[10px] border text-xs font-bold ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
