-- Add Strava fields to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS strava_athlete_id bigint,
  ADD COLUMN IF NOT EXISTS strava_access_token text,
  ADD COLUMN IF NOT EXISTS strava_refresh_token text,
  ADD COLUMN IF NOT EXISTS strava_token_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS strava_last_synced timestamptz;

-- Add strava_activity_id to triathlon_sessions for dedup
ALTER TABLE public.triathlon_sessions
  ADD COLUMN IF NOT EXISTS strava_activity_id bigint UNIQUE;