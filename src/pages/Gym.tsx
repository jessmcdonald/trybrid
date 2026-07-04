import { useState } from "react";
import { motion } from "framer-motion";
import { Dumbbell, Calendar, Loader2, Target, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import NewWorkoutDialog from "@/components/NewWorkoutDialog";
import ManageTemplatesDialog from "@/components/ManageTemplatesDialog";
import CreateGoalDialog from "@/components/CreateGoalDialog";
import GoalsList from "@/components/GoalsList";
import EditWorkoutDialog from "@/components/EditWorkoutDialog";
import { useGoalsWithProgress } from "@/hooks/useGoalsWithProgress";

const GYM_METRICS = ["bench_press_kg", "squat_kg", "deadlift_kg", "workout_count_week", "custom"];

interface WorkoutWithExercises {
  id: string;
  name: string;
  date: string;
  workout_type: string | null;
  notes: string | null;
  exercises: { id: string; name: string; sets: number; reps: number; weight_kg: number; grip?: string | null }[];
}

function buildSummary(exercises?: WorkoutWithExercises["exercises"]): string {
  if (!exercises || exercises.length === 0) return "";
  const names = new Set(exercises.map((e) => e.name));
  const totalSets = exercises.length;
  if (names.size === 0) return "";
  const exerciseNames = Array.from(names).slice(0, 3).join(", ");
  const more = names.size > 3 ? ` +${names.size - 3} more` : "";
  return `${exerciseNames}${more} · ${totalSets} sets`;
}

const Gym = () => {
  const { user } = useAuth();
  const { goals } = useGoalsWithProgress();
  const [editWorkout, setEditWorkout] = useState<WorkoutWithExercises | null>(null);

  const gymGoals = goals.filter(
    (g) => g.type === "target" && g.status === "active" && GYM_METRICS.includes(g.metric ?? "")
  );

  const { data: workouts, isLoading } = useQuery({
    queryKey: ["workouts", user?.id],
    queryFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const { data, error } = await supabase
        .from("workouts")
        .select("*, exercises(*)")
        .eq("user_id", user.id)
        .order("date", { ascending: false });
      if (error) throw error;
      return (data as any[]).map((w) => ({
        ...w,
        exercises: w.exercises ?? [],
      })) as WorkoutWithExercises[];
    },
    enabled: !!user,
  });

  return (
    <div className="p-6 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-5xl md:text-6xl text-foreground">Gym</h1>
          <p className="text-muted-foreground mt-2 font-medium">Track your strength training</p>
        </div>
        <div className="flex gap-2">
          <ManageTemplatesDialog />
          <NewWorkoutDialog />
        </div>
      </motion.div>

      {/* Gym Goals */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.3 }}
        className="space-y-3"
      >
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Goals</h2>
        </div>
        <GoalsList
          goals={gymGoals}
          emptyMessage="Set a gym goal to track your progress"
          addAction={
            <CreateGoalDialog
              context="gym"
              trigger={
                <button className="text-xs text-muted-foreground hover:text-primary font-medium flex items-center gap-1 transition-colors">
                  <Plus className="h-3 w-3" />
                  Add goal
                </button>
              }
            />
          }
        />
      </motion.div>

      {/* Workouts */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
          <Dumbbell className="h-4 w-4 text-primary" />
          Workouts
        </h2>
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>
        ) : !workouts?.length ? (
          <div className="bg-card border border-border rounded-lg p-12 flex flex-col items-center justify-center gap-4">
            <Dumbbell className="h-12 w-12 text-primary/50" />
            <p className="text-muted-foreground text-center">No workouts yet. Start logging!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {workouts.map((workout, i) => {
              const summary = buildSummary(workout.exercises);
              return (
                <motion.div
                  key={workout.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                  onClick={() => setEditWorkout(workout)}
                  className="bg-card border border-border rounded-lg p-4 flex items-center gap-4 hover:border-primary/40 transition-colors cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Dumbbell className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-foreground font-semibold truncate">{workout.name}</p>
                      {workout.workout_type && (
                        <span className="text-[10px] font-medium text-fuchsia-400 capitalize px-1.5 py-0.5 bg-fuchsia-400/10 rounded-full border border-fuchsia-400/20 shrink-0">
                          {workout.workout_type}
                        </span>
                      )}
                    </div>
                    {summary && (
                      <p className="text-muted-foreground text-sm truncate">{summary}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground text-sm shrink-0">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{format(new Date(workout.date + "T12:00:00"), "MMM d, yyyy")}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      <EditWorkoutDialog
        workout={editWorkout}
        open={!!editWorkout}
        onOpenChange={(v) => { if (!v) setEditWorkout(null); }}
      />
    </div>
  );
};

export default Gym;
