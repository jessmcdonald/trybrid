ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS strava_client_id text,
  ADD COLUMN IF NOT EXISTS strava_client_secret text;