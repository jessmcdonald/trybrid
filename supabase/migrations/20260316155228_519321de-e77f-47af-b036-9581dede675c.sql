
CREATE TABLE public.race_times (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  time_type text NOT NULL CHECK (time_type IN ('target', 'actual')),
  swim_seconds integer NOT NULL DEFAULT 0,
  t1_seconds integer NOT NULL DEFAULT 0,
  bike_seconds integer NOT NULL DEFAULT 0,
  t2_seconds integer NOT NULL DEFAULT 0,
  run_seconds integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (goal_id, time_type)
);

ALTER TABLE public.race_times ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their race times" ON public.race_times
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = race_times.goal_id AND goals.user_id = auth.uid()));

CREATE POLICY "Users can insert their race times" ON public.race_times
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM goals WHERE goals.id = race_times.goal_id AND goals.user_id = auth.uid()));

CREATE POLICY "Users can update their race times" ON public.race_times
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = race_times.goal_id AND goals.user_id = auth.uid()));

CREATE POLICY "Users can delete their race times" ON public.race_times
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = race_times.goal_id AND goals.user_id = auth.uid()));
