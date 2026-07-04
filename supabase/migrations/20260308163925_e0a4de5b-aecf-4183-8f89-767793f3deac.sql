-- Exercises library: read-only, shared across all users
CREATE TABLE public.exercises_library (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  equipment TEXT NOT NULL
);

ALTER TABLE public.exercises_library ENABLE ROW LEVEL SECURITY;

-- Public read-only access for all authenticated users
CREATE POLICY "Anyone can read exercises_library"
  ON public.exercises_library FOR SELECT
  TO authenticated
  USING (true);

-- Seed with common exercises
INSERT INTO public.exercises_library (name, category, equipment) VALUES
-- Chest
('Bench Press', 'Chest', 'Barbell'),
('Incline Bench Press', 'Chest', 'Barbell'),
('Decline Bench Press', 'Chest', 'Barbell'),
('Dumbbell Bench Press', 'Chest', 'Dumbbell'),
('Incline Dumbbell Press', 'Chest', 'Dumbbell'),
('Dumbbell Fly', 'Chest', 'Dumbbell'),
('Cable Fly', 'Chest', 'Cable'),
('Pec Deck', 'Chest', 'Machine'),
('Push Up', 'Chest', 'Bodyweight'),
('Chest Dip', 'Chest', 'Bodyweight'),
('Machine Chest Press', 'Chest', 'Machine'),
-- Back
('Deadlift', 'Back', 'Barbell'),
('Barbell Row', 'Back', 'Barbell'),
('Pendlay Row', 'Back', 'Barbell'),
('Dumbbell Row', 'Back', 'Dumbbell'),
('Pull Up', 'Back', 'Bodyweight'),
('Chin Up', 'Back', 'Bodyweight'),
('Lat Pulldown', 'Back', 'Cable'),
('Seated Cable Row', 'Back', 'Cable'),
('T-Bar Row', 'Back', 'Barbell'),
('Face Pull', 'Back', 'Cable'),
('Straight Arm Pulldown', 'Back', 'Cable'),
('Machine Row', 'Back', 'Machine'),
('Hyperextension', 'Back', 'Bodyweight'),
-- Shoulders
('Overhead Press', 'Shoulders', 'Barbell'),
('Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell'),
('Arnold Press', 'Shoulders', 'Dumbbell'),
('Lateral Raise', 'Shoulders', 'Dumbbell'),
('Cable Lateral Raise', 'Shoulders', 'Cable'),
('Front Raise', 'Shoulders', 'Dumbbell'),
('Rear Delt Fly', 'Shoulders', 'Dumbbell'),
('Upright Row', 'Shoulders', 'Barbell'),
('Machine Shoulder Press', 'Shoulders', 'Machine'),
('Shrug', 'Shoulders', 'Barbell'),
('Dumbbell Shrug', 'Shoulders', 'Dumbbell'),
-- Legs
('Squat', 'Legs', 'Barbell'),
('Front Squat', 'Legs', 'Barbell'),
('Leg Press', 'Legs', 'Machine'),
('Hack Squat', 'Legs', 'Machine'),
('Goblet Squat', 'Legs', 'Dumbbell'),
('Bulgarian Split Squat', 'Legs', 'Dumbbell'),
('Lunge', 'Legs', 'Dumbbell'),
('Walking Lunge', 'Legs', 'Dumbbell'),
('Romanian Deadlift', 'Legs', 'Barbell'),
('Dumbbell Romanian Deadlift', 'Legs', 'Dumbbell'),
('Leg Curl', 'Legs', 'Machine'),
('Leg Extension', 'Legs', 'Machine'),
('Hip Thrust', 'Legs', 'Barbell'),
('Calf Raise', 'Legs', 'Machine'),
('Seated Calf Raise', 'Legs', 'Machine'),
('Step Up', 'Legs', 'Dumbbell'),
('Sumo Deadlift', 'Legs', 'Barbell'),
-- Arms
('Barbell Curl', 'Arms', 'Barbell'),
('Dumbbell Curl', 'Arms', 'Dumbbell'),
('Hammer Curl', 'Arms', 'Dumbbell'),
('Preacher Curl', 'Arms', 'Barbell'),
('Cable Curl', 'Arms', 'Cable'),
('Concentration Curl', 'Arms', 'Dumbbell'),
('Incline Dumbbell Curl', 'Arms', 'Dumbbell'),
('Tricep Pushdown', 'Arms', 'Cable'),
('Overhead Tricep Extension', 'Arms', 'Cable'),
('Skull Crusher', 'Arms', 'Barbell'),
('Dumbbell Tricep Extension', 'Arms', 'Dumbbell'),
('Close Grip Bench Press', 'Arms', 'Barbell'),
('Tricep Dip', 'Arms', 'Bodyweight'),
('Tricep Kickback', 'Arms', 'Dumbbell'),
-- Core
('Plank', 'Core', 'Bodyweight'),
('Crunch', 'Core', 'Bodyweight'),
('Hanging Leg Raise', 'Core', 'Bodyweight'),
('Cable Crunch', 'Core', 'Cable'),
('Ab Rollout', 'Core', 'Barbell'),
('Russian Twist', 'Core', 'Bodyweight'),
('Woodchop', 'Core', 'Cable'),
('Decline Sit Up', 'Core', 'Bodyweight'),
('Dead Bug', 'Core', 'Bodyweight'),
('Pallof Press', 'Core', 'Cable');