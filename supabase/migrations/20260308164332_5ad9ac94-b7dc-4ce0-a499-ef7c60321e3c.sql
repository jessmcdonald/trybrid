-- Goal type enum
CREATE TYPE public.goal_type AS ENUM ('target', 'training_plan');

-- Goal status enum
CREATE TYPE public.goal_status AS ENUM ('active', 'completed', 'archived');

-- Metric type for target goals
CREATE TYPE public.goal_metric AS ENUM (
  'run_km_week', 'bike_km_week', 'swim_km_week',
  'run_km_total', 'bike_km_total', 'swim_km_total',
  'bench_press_kg', 'squat_kg', 'deadlift_kg',
  'workout_count_week', 'custom'
);

-- Goals table
CREATE TABLE public.goals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type goal_type NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status goal_status NOT NULL DEFAULT 'active',
  -- Target goal fields
  metric goal_metric,
  target_value NUMERIC(10,2),
  current_value NUMERIC(10,2) DEFAULT 0,
  unit TEXT,
  deadline DATE,
  -- Training plan fields (milestone count tracked via milestones table)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own goals" ON public.goals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own goals" ON public.goals FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own goals" ON public.goals FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own goals" ON public.goals FOR DELETE USING (auth.uid() = user_id);

-- Milestones table for training plans
CREATE TABLE public.milestones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view milestones of their goals" ON public.milestones FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.goals WHERE id = milestones.goal_id AND user_id = auth.uid())
);
CREATE POLICY "Users can insert milestones to their goals" ON public.milestones FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.goals WHERE id = milestones.goal_id AND user_id = auth.uid())
);
CREATE POLICY "Users can update milestones of their goals" ON public.milestones FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.goals WHERE id = milestones.goal_id AND user_id = auth.uid())
);
CREATE POLICY "Users can delete milestones of their goals" ON public.milestones FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.goals WHERE id = milestones.goal_id AND user_id = auth.uid())
);

CREATE INDEX idx_goals_user_status ON public.goals(user_id, status);
CREATE INDEX idx_milestones_goal ON public.milestones(goal_id);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();