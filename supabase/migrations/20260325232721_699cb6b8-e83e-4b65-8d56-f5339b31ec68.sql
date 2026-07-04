
CREATE TABLE public.personal_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL,
  event_name text NOT NULL,
  pr_type text NOT NULL,
  value numeric NOT NULL,
  achieved_at date NOT NULL DEFAULT CURRENT_DATE,
  session_id uuid REFERENCES public.triathlon_sessions(id) ON DELETE SET NULL,
  workout_id uuid REFERENCES public.workouts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.personal_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own PRs" ON public.personal_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own PRs" ON public.personal_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own PRs" ON public.personal_records FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own PRs" ON public.personal_records FOR DELETE USING (auth.uid() = user_id);
