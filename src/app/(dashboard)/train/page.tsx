"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Dumbbell, Info, Play, RefreshCw, SkipForward } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace-data";
import {
  EXERCISE_CATALOG,
  MUSCLE_GROUP_LABELS,
  WORKOUT_TEMPLATES,
} from "@/lib/catalog/static-catalog";
import {
  Button,
  FieldLabel,
  ModalDialog,
  Panel,
  SelectInput,
  StatePanel,
  StatusTag,
  TextArea,
  TextInput,
} from "@/components/ui/primitives";
import { formatDuration } from "@/lib/calculations/running";
import { getProgressiveOverloadHint } from "@/lib/calculations/training";
import { enqueueSyncItem } from "@/lib/storage/indexeddb";
import type {
  EquipmentMode,
  ExerciseItem,
  MuscleGroup,
  WorkoutTemplate,
} from "@/types/domain";

interface ActiveExerciseRow {
  exercise: ExerciseItem;
  setsCompleted: number;
  repsPerSet: number[];
  loadPerSet: number[];
  skipped: boolean;
}

export default function TrainPage() {
  const { loading, profile, workouts, recoveryLogs, refresh } = useWorkspace();
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentMode | "all">(
    profile?.preferred_equipment ?? "all"
  );
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | "all">("all");
  const [selectedExercise, setSelectedExercise] = useState<ExerciseItem | null>(null);

  // Active workout logger state
  const [activeTemplateName, setActiveTemplateName] = useState<string | null>(null);
  const [activeTemplateCode, setActiveTemplateCode] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [rows, setRows] = useState<ActiveExerciseRow[]>([]);
  const [sessionRpe, setSessionRpe] = useState("6");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [completionSummary, setCompletionSummary] = useState<{
    name: string;
    sets: number;
    durationSec: number;
    xp: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const latestRecovery = recoveryLogs[0] ?? null;

  useEffect(() => {
    if (!activeTemplateName) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTemplateName]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("template");
    if (code === "strength_a" || code === "strength_b") {
      const matched = WORKOUT_TEMPLATES.find((t) => t.code === code);
      if (matched) {
        startTemplate(matched);
      }
    }
    // Run once on initial navigation with ?template=...
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredExercises = useMemo(() => {
    return EXERCISE_CATALOG.filter((ex) => {
      if (muscleFilter !== "all" && ex.muscle_group !== muscleFilter) return false;
      if (
        equipmentFilter !== "all" &&
        equipmentFilter !== "mixed" &&
        !ex.equipment.includes(equipmentFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [equipmentFilter, muscleFilter]);

  function startTemplate(template: WorkoutTemplate) {
    setCompletionSummary(null);
    setError(null);
    const mapped: ActiveExerciseRow[] = template.exercises
      .map((item) => {
        const ex = EXERCISE_CATALOG.find((e) => e.slug === item.exercise_slug);
        if (!ex) return null;
        return {
          exercise: ex,
          setsCompleted: item.target_sets,
          repsPerSet: Array.from({ length: item.target_sets }, () => item.target_reps),
          loadPerSet: Array.from({ length: item.target_sets }, () => 0),
          skipped: false,
        };
      })
      .filter((x): x is ActiveExerciseRow => x !== null);

    setActiveTemplateName(template.name);
    setActiveTemplateCode(template.code);
    setStartedAt(new Date().toISOString());
    setElapsedSeconds(0);
    setRows(mapped);
    setNotes("");
  }

  function updateSetCount(idx: number, nextSets: number) {
    const clamped = Math.max(1, Math.min(6, nextSets));
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const baseRep = row.repsPerSet[0] ?? 10;
        const baseLoad = row.loadPerSet[0] ?? 0;
        return {
          ...row,
          setsCompleted: clamped,
          repsPerSet: Array.from({ length: clamped }, (_, s) => row.repsPerSet[s] ?? baseRep),
          loadPerSet: Array.from({ length: clamped }, (_, s) => row.loadPerSet[s] ?? baseLoad),
        };
      })
    );
  }

  function updateRep(rowIdx: number, setIdx: number, val: number) {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== rowIdx) return row;
        const next = [...row.repsPerSet];
        next[setIdx] = Math.max(0, val);
        return { ...row, repsPerSet: next };
      })
    );
  }

  function updateLoad(rowIdx: number, setIdx: number, val: number) {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== rowIdx) return row;
        const next = [...row.loadPerSet];
        next[setIdx] = Math.max(0, val);
        return { ...row, loadPerSet: next };
      })
    );
  }

  function toggleSkip(rowIdx: number) {
    setRows((prev) =>
      prev.map((row, i) => (i === rowIdx ? { ...row, skipped: !row.skipped } : row))
    );
  }

  function replaceExercise(rowIdx: number, nextSlug: string) {
    const replacement = EXERCISE_CATALOG.find((e) => e.slug === nextSlug);
    if (!replacement) return;
    setRows((prev) =>
      prev.map((row, i) =>
        i === rowIdx ? { ...row, exercise: replacement, skipped: false } : row
      )
    );
  }

  async function finishWorkout() {
    if (!activeTemplateName || !startedAt) return;
    const completedRows = rows.filter((r) => !r.skipped);
    if (completedRows.length === 0) {
      setError("Complete at least one exercise before finishing the workout.");
      return;
    }

    setSaving(true);
    setError(null);
    const workoutId = crypto.randomUUID();
    const durationSec = Math.max(60, elapsedSeconds);
    const payload = {
      id: workoutId,
      workout_type: activeTemplateName,
      template_code: activeTemplateCode,
      started_at: startedAt,
      completed_at: new Date().toISOString(),
      duration_seconds: durationSec,
      session_rpe: Number(sessionRpe) || 6,
      notes: notes.trim() || null,
      exercises: rows.map((row, order) => ({
        exercise_id: row.exercise.id,
        exercise_slug: row.exercise.slug,
        exercise_name: row.exercise.name,
        exercise_order: order,
        sets_completed: row.skipped ? 0 : row.setsCompleted,
        reps_per_set: row.skipped ? [] : row.repsPerSet,
        load_per_set: row.skipped ? [] : row.loadPerSet,
        skipped: row.skipped,
      })),
    };

    const totalSets = completedRows.reduce((sum, r) => sum + r.setsCompleted, 0);

    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save strength workout");
      const json = await res.json();

      setCompletionSummary({
        name: activeTemplateName,
        sets: totalSets,
        durationSec,
        xp: json.xp_awarded ?? 0,
      });
      setActiveTemplateName(null);
      setActiveTemplateCode(null);
      setRows([]);
      await refresh();
    } catch {
      await enqueueSyncItem({
        id: `workout:${workoutId}`,
        endpoint: "/api/workouts",
        method: "POST",
        payload,
        created_at: new Date().toISOString(),
        retry_count: 0,
        last_error: "Saved offline; pending sync",
      });
      setCompletionSummary({
        name: activeTemplateName,
        sets: totalSets,
        durationSec,
        xp: 0,
      });
      setActiveTemplateName(null);
      setRows([]);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Home Strength Training</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Runner-specific home templates and exercise library designed to complement running mileage.
        </p>
      </div>

      {completionSummary && (
        <Panel className="border-[var(--status-success)] bg-[var(--status-success-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-base font-bold text-[var(--status-success)]">
                Workout Completed: {completionSummary.name}
              </p>
              <p className="mt-0.5 text-sm text-[var(--text-primary)]">
                {completionSummary.sets} sets logged in {formatDuration(completionSummary.durationSec)}
                {completionSummary.xp > 0 ? ` · +${completionSummary.xp} XP awarded` : ""}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setCompletionSummary(null)}>
              Dismiss
            </Button>
          </div>
        </Panel>
      )}

      {/* Active Workout Logger */}
      {activeTemplateName ? (
        <Panel className="space-y-5 border-[var(--accent)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <StatusTag tone="accent">Active Session</StatusTag>
              <h2 className="mt-1.5 text-xl font-extrabold">{activeTemplateName}</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-telemetry rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base font-bold">
                {formatDuration(elapsedSeconds)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setActiveTemplateName(null);
                  setRows([]);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            {rows.map((row, idx) => {
              const hint = getProgressiveOverloadHint(
                row.exercise.slug,
                workouts,
                latestRecovery
              );
              return (
                <div
                  key={`${row.exercise.slug}-${idx}`}
                  className={`rounded-lg border p-4 ${
                    row.skipped
                      ? "border-[var(--border-subtle)] bg-[var(--bg-muted)] opacity-75"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[var(--text-primary)]">
                          {idx + 1}. {row.exercise.name}
                        </h3>
                        <StatusTag tone="neutral">
                          {MUSCLE_GROUP_LABELS[row.exercise.muscle_group]}
                        </StatusTag>
                        <span className="font-telemetry text-xs text-[var(--text-secondary)]">
                          Rest {row.exercise.rest_seconds}s
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{hint}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedExercise(row.exercise)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-muted)]"
                      >
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Form</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSkip(idx)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-muted)]"
                      >
                        <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{row.skipped ? "Restore" : "Skip"}</span>
                      </button>
                    </div>
                  </div>

                  {!row.skipped && (
                    <div className="mt-3 space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <FieldLabel htmlFor={`replace-${idx}`}>Replace exercise</FieldLabel>
                          <SelectInput
                            id={`replace-${idx}`}
                            value={row.exercise.slug}
                            onChange={(e) => replaceExercise(idx, e.target.value)}
                          >
                            {EXERCISE_CATALOG.map((option) => (
                              <option key={option.slug} value={option.slug}>
                                {option.name} ({MUSCLE_GROUP_LABELS[option.muscle_group]})
                              </option>
                            ))}
                          </SelectInput>
                        </div>
                        <div>
                          <FieldLabel htmlFor={`sets-${idx}`}>Sets completed</FieldLabel>
                          <SelectInput
                            id={`sets-${idx}`}
                            value={row.setsCompleted}
                            onChange={(e) => updateSetCount(idx, Number(e.target.value))}
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n} {n === 1 ? "set" : "sets"}
                              </option>
                            ))}
                          </SelectInput>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {row.repsPerSet.map((repVal, sIdx) => (
                          <div
                            key={sIdx}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                          >
                            <p className="mb-1.5 text-xs font-bold text-[var(--text-secondary)]">
                              Set {sIdx + 1}
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label
                                  htmlFor={`rep-${idx}-${sIdx}`}
                                  className="block text-[11px] text-[var(--text-secondary)]"
                                >
                                  Reps / sec
                                </label>
                                <TextInput
                                  id={`rep-${idx}-${sIdx}`}
                                  type="number"
                                  min={0}
                                  max={300}
                                  value={repVal}
                                  onChange={(e) =>
                                    updateRep(idx, sIdx, Number(e.target.value) || 0)
                                  }
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`load-${idx}-${sIdx}`}
                                  className="block text-[11px] text-[var(--text-secondary)]"
                                >
                                  Load (kg)
                                </label>
                                <TextInput
                                  id={`load-${idx}-${sIdx}`}
                                  type="number"
                                  min={0}
                                  max={200}
                                  step="0.5"
                                  value={row.loadPerSet[sIdx] ?? 0}
                                  onChange={(e) =>
                                    updateLoad(idx, sIdx, Number(e.target.value) || 0)
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="workout-rpe">Perceived difficulty (RPE 1-10)</FieldLabel>
              <SelectInput
                id="workout-rpe"
                value={sessionRpe}
                onChange={(e) => setSessionRpe(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                  <option key={v} value={v}>
                    RPE {v}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div>
              <FieldLabel htmlFor="workout-notes" hint="Optional">
                Session notes
              </FieldLabel>
              <TextArea
                id="workout-notes"
                className="min-h-11"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Control, balance, or any adjustment made"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm font-semibold text-[var(--status-danger)]">
              {error}
            </p>
          )}

          <Button size="lg" disabled={saving} onClick={() => void finishWorkout()}>
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving workout..." : "Finish & Save Workout (+60 XP)"}</span>
          </Button>
        </Panel>
      ) : (
        /* Starter Workout Templates (FR-009) */
        <section aria-labelledby="templates-heading" className="space-y-3">
          <h2 id="templates-heading" className="text-lg font-bold">
            Starter Strength Templates
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {WORKOUT_TEMPLATES.map((tpl) => (
              <Panel key={tpl.code} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                      {tpl.name}
                    </h3>
                    <span className="font-telemetry text-xs font-semibold text-[var(--text-secondary)]">
                      ~{tpl.estimated_minutes} min
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{tpl.focus}</p>
                  <ul className="mt-3 divide-y divide-[var(--border-subtle)] text-sm">
                    {tpl.exercises.map((item) => {
                      const ex = EXERCISE_CATALOG.find((e) => e.slug === item.exercise_slug);
                      return (
                        <li
                          key={item.exercise_slug}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <span className="font-medium text-[var(--text-primary)]">
                            {ex?.name ?? item.exercise_slug}
                          </span>
                          <span className="font-telemetry text-xs text-[var(--text-secondary)]">
                            {item.sets_label} x {item.reps_label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">{tpl.note}</p>
                </div>

                <Button onClick={() => startTemplate(tpl)}>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Start {tpl.code === "strength_a" ? "Workout A" : "Workout B"}</span>
                </Button>
              </Panel>
            ))}
          </div>
        </section>
      )}

      {/* Exercise Library (FR-008 & FR-012) */}
      <section aria-labelledby="library-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="library-heading" className="text-lg font-bold">
              Runner Exercise Library ({filteredExercises.length})
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Filter by home equipment or muscle group. Tap any exercise for cues, common mistakes,
              and progression levels.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="filter-equip" className="sr-only">
                Filter by equipment
              </label>
              <SelectInput
                id="filter-equip"
                value={equipmentFilter}
                onChange={(e) =>
                  setEquipmentFilter(e.target.value as EquipmentMode | "all")
                }
              >
                <option value="all">All equipment modes</option>
                <option value="bodyweight">Bodyweight only</option>
                <option value="resistance_band">Resistance band</option>
                <option value="dumbbell">Dumbbell</option>
                <option value="mixed">Mixed equipment</option>
              </SelectInput>
            </div>
            <div>
              <label htmlFor="filter-muscle" className="sr-only">
                Filter by muscle group
              </label>
              <SelectInput
                id="filter-muscle"
                value={muscleFilter}
                onChange={(e) =>
                  setMuscleFilter(e.target.value as MuscleGroup | "all")
                }
              >
                <option value="all">All 7 muscle groups</option>
                {Object.entries(MUSCLE_GROUP_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>
        </div>

        {filteredExercises.length === 0 ? (
          <StatePanel
            kind="empty"
            title="No exercises match these filters"
            message="Switch equipment or muscle group back to All to browse the full catalog."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEquipmentFilter("all");
                  setMuscleFilter("all");
                }}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Reset Filters</span>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredExercises.map((ex) => (
              <Panel key={ex.id} className="flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusTag tone="neutral">
                      {MUSCLE_GROUP_LABELS[ex.muscle_group]}
                    </StatusTag>
                    <StatusTag tone="neutral">{ex.difficulty}</StatusTag>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[var(--text-primary)]">
                    {ex.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ex.description}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <span className="font-telemetry text-xs text-[var(--text-secondary)]">
                    {ex.default_sets} x {ex.default_reps}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedExercise(ex)}
                  >
                    Instructions
                  </Button>
                </div>
              </Panel>
            ))}
          </div>
        )}
      </section>

      {/* Strength History */}
      <section aria-labelledby="strength-history-heading" className="space-y-3">
        <h2 id="strength-history-heading" className="text-lg font-bold">
          Strength History ({workouts.length})
        </h2>
        {loading ? (
          <StatePanel
            kind="loading"
            title="Loading strength history"
            message="Retrieving your completed home strength sessions."
          />
        ) : workouts.length === 0 ? (
          <StatePanel
            kind="empty"
            title="No strength workouts logged yet"
            message="Start Workout A or Workout B above to record sets, reps, and build lower-body durability."
          />
        ) : (
          <ul className="space-y-3">
            {workouts.map((w) => (
              <li key={w.id}>
                <Panel>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Dumbbell className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      <span className="text-sm font-bold">{w.workout_type}</span>
                    </div>
                    <span className="font-telemetry text-xs text-[var(--text-secondary)]">
                      {w.completed_at.slice(0, 10)} · {formatDuration(w.duration_seconds)}
                      {w.session_rpe ? ` · RPE ${w.session_rpe}` : ""}
                    </span>
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
                    {w.exercises
                      .filter((e) => !e.skipped)
                      .map((e) => (
                        <li
                          key={e.id}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1"
                        >
                          {e.exercise_name}:{" "}
                          <span className="font-telemetry font-semibold text-[var(--text-primary)]">
                            {e.sets_completed} sets ({e.reps_per_set.join("/")})
                          </span>
                        </li>
                      ))}
                  </ul>
                </Panel>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Exercise Detail Modal */}
      <ModalDialog
        open={selectedExercise !== null}
        onClose={() => setSelectedExercise(null)}
        title={selectedExercise?.name ?? ""}
        description={
          selectedExercise
            ? `${MUSCLE_GROUP_LABELS[selectedExercise.muscle_group]} · ${selectedExercise.difficulty} · Rest ${selectedExercise.rest_seconds}s`
            : undefined
        }
      >
        {selectedExercise && (
          <div className="space-y-4 text-sm">
            <p className="text-[var(--text-secondary)]">{selectedExercise.description}</p>

            <div>
              <h3 className="font-bold text-[var(--text-primary)]">Step-by-step instructions</h3>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[var(--text-secondary)]">
                {selectedExercise.instructions.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <div>
              <h3 className="font-bold text-[var(--text-primary)]">Common mistakes to avoid</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[var(--text-secondary)]">
                {selectedExercise.common_mistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-[var(--text-primary)]">
                Exercise progression ladder
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Advance based on clean movement control and physical readiness, never RPG level.
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-primary)]">
                {selectedExercise.progression_steps.map((lvl) => (
                  <li
                    key={lvl}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
                  >
                    {lvl}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-[var(--text-primary)]">Alternatives</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {selectedExercise.alternatives.join(", ")}
              </p>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
