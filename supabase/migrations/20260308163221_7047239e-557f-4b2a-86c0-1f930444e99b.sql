-- Workout templates table
CREATE TABLE public.workout_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own templates" ON public.workout_templates FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own templates" ON public.workout_templates FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own templates" ON public.workout_templates FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own templates" ON public.workout_templates FOR DELETE USING (auth.uid() = user_id);

-- Template exercises table
CREATE TABLE public.template_exercises (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  template_id UUID NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  default_sets INTEGER NOT NULL DEFAULT 3,
  default_reps INTEGER NOT NULL DEFAULT 10,
  default_weight_kg NUMERIC(6,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE public.template_exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view template exercises" ON public.template_exercises FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.workout_templates WHERE id = template_exercises.template_id AND user_id = auth.uid())
);
CREATE POLICY "Users can insert template exercises" ON public.template_exercises FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.workout_templates WHERE id = template_exercises.template_id AND user_id = auth.uid())
);
CREATE POLICY "Users can update template exercises" ON public.template_exercises FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.workout_templates WHERE id = template_exercises.template_id AND user_id = auth.uid())
);
CREATE POLICY "Users can delete template exercises" ON public.template_exercises FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.workout_templates WHERE id = template_exercises.template_id AND user_id = auth.uid())
);

CREATE INDEX idx_workout_templates_user ON public.workout_templates(user_id);
CREATE INDEX idx_template_exercises_template ON public.template_exercises(template_id);