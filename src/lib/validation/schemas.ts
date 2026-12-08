import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  display_name: z.string().min(2, "Display name must be at least 2 characters").max(60),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const resetPasswordSchema = z.object({
  email: z.string().email("Enter a valid email address"),
});

export const onboardingSchema = z.object({
  display_name: z.string().min(2, "Display name is required").max(60),
  age: z.coerce.number().int().min(13).max(120).nullable().optional(),
  height_cm: z.coerce.number().min(80).max(260).nullable().optional(),
  weight_kg: z.coerce.number().min(25).max(300).nullable().optional(),
  experience_level: z.enum(["beginner", "intermediate", "advanced"]),
  weekly_frequency: z.coerce.number().int().min(1).max(7),
  current_weekly_mileage_km: z.coerce.number().min(0).max(250),
  comfortable_distance_km: z.coerce.number().min(0.5).max(100),
  current_pace_minutes: z.coerce.number().min(2).max(20).nullable().optional(),
  target_race_distance: z.string().min(1).max(40),
  fitness_goals: z.array(z.string()).min(1, "Select at least one fitness goal"),
  available_days: z.array(z.string()).min(1, "Select at least one training day"),
  preferred_running_days: z.array(z.string()),
  preferred_strength_days: z.array(z.string()),
  workout_duration_minutes: z.coerce.number().int().min(15).max(180),
  preferred_equipment: z.enum(["bodyweight", "resistance_band", "dumbbell", "mixed"]),
  perceived_fitness: z.coerce.number().int().min(1).max(5),
  injury_notes: z.string().max(500).nullable().optional(),
});

export const profileUpdateSchema = onboardingSchema.partial().extend({
  notifications_enabled: z.boolean().optional(),
  onboarding_completed: z.boolean().optional(),
});

export const goalCreateSchema = z.object({
  goal_type: z.enum([
    "distance",
    "pace",
    "weekly_mileage",
    "weekly_runs",
    "weekly_strength",
    "monthly_consistency",
  ]),
  title: z.string().min(2, "Goal title is required").max(80),
  target_value: z.coerce.number().positive("Target value must be greater than zero"),
  unit: z.string().min(1).max(20),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  target_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
    .nullable()
    .optional(),
});

export const manualActivitySchema = z.object({
  activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date"),
  distance_km: z.coerce.number().min(0.1, "Distance must be at least 0.1 km").max(200),
  duration_minutes: z.coerce.number().min(1, "Duration must be at least 1 minute").max(1440),
  duration_seconds_extra: z.coerce.number().int().min(0).max(59).default(0),
  activity_type: z.enum([
    "easy_run",
    "long_run",
    "tempo_run",
    "interval",
    "recovery_run",
    "race",
    "other",
  ]),
  session_rpe: z.coerce.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const activityCreatePayloadSchema = z.object({
  id: z.string().uuid().optional(),
  activity_type: z.enum([
    "easy_run",
    "long_run",
    "tempo_run",
    "interval",
    "recovery_run",
    "race",
    "other",
  ]),
  recording_method: z.enum(["gps", "manual", "strava"]),
  external_id: z.string().max(120).nullable().optional(),
  started_at: z.string().datetime(),
  ended_at: z.string().datetime(),
  duration_seconds: z.number().int().positive(),
  distance_meters: z.number().nonnegative(),
  average_pace_seconds_per_km: z.number().positive().nullable().optional(),
  elevation_gain_meters: z.number().nonnegative().nullable().optional(),
  average_heart_rate: z.number().int().min(35).max(240).nullable().optional(),
  session_rpe: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  status: z.enum(["in_progress", "interrupted", "completed", "discarded"]).default("completed"),
  gps_interrupted: z.boolean().default(false),
  gps_points: z
    .array(
      z.object({
        id: z.string().optional(),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        altitude: z.number().nullable().optional(),
        accuracy_meters: z.number().nonnegative(),
        recorded_at: z.string(),
        is_valid: z.boolean().default(true),
        rejection_reason: z.string().nullable().optional(),
      })
    )
    .optional(),
});

export const workoutCreateSchema = z.object({
  id: z.string().uuid().optional(),
  workout_type: z.string().min(2).max(80),
  template_code: z.string().nullable().optional(),
  started_at: z.string().datetime(),
  completed_at: z.string().datetime(),
  duration_seconds: z.number().int().min(60),
  session_rpe: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  exercises: z
    .array(
      z.object({
        exercise_id: z.string().min(1),
        exercise_slug: z.string().min(1),
        exercise_name: z.string().min(1),
        exercise_order: z.number().int().min(0),
        sets_completed: z.number().int().min(0),
        reps_per_set: z.array(z.number().int().min(0)),
        load_per_set: z.array(z.number().min(0)).default([]),
        skipped: z.boolean().default(false),
      })
    )
    .min(1, "Log at least one exercise"),
});

export const plannedWorkoutSchema = z.object({
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  workout_type: z.enum([
    "easy_run",
    "long_run",
    "quality_run",
    "strength_a",
    "strength_b",
    "recovery",
    "rest",
  ]),
  title: z.string().min(2).max(80),
  target_duration_minutes: z.coerce.number().int().positive().max(300).nullable().optional(),
  target_distance_km: z.coerce.number().min(0).max(100).nullable().optional(),
  status: z.enum(["planned", "completed", "skipped", "rescheduled"]).default("planned"),
  notes: z.string().max(400).nullable().optional(),
});

export const recoveryLogSchema = z.object({
  recorded_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sleep_quality: z.coerce.number().int().min(1).max(5),
  muscle_soreness: z.coerce.number().int().min(1).max(5),
  fatigue: z.coerce.number().int().min(1).max(5),
  motivation: z.coerce.number().int().min(1).max(5),
  readiness: z.coerce.number().int().min(1).max(5),
  pain_reported: z.boolean().default(false),
  pain_location: z.string().max(120).nullable().optional(),
  notes: z.string().max(600).nullable().optional(),
});
