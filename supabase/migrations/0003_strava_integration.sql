-- RUNQUEST Migration 0003: Strava OAuth Connections & Activity Sync Metadata
-- Run this script in Supabase SQL Editor after 0001 and 0002.

-- 1. Allow 'strava' as a recording_method and store external activity IDs for idempotent sync.
ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS external_id TEXT NULL;

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  SELECT conname INTO v_constraint
  FROM pg_constraint
  WHERE conrelid = 'public.activities'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%recording_method%';

  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.activities DROP CONSTRAINT %I', v_constraint);
  END IF;
END $$;

ALTER TABLE public.activities
  ADD CONSTRAINT activities_recording_method_check
  CHECK (recording_method IN ('gps', 'manual', 'strava'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_user_external_id
  ON public.activities (user_id, external_id)
  WHERE external_id IS NOT NULL;

-- 2. Per-user Strava OAuth token storage (protected by Row Level Security).
CREATE TABLE IF NOT EXISTS public.strava_connections (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  athlete_id BIGINT NOT NULL,
  athlete_name TEXT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  scope TEXT NULL,
  last_synced_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.strava_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "strava_connections_all_own" ON public.strava_connections;
CREATE POLICY "strava_connections_all_own" ON public.strava_connections
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. Harden award_xp_transaction so authenticated server clients can call it safely
--    for the signed-in user even without SUPABASE_SERVICE_ROLE_KEY.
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
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF p_xp_amount <= 0 THEN
    RETURN QUERY SELECT FALSE, 0::BIGINT, 1, 'invalid_xp_amount'::TEXT;
    RETURN;
  END IF;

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
