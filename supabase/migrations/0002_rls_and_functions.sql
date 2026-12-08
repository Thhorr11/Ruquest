-- RUNQUEST Row Level Security (RLS) Policies & Server-Authoritative Functions

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gps_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.running_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planned_workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_xp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_progress ENABLE ROW LEVEL SECURITY;

-- Profiles: users read and update only their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- User goals
CREATE POLICY "user_goals_all_own" ON public.user_goals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Activities
CREATE POLICY "activities_all_own" ON public.activities
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- GPS Points inherit access restrictions from parent activity
CREATE POLICY "gps_points_select_own" ON public.gps_points
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = gps_points.activity_id AND a.user_id = auth.uid()
    )
  );
CREATE POLICY "gps_points_insert_own" ON public.gps_points
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = gps_points.activity_id AND a.user_id = auth.uid()
    )
  );
CREATE POLICY "gps_points_delete_own" ON public.gps_points
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = gps_points.activity_id AND a.user_id = auth.uid()
    )
  );

-- Running Splits inherit access restrictions from parent activity
CREATE POLICY "running_splits_select_own" ON public.running_splits
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = running_splits.activity_id AND a.user_id = auth.uid()
    )
  );
CREATE POLICY "running_splits_insert_own" ON public.running_splits
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = running_splits.activity_id AND a.user_id = auth.uid()
    )
  );

-- Training Plans & Planned Workouts
CREATE POLICY "training_plans_all_own" ON public.training_plans
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "planned_workouts_all_own" ON public.planned_workouts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Workouts & Workout Exercises
CREATE POLICY "workouts_all_own" ON public.workouts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "workout_exercises_all_own" ON public.workout_exercises
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workouts w
      WHERE w.id = workout_exercises.workout_id AND w.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workouts w
      WHERE w.id = workout_exercises.workout_id AND w.user_id = auth.uid()
    )
  );

-- Recovery Logs
CREATE POLICY "recovery_logs_all_own" ON public.recovery_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Catalog Tables: read-only for authenticated users
CREATE POLICY "exercise_library_read_all" ON public.exercise_library
  FOR SELECT USING (is_active = TRUE);
CREATE POLICY "achievements_read_all" ON public.achievements
  FOR SELECT USING (TRUE);
CREATE POLICY "quests_read_all" ON public.quests
  FOR SELECT USING (active = TRUE);

-- Gamification Tables: users can only SELECT their own state.
-- Writes happen exclusively through server-side service role or SECURITY DEFINER functions.
CREATE POLICY "user_xp_select_own" ON public.user_xp
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "xp_transactions_select_own" ON public.xp_transactions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "user_achievements_select_own" ON public.user_achievements
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "quest_progress_select_own" ON public.quest_progress
  FOR SELECT USING (auth.uid() = user_id);

-- Compute level from total XP following PRD Section 4.3:
-- Level 1: 0, Level 2: 100, Level 3: 250, Level 4: 450, Level 5: 700, Level 6: 1000
-- Subsequent levels: next_delta = 100 + (current_level * 100)
CREATE OR REPLACE FUNCTION public.calculate_level_from_xp(p_total_xp BIGINT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_level INTEGER := 1;
  v_threshold BIGINT := 0;
  v_step BIGINT;
BEGIN
  IF p_total_xp <= 0 THEN
    RETURN 1;
  END IF;

  LOOP
    IF v_level = 1 THEN
      v_step := 100;
    ELSIF v_level = 2 THEN
      v_step := 150;
    ELSIF v_level = 3 THEN
      v_step := 200;
    ELSIF v_level = 4 THEN
      v_step := 250;
    ELSIF v_level = 5 THEN
      v_step := 300;
    ELSE
      v_step := 100 + (v_level * 100);
    END IF;

    IF p_total_xp >= v_threshold + v_step THEN
      v_threshold := v_threshold + v_step;
      v_level := v_level + 1;
    ELSE
      EXIT;
    END IF;
  END LOOP;

  RETURN v_level;
END;
$$;

-- Server-authoritative idempotent XP award function with daily (300 XP) & weekly (1500 XP) activity abuse caps.
CREATE OR REPLACE FUNCTION public.award_xp_transaction(
  p_user_id UUID,
  p_source_type TEXT,
  p_source_id UUID,
  p_xp_amount INTEGER
)
RETURNS TABLE(awarded BOOLEAN, new_total_xp BIGINT, new_level INTEGER, reason TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_daily_activity_xp BIGINT;
  v_weekly_activity_xp BIGINT;
  v_total BIGINT;
  v_level INTEGER;
  v_inserted_id UUID;
BEGIN
  IF p_xp_amount <= 0 THEN
    RETURN QUERY SELECT FALSE, 0::BIGINT, 1, 'invalid_xp_amount'::TEXT;
    RETURN;
  END IF;

  -- Enforce healthy volume caps on workout/activity/recovery XP (quests & achievements exempt).
  IF p_source_type IN ('activity', 'workout', 'recovery') THEN
    SELECT COALESCE(SUM(xp_amount), 0) INTO v_daily_activity_xp
    FROM public.xp_transactions
    WHERE user_id = p_user_id
      AND source_type IN ('activity', 'workout', 'recovery')
      AND created_at >= date_trunc('day', NOW());

    IF v_daily_activity_xp + p_xp_amount > 300 THEN
      SELECT total_xp, current_level INTO v_total, v_level FROM public.user_xp WHERE user_id = p_user_id;
      RETURN QUERY SELECT FALSE, COALESCE(v_total, 0), COALESCE(v_level, 1), 'daily_xp_cap_reached'::TEXT;
      RETURN;
    END IF;

    SELECT COALESCE(SUM(xp_amount), 0) INTO v_weekly_activity_xp
    FROM public.xp_transactions
    WHERE user_id = p_user_id
      AND source_type IN ('activity', 'workout', 'recovery')
      AND created_at >= date_trunc('week', NOW());

    IF v_weekly_activity_xp + p_xp_amount > 1500 THEN
      SELECT total_xp, current_level INTO v_total, v_level FROM public.user_xp WHERE user_id = p_user_id;
      RETURN QUERY SELECT FALSE, COALESCE(v_total, 0), COALESCE(v_level, 1), 'weekly_xp_cap_reached'::TEXT;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.xp_transactions (user_id, source_type, source_id, xp_amount)
  VALUES (p_user_id, p_source_type, p_source_id, p_xp_amount)
  ON CONFLICT (user_id, source_type, source_id) DO NOTHING
  RETURNING id INTO v_inserted_id;

  SELECT COALESCE(SUM(xp_amount), 0) INTO v_total
  FROM public.xp_transactions
  WHERE user_id = p_user_id;

  v_level := public.calculate_level_from_xp(v_total);

  INSERT INTO public.user_xp (user_id, total_xp, current_level, updated_at)
  VALUES (p_user_id, v_total, v_level, NOW())
  ON CONFLICT (user_id)
  DO UPDATE SET total_xp = EXCLUDED.total_xp, current_level = EXCLUDED.current_level, updated_at = NOW();

  IF v_inserted_id IS NULL THEN
    RETURN QUERY SELECT FALSE, v_total, v_level, 'duplicate_transaction'::TEXT;
  ELSE
    RETURN QUERY SELECT TRUE, v_total, v_level, 'awarded'::TEXT;
  END IF;
END;
$$;

-- Bootstrap profile and user_xp rows automatically when a new user registers.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_xp (user_id, total_xp, current_level)
  VALUES (NEW.id, 0, 1)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
