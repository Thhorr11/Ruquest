"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  FieldLabel,
  Panel,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/primitives";
import type { EquipmentMode, ExperienceLevel } from "@/types/domain";

const DAYS = [
  { id: "monday", label: "Mon" },
  { id: "tuesday", label: "Tue" },
  { id: "wednesday", label: "Wed" },
  { id: "thursday", label: "Thu" },
  { id: "friday", label: "Fri" },
  { id: "saturday", label: "Sat" },
  { id: "sunday", label: "Sun" },
];

const FITNESS_GOALS = [
  { id: "improve_endurance", label: "Improve endurance" },
  { id: "improve_pace", label: "Improve running pace" },
  { id: "improve_consistency", label: "Improve running consistency" },
  { id: "improve_strength", label: "Improve overall strength" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");

  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("beginner");
  const [weeklyFrequency, setWeeklyFrequency] = useState("3");
  const [weeklyMileage, setWeeklyMileage] = useState("12");
  const [comfortableDistance, setComfortableDistance] = useState("3");
  const [currentPaceMin, setCurrentPaceMin] = useState("");
  const [targetRace, setTargetRace] = useState("5K");

  const [fitnessGoals, setFitnessGoals] = useState<string[]>([
    "improve_consistency",
    "improve_strength",
  ]);
  const [runningDays, setRunningDays] = useState<string[]>([
    "monday",
    "thursday",
    "sunday",
  ]);
  const [strengthDays, setStrengthDays] = useState<string[]>(["tuesday", "friday"]);
  const [workoutDuration, setWorkoutDuration] = useState("35");
  const [equipment, setEquipment] = useState<EquipmentMode>("bodyweight");
  const [perceivedFitness, setPerceivedFitness] = useState("3");
  const [injuryNotes, setInjuryNotes] = useState("");

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.profile) {
          setDisplayName(data.profile.display_name || "");
          if (data.profile.age) setAge(String(data.profile.age));
          if (data.profile.height_cm) setHeightCm(String(data.profile.height_cm));
          if (data.profile.weight_kg) setWeightKg(String(data.profile.weight_kg));
          setExperienceLevel(data.profile.experience_level || "beginner");
          setEquipment(data.profile.preferred_equipment || "bodyweight");
        }
      })
      .finally(() => setLoadingProfile(false));
  }, [router]);

  function toggleValue(list: string[], value: string, setter: (v: string[]) => void) {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (fitnessGoals.length === 0) {
      setError("Select at least one fitness goal.");
      return;
    }

    const availableDays = Array.from(new Set([...runningDays, ...strengthDays]));
    if (availableDays.length === 0) {
      setError("Select at least one running or strength day.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim() || "Runner",
          age: age ? Number(age) : null,
          height_cm: heightCm ? Number(heightCm) : null,
          weight_kg: weightKg ? Number(weightKg) : null,
          experience_level: experienceLevel,
          weekly_frequency: Number(weeklyFrequency) || 3,
          current_weekly_mileage_km: Number(weeklyMileage) || 10,
          comfortable_distance_km: Number(comfortableDistance) || 3,
          current_pace_minutes: currentPaceMin ? Number(currentPaceMin) : null,
          target_race_distance: targetRace,
          fitness_goals: fitnessGoals,
          available_days: availableDays,
          preferred_running_days: runningDays,
          preferred_strength_days: strengthDays,
          workout_duration_minutes: Number(workoutDuration) || 35,
          preferred_equipment: equipment,
          perceived_fitness: Number(perceivedFitness) || 3,
          injury_notes: injuryNotes.trim() || null,
          onboarding_completed: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to save onboarding profile.");
        return;
      }

      // Create an initial weekly mileage goal matching their setup.
      await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal_type: "weekly_mileage",
          title: "Weekly Running Distance",
          target_value: Math.max(5, Number(weeklyMileage) || 12),
          unit: "km",
          start_date: new Date().toISOString().slice(0, 10),
        }),
      });

      router.push("/home");
      router.refresh();
    } catch {
      setError("Network error while saving your setup. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingProfile) {
    return (
      <Panel>
        <p className="text-sm text-[var(--text-secondary)]">Loading your runner profile...</p>
      </Panel>
    );
  }

  return (
    <Panel>
      <div className="mb-5 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Set up your training profile</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Step {step} of 3. Used to generate a realistic starting week and home strength setup.
          </p>
        </div>
        <span className="font-telemetry rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-semibold">
          {step}/3
        </span>
      </div>

      <form onSubmit={handleFinish} className="space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">Personal & Running Baseline</h2>
            <div>
              <FieldLabel htmlFor="ob-name">Display name</FieldLabel>
              <TextInput
                id="ob-name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your Name"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="ob-age" hint="Optional">
                  Age
                </FieldLabel>
                <TextInput
                  id="ob-age"
                  type="number"
                  min={13}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="28"
                />
              </div>
              <div>
                <FieldLabel htmlFor="ob-height" hint="cm">
                  Height
                </FieldLabel>
                <TextInput
                  id="ob-height"
                  type="number"
                  min={80}
                  max={260}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="170"
                />
              </div>
              <div>
                <FieldLabel htmlFor="ob-weight" hint="kg">
                  Weight
                </FieldLabel>
                <TextInput
                  id="ob-weight"
                  type="number"
                  min={25}
                  max={300}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="65"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="ob-exp">Running experience</FieldLabel>
                <SelectInput
                  id="ob-exp"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="ob-race">Target race distance</FieldLabel>
                <SelectInput
                  id="ob-race"
                  value={targetRace}
                  onChange={(e) => setTargetRace(e.target.value)}
                >
                  <option value="5K">5K</option>
                  <option value="10K">10K</option>
                  <option value="Half Marathon">Half Marathon (21.1K)</option>
                  <option value="General Fitness">General Endurance (No Race)</option>
                </SelectInput>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="ob-freq">Runs / week</FieldLabel>
                <TextInput
                  id="ob-freq"
                  type="number"
                  min={1}
                  max={7}
                  value={weeklyFrequency}
                  onChange={(e) => setWeeklyFrequency(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="ob-mileage">Weekly km</FieldLabel>
                <TextInput
                  id="ob-mileage"
                  type="number"
                  min={0}
                  max={200}
                  step="0.5"
                  value={weeklyMileage}
                  onChange={(e) => setWeeklyMileage(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="ob-comfort">Easy distance (km)</FieldLabel>
                <TextInput
                  id="ob-comfort"
                  type="number"
                  min={0.5}
                  max={50}
                  step="0.5"
                  value={comfortableDistance}
                  onChange={(e) => setComfortableDistance(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="ob-pace" hint="Optional, min/km">
                Current easy pace
              </FieldLabel>
              <TextInput
                id="ob-pace"
                type="number"
                min={2.5}
                max={18}
                step="0.1"
                placeholder="e.g. 6.5 for 6:30 /km"
                value={currentPaceMin}
                onChange={(e) => setCurrentPaceMin(e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setStep(2)}>Next: Schedule & Goals</Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">Fitness Goals & Weekly Schedule</h2>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Primary fitness goals</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {FITNESS_GOALS.map((goal) => {
                  const selected = fitnessGoals.includes(goal.id);
                  return (
                    <label
                      key={goal.id}
                      className={`flex min-h-11 items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          toggleValue(fitnessGoals, goal.id, setFitnessGoals)
                        }
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <span>{goal.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Preferred running days</legend>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = runningDays.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleValue(runningDays, day.id, setRunningDays)}
                      className={`min-h-11 min-w-12 rounded-lg border px-3 text-sm font-semibold ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">
                Preferred home strength days
              </legend>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = strengthDays.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleValue(strengthDays, day.id, setStrengthDays)}
                      className={`min-h-11 min-w-12 rounded-lg border px-3 text-sm font-semibold ${
                        active
                          ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                          : "border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="ob-dur">Typical workout duration (min)</FieldLabel>
                <TextInput
                  id="ob-dur"
                  type="number"
                  min={15}
                  max={180}
                  value={workoutDuration}
                  onChange={(e) => setWorkoutDuration(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="ob-equip">Home equipment</FieldLabel>
                <SelectInput
                  id="ob-equip"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value as EquipmentMode)}
                >
                  <option value="bodyweight">Bodyweight only</option>
                  <option value="resistance_band">Resistance band</option>
                  <option value="dumbbell">Dumbbell</option>
                  <option value="mixed">Mixed home equipment</option>
                </SelectInput>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={() => setStep(3)}>Next: Readiness & Notes</Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">Initial Self-Assessment (Private)</h2>
            <div>
              <FieldLabel htmlFor="ob-fitness" hint="1 = starting fresh, 5 = strong base">
                Current perceived fitness
              </FieldLabel>
              <SelectInput
                id="ob-fitness"
                value={perceivedFitness}
                onChange={(e) => setPerceivedFitness(e.target.value)}
              >
                <option value="1">1: Returning from a break or brand new</option>
                <option value="2">2: Building early endurance</option>
                <option value="3">3: Comfortable with short steady runs</option>
                <option value="4">4: Consistent weekly runner</option>
                <option value="5">5: Experienced with structured workouts</option>
              </SelectInput>
            </div>

            <div>
              <FieldLabel htmlFor="ob-injury" hint="Optional and private">
                Previous injuries or movement limitations
              </FieldLabel>
              <TextArea
                id="ob-injury"
                placeholder="Example: sensitive right knee on steep downhills, prefer low-impact calf work."
                value={injuryNotes}
                onChange={(e) => setInjuryNotes(e.target.value)}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-sm text-[var(--status-danger)]"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <Button variant="secondary" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Generating your week..." : "Finish Setup & Open Dashboard"}
              </Button>
            </div>
          </div>
        )}
      </form>
    </Panel>
  );
}
