
-- Create training plan schedule table (weekly template - same for all weeks)
CREATE TABLE public.training_plan_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL,
  discipline text NOT NULL,
  workout_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.training_plan_schedule ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their schedule" ON public.training_plan_schedule FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_schedule.goal_id AND goals.user_id = auth.uid()));
CREATE POLICY "Users can insert their schedule" ON public.training_plan_schedule FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_schedule.goal_id AND goals.user_id = auth.uid()));
CREATE POLICY "Users can update their schedule" ON public.training_plan_schedule FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_schedule.goal_id AND goals.user_id = auth.uid()));
CREATE POLICY "Users can delete their schedule" ON public.training_plan_schedule FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_schedule.goal_id AND goals.user_id = auth.uid()));

-- Create training plan phase volumes table
CREATE TABLE public.training_plan_phase_volumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  phase text NOT NULL,
  discipline text NOT NULL,
  workout_type text NOT NULL,
  distance_km numeric NOT NULL DEFAULT 0,
  duration_minutes numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.training_plan_phase_volumes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their phase volumes" ON public.training_plan_phase_volumes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_phase_volumes.goal_id AND goals.user_id = auth.uid()));
CREATE POLICY "Users can insert their phase volumes" ON public.training_plan_phase_volumes FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_phase_volumes.goal_id AND goals.user_id = auth.uid()));
CREATE POLICY "Users can update their phase volumes" ON public.training_plan_phase_volumes FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_phase_volumes.goal_id AND goals.user_id = auth.uid()));
CREATE POLICY "Users can delete their phase volumes" ON public.training_plan_phase_volumes FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM goals WHERE goals.id = training_plan_phase_volumes.goal_id AND goals.user_id = auth.uid()));
