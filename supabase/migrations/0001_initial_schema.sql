-- RUNQUEST Initial Database Schema
-- Uses UUID primary keys and TIMESTAMPTZ for all timestamps.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Runner',
  birth_date DATE NULL,
  age INTEGER NULL CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  height_cm NUMERIC(5,1) NULL CHECK (height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 260)),
  weight_kg NUMERIC(5,1) NULL CHECK (weight_kg IS NULL OR (weight_kg >= 25 AND weight_kg <= 300)),
  experience_level TEXT NOT NULL DEFAULT 'beginner' CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
  preferred_equipment TEXT NOT NULL DEFAULT 'bodyweight' CHECK (preferred_equipment IN ('bodyweight', 'resistance_band', 'dumbbell', 'mixed')),
  weekly_frequency INTEGER NOT NULL DEFAULT 3 CHECK (weekly_frequency BETWEEN 1 AND 7),
  current_weekly_mileage_km NUMERIC(6,2) NOT NULL DEFAULT 10,
  comfortable_distance_km NUMERIC(6,2) NOT NULL DEFAULT 3,
  current_pace_seconds_per_km INTEGER NULL,
  target_race_distance TEXT NOT NULL DEFAULT '5K',
  fitness_goals TEXT[] NOT NULL DEFAULT ARRAY['improve_consistency'],
  available_days TEXT[] NOT NULL DEFAULT ARRAY['monday', 'tuesday', 'thursday', 'friday', 'sunday'],
  preferred_running_days TEXT[] NOT NULL DEFAULT ARRAY['monday', 'thursday', 'sunday'],
  preferred_strength_days TEXT[] NOT NULL DEFAULT ARRAY['tuesday', 'friday'],
  workout_duration_minutes INTEGER NOT NULL DEFAULT 35,
  perceived_fitness INTEGER NOT NULL DEFAULT 3 CHECK (perceived_fitness BETWEEN 1 AND 5),
  injury_notes TEXT NULL,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Goals
CREATE TABLE IF NOT EXISTS public.user_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('distance', 'pace', 'weekly_mileage', 'weekly_runs', 'weekly_strength', 'monthly_consistency')),
  title TEXT NOT NULL DEFAULT 'Training Goal',
  target_value NUMERIC(10,2) NOT NULL CHECK (target_value > 0),
  unit TEXT NOT NULL,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  target_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Running Activities
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('easy_run', 'long_run', 'tempo_run', 'interval', 'recovery_run', 'race', 'other')),
  recording_method TEXT NOT NULL CHECK (recording_method IN ('gps', 'manual')),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0),
  distance_meters NUMERIC(10,2) NOT NULL CHECK (distance_meters >= 0),
  average_pace_seconds_per_km NUMERIC(8,2) NULL,
  elevation_gain_meters NUMERIC(8,2) NULL,
  average_heart_rate INTEGER NULL CHECK (average_heart_rate IS NULL OR (average_heart_rate BETWEEN 35 AND 240)),
  session_rpe INTEGER NULL CHECK (session_rpe IS NULL OR (session_rpe BETWEEN 1 AND 10)),
  notes TEXT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('in_progress', 'interrupted', 'completed', 'discarded')),
  gps_interrupted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. GPS Points
CREATE TABLE IF NOT EXISTS public.gps_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  altitude DOUBLE PRECISION NULL,
  accuracy_meters DOUBLE PRECISION NOT NULL CHECK (accuracy_meters >= 0),
  is_valid BOOLEAN NOT NULL DEFAULT TRUE,
  rejection_reason TEXT NULL,
  recorded_at TIMESTAMPTZ NOT NULL
);

-- 5. Running Splits
CREATE TABLE IF NOT EXISTS public.running_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  split_number INTEGER NOT NULL CHECK (split_number > 0),
  distance_meters NUMERIC(10,2) NOT NULL CHECK (distance_meters > 0),
  duration_seconds NUMERIC(10,2) NOT NULL CHECK (duration_seconds > 0),
  pace_seconds_per_km NUMERIC(8,2) NOT NULL CHECK (pace_seconds_per_km > 0),
  UNIQUE (activity_id, split_number)
);

-- 6. Exercise Library (Catalog)
CREATE TABLE IF NOT EXISTS public.exercise_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  muscle_group TEXT NOT NULL CHECK (muscle_group IN ('quadriceps', 'hamstrings', 'glutes', 'calves_soleus', 'hip_stabilizers', 'core', 'plyometric')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  equipment TEXT[] NOT NULL DEFAULT ARRAY['bodyweight'],
  instructions JSONB NOT NULL DEFAULT '[]'::jsonb,
  common_mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
  alternatives JSONB NOT NULL DEFAULT '[]'::jsonb,
  progression_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_sets INTEGER NOT NULL DEFAULT 3,
  default_reps TEXT NOT NULL DEFAULT '10-12',
  rest_seconds INTEGER NOT NULL DEFAULT 60,
  media_url TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 7. Training Plans
CREATE TABLE IF NOT EXISTS public.training_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Planned Workouts
CREATE TABLE IF NOT EXISTS public.planned_workouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.training_plans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  workout_type TEXT NOT NULL CHECK (workout_type IN ('easy_run', 'long_run', 'quality_run', 'strength_a', 'strength_b', 'recovery', 'rest')),
  title TEXT NOT NULL,
  target_duration_minutes INTEGER NULL CHECK (target_duration_minutes IS NULL OR target_duration_minutes > 0),
  target_distance_km NUMERIC(6,2) NULL CHECK (target_distance_km IS NULL OR target_distance_km >= 0),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped', 'rescheduled')),
  notes TEXT NULL
);

-- 9. Strength Workouts
CREATE TABLE IF NOT EXISTS public.workouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workout_type TEXT NOT NULL,
  template_code TEXT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  session_rpe INTEGER NULL CHECK (session_rpe IS NULL OR (session_rpe BETWEEN 1 AND 10)),
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Workout Exercises
CREATE TABLE IF NOT EXISTS public.workout_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_id UUID NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercise_library(id) ON DELETE RESTRICT,
  exercise_order INTEGER NOT NULL CHECK (exercise_order >= 0),
  sets_completed INTEGER NOT NULL DEFAULT 0 CHECK (sets_completed >= 0),
  reps_per_set JSONB NOT NULL DEFAULT '[]'::jsonb,
  load_per_set JSONB NULL,
  skipped BOOLEAN NOT NULL DEFAULT FALSE
);

-- 11. Recovery Logs
CREATE TABLE IF NOT EXISTS public.recovery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recorded_date DATE NOT NULL,
  sleep_quality INTEGER NOT NULL CHECK (sleep_quality BETWEEN 1 AND 5),
  muscle_soreness INTEGER NOT NULL CHECK (muscle_soreness BETWEEN 1 AND 5),
  fatigue INTEGER NOT NULL CHECK (fatigue BETWEEN 1 AND 5),
  motivation INTEGER NOT NULL CHECK (motivation BETWEEN 1 AND 5),
  readiness INTEGER NOT NULL CHECK (readiness BETWEEN 1 AND 5),
  pain_reported BOOLEAN NOT NULL DEFAULT FALSE,
  pain_location TEXT NULL,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, recorded_date)
);

-- 12. User XP (Server-authoritative)
CREATE TABLE IF NOT EXISTS public.user_xp (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_xp BIGINT NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. XP Transactions Ledger (Idempotent)
CREATE TABLE IF NOT EXISTS public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('activity', 'workout', 'recovery', 'quest', 'achievement')),
  source_id UUID NOT NULL,
  xp_amount INTEGER NOT NULL CHECK (xp_amount > 0 AND xp_amount <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, source_type, source_id)
);

-- 14. Achievements Catalog
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('running', 'strength', 'consistency', 'quests')),
  requirement JSONB NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 50 CHECK (xp_reward >= 0),
  icon_url TEXT NULL
);

-- 15. User Achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, achievement_id)
);

-- 16. Quests Catalog
CREATE TABLE IF NOT EXISTS public.quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  quest_type TEXT NOT NULL CHECK (quest_type IN ('daily', 'weekly', 'monthly')),
  requirements JSONB NOT NULL,
  xp_reward INTEGER NOT NULL CHECK (xp_reward > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 17. Quest Progress
CREATE TABLE IF NOT EXISTS public.quest_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL,
  progress JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'expired')),
  completed_at TIMESTAMPTZ NULL,
  UNIQUE (user_id, quest_id, period_key)
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_activities_user_started ON public.activities(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_gps_points_activity_recorded ON public.gps_points(activity_id, recorded_at ASC);
CREATE INDEX IF NOT EXISTS idx_running_splits_activity ON public.running_splits(activity_id, split_number ASC);
CREATE INDEX IF NOT EXISTS idx_workouts_user_started ON public.workouts(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_planned_workouts_user_date ON public.planned_workouts(user_id, scheduled_date ASC);
CREATE INDEX IF NOT EXISTS idx_recovery_logs_user_date ON public.recovery_logs(user_id, recorded_date DESC);
CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_created ON public.xp_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_goals_user_status ON public.user_goals(user_id, status);
