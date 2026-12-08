"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, LogOut, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace-data";
import { ThemeToggleButton } from "@/components/theme-provider";
import { StravaConnectCard } from "@/components/integrations/strava-connect-card";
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
import { toLocalDateIso } from "@/lib/calculations/training";
import type { EquipmentMode, ExperienceLevel, GoalType } from "@/types/domain";

export default function ProfilePage() {
  const router = useRouter();
  const { loading, profile, goals, authMode, refresh } = useWorkspace();

  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("beginner");
  const [equipment, setEquipment] = useState<EquipmentMode>("bodyweight");
  const [workoutDuration, setWorkoutDuration] = useState("35");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  // Goal creator
  const [goalType, setGoalType] = useState<GoalType>("weekly_mileage");
  const [goalTitle, setGoalTitle] = useState("Weekly Running Mileage");
  const [goalTarget, setGoalTarget] = useState("15");
  const [goalUnit, setGoalUnit] = useState("km");
  const [savingGoal, setSavingGoal] = useState(false);

  // Account deletion confirmation modal
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setAge(profile.age ? String(profile.age) : "");
    setHeightCm(profile.height_cm ? String(profile.height_cm) : "");
    setWeightKg(profile.weight_kg ? String(profile.weight_kg) : "");
    setExperienceLevel(profile.experience_level);
    setEquipment(profile.preferred_equipment);
    setWorkoutDuration(String(profile.workout_duration_minutes));
    setNotificationsEnabled(profile.notifications_enabled);
  }, [profile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          age: age ? Number(age) : null,
          height_cm: heightCm ? Number(heightCm) : null,
          weight_kg: weightKg ? Number(weightKg) : null,
          experience_level: experienceLevel,
          preferred_equipment: equipment,
          workout_duration_minutes: Number(workoutDuration) || 35,
          notifications_enabled: notificationsEnabled,
        }),
      });
      if (res.ok) {
        setProfileMessage("Profile and training preferences saved.");
        await refresh();
      }
    } finally {
      setSavingProfile(false);
    }
  }

  function handleGoalTypeChange(next: GoalType) {
    setGoalType(next);
    if (next === "weekly_mileage") {
      setGoalTitle("Weekly Running Mileage");
      setGoalUnit("km");
      setGoalTarget("15");
    } else if (next === "distance") {
      setGoalTitle("Monthly Distance Target");
      setGoalUnit("km");
      setGoalTarget("50");
    } else if (next === "pace") {
      setGoalTitle("Target 5K Pace (seconds/km)");
      setGoalUnit("sec/km");
      setGoalTarget("330");
    } else if (next === "weekly_runs") {
      setGoalTitle("Weekly Running Sessions");
      setGoalUnit("runs");
      setGoalTarget("3");
    } else if (next === "weekly_strength") {
      setGoalTitle("Weekly Strength Sessions");
      setGoalUnit("sessions");
      setGoalTarget("2");
    } else {
      setGoalTitle("Monthly Total Sessions");
      setGoalUnit("sessions");
      setGoalTarget("16");
    }
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim() || Number(goalTarget) <= 0) return;
    setSavingGoal(true);
    try {
      await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal_type: goalType,
          title: goalTitle.trim(),
          target_value: Number(goalTarget),
          unit: goalUnit,
          start_date: toLocalDateIso(new Date()),
        }),
      });
      await refresh();
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleDeleteGoal(id: string) {
    await fetch(`/api/goals/${id}`, { method: "DELETE" });
    await refresh();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (res.ok) {
        router.push("/");
        router.refresh();
      }
    } finally {
      setDeletingAccount(false);
    }
  }

  if (loading && !profile) {
    return (
      <StatePanel
        kind="loading"
        title="Loading profile settings"
        message="Retrieving your personal settings, goals, and privacy options."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Profile &amp; Settings</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {profile?.email} · Storage mode:{" "}
            <strong className="text-[var(--text-primary)]">
              {authMode === "supabase" ? "Supabase Cloud" : "Local IndexedDB + Dev Server"}
            </strong>
          </p>
        </div>
        <Button variant="secondary" onClick={() => void handleLogout()}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </Button>
      </div>

      {/* Appearance & Display Theme */}
      <Panel elevated className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
            Display Appearance
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Dark Volt-Lime is tuned for OLED smartphones; switch to Light mode for bright sun.
          </p>
        </div>
        <ThemeToggleButton />
      </Panel>

      {/* Strava OAuth & Sync Integration */}
      <StravaConnectCard onSynced={refresh} />

      {/* Personal & Training Preferences */}
      <Panel>
        <h2 className="text-base font-bold">Runner Information &amp; Equipment</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="prof-name">Display name</FieldLabel>
              <TextInput
                id="prof-name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prof-exp">Experience level</FieldLabel>
              <SelectInput
                id="prof-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </SelectInput>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="prof-age">Age</FieldLabel>
              <TextInput
                id="prof-age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prof-height">Height (cm)</FieldLabel>
              <TextInput
                id="prof-height"
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prof-weight">Weight (kg)</FieldLabel>
              <TextInput
                id="prof-weight"
                type="number"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="prof-equip">Home strength equipment</FieldLabel>
              <SelectInput
                id="prof-equip"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value as EquipmentMode)}
              >
                <option value="bodyweight">Bodyweight only</option>
                <option value="resistance_band">Resistance band</option>
                <option value="dumbbell">Dumbbell</option>
                <option value="mixed">Mixed home equipment</option>
              </SelectInput>
            </div>
            <div>
              <FieldLabel htmlFor="prof-dur">Preferred workout duration (min)</FieldLabel>
              <TextInput
                id="prof-dur"
                type="number"
                min={15}
                max={180}
                value={workoutDuration}
                onChange={(e) => setWorkoutDuration(e.target.value)}
              />
            </div>
          </div>

          <label className="flex min-h-11 items-center gap-2.5 rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Enable in-app reminders for scheduled workouts and readiness check-ins</span>
          </label>

          {profileMessage && (
            <p role="status" className="text-xs font-semibold text-[var(--status-success)]">
              {profileMessage}
            </p>
          )}

          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? "Saving preferences..." : "Save Profile Preferences"}
          </Button>
        </form>
      </Panel>

      {/* Running & Strength Goals (FR-003) */}
      <Panel className="space-y-4">
        <h2 className="text-base font-bold">Training Goals</h2>

        <form onSubmit={handleAddGoal} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <FieldLabel htmlFor="goal-type">Goal type</FieldLabel>
            <SelectInput
              id="goal-type"
              value={goalType}
              onChange={(e) => handleGoalTypeChange(e.target.value as GoalType)}
            >
              <option value="weekly_mileage">Weekly mileage</option>
              <option value="distance">Monthly distance</option>
              <option value="pace">Target pace (sec/km)</option>
              <option value="weekly_runs">Weekly running sessions</option>
              <option value="weekly_strength">Weekly strength sessions</option>
              <option value="monthly_consistency">Monthly consistency</option>
            </SelectInput>
          </div>
          <div>
            <FieldLabel htmlFor="goal-title">Label</FieldLabel>
            <TextInput
              id="goal-title"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="goal-target">Target ({goalUnit})</FieldLabel>
            <TextInput
              id="goal-target"
              type="number"
              step="0.5"
              min="1"
              required
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={savingGoal} className="w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{savingGoal ? "Adding..." : "Add Goal"}</span>
            </Button>
          </div>
        </form>

        {goals.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No goals added yet. Create a goal above to track progress on Analytics.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {goals.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p className="text-sm font-bold">{g.title}</p>
                  <p className="font-telemetry text-xs text-[var(--text-secondary)]">
                    Target: {g.target_value} {g.unit} · Started {g.start_date}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusTag tone="neutral">{g.status}</StatusTag>
                  <button
                    type="button"
                    aria-label={`Delete goal ${g.title}`}
                    onClick={() => void handleDeleteGoal(g.id)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-control)] text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Privacy, Data Export & Account Management */}
      <Panel className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--status-success)]" aria-hidden="true" />
          <h2 className="text-base font-bold">Privacy, Export &amp; Account</h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          All running activities, GPS routes, strength workouts, and injury notes are private by
          default. RUNQUEST never publishes your exact routes or activity feed publicly.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/export"
            download
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export All My Data (JSON)</span>
          </a>

          <Button variant="danger" onClick={() => setConfirmDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete Account</span>
          </Button>
        </div>
      </Panel>

      <ModalDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete your RUNQUEST account?"
        description="This permanently removes your profile, runs, GPS routes, strength logs, and XP ledger."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setConfirmDeleteOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={deletingAccount}
            onClick={() => void handleDeleteAccount()}
          >
            {deletingAccount ? "Deleting..." : "Confirm Account Deletion"}
          </Button>
        </div>
      </ModalDialog>
    </div>
  );
}
