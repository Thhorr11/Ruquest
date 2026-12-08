"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Check, Edit3, Plus, SkipForward } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace-data";
import {
  Button,
  FieldLabel,
  ModalDialog,
  Panel,
  SelectInput,
  StatePanel,
  StatusTag,
  TextInput,
} from "@/components/ui/primitives";
import {
  calculateWeeklyAdherence,
  getWeekStartIso,
  toLocalDateIso,
} from "@/lib/calculations/training";
import type { PlannedWorkout, PlannedWorkoutType } from "@/types/domain";

const WORKOUT_TYPE_LABELS: Record<PlannedWorkoutType, string> = {
  easy_run: "Easy Run",
  long_run: "Long Run",
  quality_run: "Tempo / Interval Run",
  strength_a: "Strength A (Lower Body)",
  strength_b: "Strength B (Posterior Chain)",
  recovery: "Recovery / Mobility",
  rest: "Rest Day",
};

export default function PlannerPage() {
  const { loading, plannedWorkouts, recoveryLogs, refresh } = useWorkspace();
  const [editing, setEditing] = useState<PlannedWorkout | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editType, setEditType] = useState<PlannedWorkoutType>("easy_run");
  const [editTitle, setEditTitle] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [editDistance, setEditDistance] = useState("");
  const [saving, setSaving] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newDate, setNewDate] = useState(() => toLocalDateIso(new Date()));
  const [newType, setNewType] = useState<PlannedWorkoutType>("easy_run");
  const [newTitle, setNewTitle] = useState("Easy Aerobic Run");
  const [newDuration, setNewDuration] = useState("30");
  const [newDistance, setNewDistance] = useState("4");

  const currentWeekStart = getWeekStartIso(new Date());
  const todayIso = toLocalDateIso(new Date());

  const weekWorkouts = useMemo(() => {
    return plannedWorkouts
      .filter((item) => {
        const dt = new Date(`${item.scheduled_date}T00:00:00`);
        return getWeekStartIso(dt) === currentWeekStart;
      })
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  }, [plannedWorkouts, currentWeekStart]);

  const adherence = calculateWeeklyAdherence(weekWorkouts);
  const latestRecovery = recoveryLogs[0] ?? null;
  const skippedCount = weekWorkouts.filter((w) => w.status === "skipped").length;

  function openEditor(item: PlannedWorkout) {
    setEditing(item);
    setEditDate(item.scheduled_date);
    setEditType(item.workout_type);
    setEditTitle(item.title);
    setEditDuration(item.target_duration_minutes ? String(item.target_duration_minutes) : "");
    setEditDistance(item.target_distance_km ? String(item.target_distance_km) : "");
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await fetch(`/api/planner/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_date: editDate,
          workout_type: editType,
          title: editTitle.trim() || WORKOUT_TYPE_LABELS[editType],
          target_duration_minutes: editDuration ? Number(editDuration) : null,
          target_distance_km: editDistance ? Number(editDistance) : null,
          status:
            editDate !== editing.scheduled_date && editing.status === "planned"
              ? "rescheduled"
              : editing.status,
        }),
      });
      setEditing(null);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: PlannedWorkout["status"]) {
    await fetch(`/api/planner/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await refresh();
  }

  async function handleAddPlanned(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_date: newDate,
          workout_type: newType,
          title: newTitle.trim() || WORKOUT_TYPE_LABELS[newType],
          target_duration_minutes: newDuration ? Number(newDuration) : null,
          target_distance_km: newDistance ? Number(newDistance) : null,
          status: "planned",
        }),
      });
      setShowAdd(false);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Weekly Training Planner</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Week starting <span className="font-telemetry font-semibold">{currentWeekStart}</span>.
            Reschedule or swap sessions freely; rest days protect your streak.
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Planned Session</span>
        </Button>
      </div>

      {/* Weekly Adherence & Adaptation Note */}
      <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Weekly Adherence (Rest days excluded)
          </p>
          <p className="font-telemetry mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
            {adherence.adherencePct}%{" "}
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              ({adherence.completedCount}/{adherence.eligibleCount} eligible sessions)
            </span>
          </p>
        </div>

        <div className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
          {latestRecovery?.pain_reported ? (
            <p className="font-semibold text-[var(--status-danger)]">
              Adaptation note: Localized pain was reported. Consider switching upcoming intense runs
              to rest or light mobility rather than pushing through.
            </p>
          ) : skippedCount > 0 ? (
            <p>
              You skipped {skippedCount} {skippedCount === 1 ? "session" : "sessions"} this week.
              Move forward with your remaining schedule instead of stacking extra hard workouts to
              compensate.
            </p>
          ) : (
            <p>
              Keep easy runs genuinely easy and separate harder efforts with strength or recovery
              days.
            </p>
          )}
        </div>
      </Panel>

      {/* Weekly Calendar List */}
      {loading ? (
        <StatePanel
          kind="loading"
          title="Loading weekly planner"
          message="Retrieving your scheduled running, strength, and rest days."
        />
      ) : weekWorkouts.length === 0 ? (
        <StatePanel
          kind="empty"
          title="No sessions scheduled this week"
          message="Add a running, strength, or rest session to start tracking weekly adherence."
          action={<Button onClick={() => setShowAdd(true)}>Add First Session</Button>}
        />
      ) : (
        <ul className="space-y-3">
          {weekWorkouts.map((item) => {
            const dt = new Date(`${item.scheduled_date}T00:00:00`);
            const weekday = dt.toLocaleDateString("en-US", { weekday: "short" });
            const isToday = item.scheduled_date === todayIso;

            const badgeTone =
              item.status === "completed"
                ? "success"
                : item.status === "skipped"
                  ? "warning"
                  : item.workout_type === "rest"
                    ? "neutral"
                    : "accent";

            return (
              <li key={item.id}>
                <Panel
                  className={
                    isToday ? "border-[var(--accent)]" : undefined
                  }
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex min-w-14 flex-col items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-center">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          {weekday}
                        </span>
                        <span className="font-telemetry text-sm font-extrabold text-[var(--text-primary)]">
                          {item.scheduled_date.slice(8)}
                        </span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-[var(--text-primary)]">
                            {item.title}
                          </h2>
                          {isToday && <StatusTag tone="accent">Today</StatusTag>}
                          <StatusTag tone={badgeTone}>
                            {item.workout_type === "rest"
                              ? "Rest Day"
                              : item.status === "completed"
                                ? "Completed"
                                : item.status === "skipped"
                                  ? "Skipped"
                                  : item.status === "rescheduled"
                                    ? "Rescheduled"
                                    : "Planned"}
                          </StatusTag>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {WORKOUT_TYPE_LABELS[item.workout_type]}
                          {item.target_distance_km ? ` · ${item.target_distance_km} km` : ""}
                          {item.target_duration_minutes
                            ? ` · ${item.target_duration_minutes} min`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.workout_type !== "rest" && item.status !== "completed" && (
                        <Button
                          size="sm"
                          onClick={() => void updateStatus(item.id, "completed")}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Complete</span>
                        </Button>
                      )}
                      {item.workout_type !== "rest" &&
                        item.status !== "skipped" &&
                        item.status !== "completed" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void updateStatus(item.id, "skipped")}
                          >
                            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Skip</span>
                          </Button>
                        )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openEditor(item)}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reschedule / Edit</span>
                      </Button>
                    </div>
                  </div>
                </Panel>
              </li>
            );
          })}
        </ul>
      )}

      {/* Edit / Reschedule Modal */}
      <ModalDialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Reschedule or replace session"
        description="Update the date, swap workout type, or mark this day as a rest day."
      >
        <form onSubmit={saveEdit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="edit-plan-date">Scheduled date</FieldLabel>
            <TextInput
              id="edit-plan-date"
              type="date"
              required
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="edit-plan-type">Session type</FieldLabel>
            <SelectInput
              id="edit-plan-type"
              value={editType}
              onChange={(e) => {
                const nextType = e.target.value as PlannedWorkoutType;
                setEditType(nextType);
                setEditTitle(WORKOUT_TYPE_LABELS[nextType]);
              }}
            >
              {Object.entries(WORKOUT_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </div>
          <div>
            <FieldLabel htmlFor="edit-plan-title">Session title</FieldLabel>
            <TextInput
              id="edit-plan-title"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="edit-plan-dur">Duration (min)</FieldLabel>
              <TextInput
                id="edit-plan-dur"
                type="number"
                min={5}
                max={300}
                value={editDuration}
                onChange={(e) => setEditDuration(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="edit-plan-dist">Distance (km)</FieldLabel>
              <TextInput
                id="edit-plan-dist"
                type="number"
                step="0.5"
                min={0}
                max={100}
                value={editDistance}
                onChange={(e) => setEditDistance(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? "Saving..." : "Save Schedule Change"}</span>
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Add Session Modal */}
      <ModalDialog
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add planned training session"
      >
        <form onSubmit={handleAddPlanned} className="space-y-4">
          <div>
            <FieldLabel htmlFor="add-plan-date">Date</FieldLabel>
            <TextInput
              id="add-plan-date"
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="add-plan-type">Session type</FieldLabel>
            <SelectInput
              id="add-plan-type"
              value={newType}
              onChange={(e) => {
                const nextType = e.target.value as PlannedWorkoutType;
                setNewType(nextType);
                setNewTitle(WORKOUT_TYPE_LABELS[nextType]);
              }}
            >
              {Object.entries(WORKOUT_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </div>
          <div>
            <FieldLabel htmlFor="add-plan-title">Title</FieldLabel>
            <TextInput
              id="add-plan-title"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="add-plan-dur">Target duration (min)</FieldLabel>
              <TextInput
                id="add-plan-dur"
                type="number"
                min={5}
                max={300}
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="add-plan-dist">Target distance (km)</FieldLabel>
              <TextInput
                id="add-plan-dist"
                type="number"
                step="0.5"
                min={0}
                max={100}
                value={newDistance}
                onChange={(e) => setNewDistance(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Adding..." : "Add to Calendar"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
