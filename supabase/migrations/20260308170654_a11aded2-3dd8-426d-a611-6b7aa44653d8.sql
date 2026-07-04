
-- Create training_plan_weeks table
CREATE TABLE IF NOT EXISTS public.training_plan_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  week_number integer NOT NULL,
  swim_km numeric NOT NULL DEFAULT 0,
  bike_km numeric NOT NULL DEFAULT 0,
  run_km numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(goal_id, week_number)
);

ALTER TABLE public.training_plan_weeks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view training weeks of their goals"
  ON public.training_plan_weeks FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_weeks.goal_id AND goals.user_id = auth.uid()));

CREATE POLICY "Users can insert training weeks to their goals"
  ON public.training_plan_weeks FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_weeks.goal_id AND goals.user_id = auth.uid()));

CREATE POLICY "Users can update training weeks of their goals"
  ON public.training_plan_weeks FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_weeks.goal_id AND goals.user_id = auth.uid()));

CREATE POLICY "Users can delete training weeks of their goals"
  ON public.training_plan_weeks FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_weeks.goal_id AND goals.user_id = auth.uid()));

-- Migrate existing training_plan goals to race
UPDATE public.goals SET type = 'race' WHERE type = 'training_plan';
