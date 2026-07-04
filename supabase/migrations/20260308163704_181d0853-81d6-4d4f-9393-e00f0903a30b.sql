-- Create discipline enum
CREATE TYPE public.triathlon_discipline AS ENUM ('swim', 'bike', 'run');

-- Create triathlon_sessions table
CREATE TABLE public.triathlon_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  discipline triathlon_discipline NOT NULL,
  distance_km NUMERIC(7,2) NOT NULL DEFAULT 0,
  duration_minutes NUMERIC(7,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.triathlon_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own sessions" ON public.triathlon_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own sessions" ON public.triathlon_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own sessions" ON public.triathlon_sessions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own sessions" ON public.triathlon_sessions FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_triathlon_sessions_user_date ON public.triathlon_sessions(user_id, date DESC);