import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  startOfWeek,
  endOfWeek,
  parseISO,
  isWithinInterval,
} from "date-fns";
import type { Database } from "@/integrations/supabase/types";

type GoalMetric = Database["public"]["Enums"]["goal_metric"];

interface GoalRow {
  id: string;
  type: "target" | "training_plan" | "race";
  name: string;
  description: string | null;
  status: string;
  metric: GoalMetric | null;
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  deadline: string | null;
}

interface MilestoneRow {
  id: string;
  goal_id: string;
  week_number: number;
  title: string;
  completed: boolean;
}

export interface TrainingWeekRow {
  id: string;
  goal_id: string;
  week_number: number;
  swim_km: number;
  bike_km: number;
  run_km: number;
  notes: string | null;
  label: string | null;
}

export interface ScheduleRow {
  id: string;
  goal_id: string;
  day_of_week: number;
  discipline: string;
  workout_type: string;
  week_number: number | null;
  is_optional: boolean;
}

export interface PhaseVolumeRow {
  id: string;
  goal_id: string;
  phase: string;
  discipline: string;
  workout_type: string;
  distance_km: number;
  duration_minutes: number;
  week_number: number | null;
}

export interface TriSessionRow {
  id: string;
  date: string;
  discipline: string;
  distance_km: number;
  duration_minutes: number;
  workout_type: string | null;
}

export interface GoalWithProgress {
  id: string;
  name: string;
  type: "target" | "training_plan" | "race";
  description: string | null;
  status: string;
  metric: GoalMetric | null;
  unit: string | null;
  deadline: string | null;
  targetValue: number;
  currentValue: number;
  progress: number; // 0-100
  milestones?: MilestoneRow[];
  trainingWeeks?: TrainingWeekRow[];
  schedule?: ScheduleRow[];
  phaseVolumes?: PhaseVolumeRow[];
}

export function useGoalsWithProgress() {
  const { user } = useAuth();

  const { data: goals, isLoading: goalsLoading } = useQuery({
    queryKey: ["goals", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("goals")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as GoalRow[];
    },
    enabled: !!user,
  });

  const { data: milestones } = useQuery({
    queryKey: ["milestones", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("milestones")
        .select("*")
        .order("week_number");
      if (error) throw error;
      return data as MilestoneRow[];
    },
    enabled: !!user,
  });

  const { data: trainingWeeks } = useQuery({
    queryKey: ["training_plan_weeks", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("training_plan_weeks")
        .select("*")
        .order("week_number");
      if (error) throw error;
      return data as TrainingWeekRow[];
    },
    enabled: !!user,
  });

  const { data: scheduleData } = useQuery({
    queryKey: ["training_plan_schedule", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("training_plan_schedule")
        .select("*");
      if (error) throw error;
      return data as ScheduleRow[];
    },
    enabled: !!user,
  });

  const { data: phaseVolumesData } = useQuery({
    queryKey: ["training_plan_phase_volumes", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("training_plan_phase_volumes")
        .select("*");
      if (error) throw error;
      return data as PhaseVolumeRow[];
    },
    enabled: !!user,
  });

  // Triathlon sessions for auto-calc
  const { data: triSessions } = useQuery({
    queryKey: ["triathlon-sessions-progress", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("triathlon_sessions")
        .select("id, date, discipline, distance_km, duration_minutes, workout_type")
        .eq("user_id", user.id);
      if (error) throw error;
      return data as TriSessionRow[];
    },
    enabled: !!user,
  });

  // Workouts for auto-calc
  const { data: workouts } = useQuery({
    queryKey: ["workouts", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("workouts")
        .select("id, date, workout_type")
        .eq("user_id", user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Exercises for max weight calc
  const { data: exercises } = useQuery({
    queryKey: ["all-exercises", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("exercises")
        .select("name, weight_kg, workout_id, workouts!inner(user_id)")
        .eq("workouts.user_id", user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const goalsWithProgress = useMemo((): GoalWithProgress[] => {
    if (!goals) return [];

    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

    return goals.map((goal) => {
      const goalMilestones = milestones?.filter((m) => m.goal_id === goal.id);
      const goalTrainingWeeks = trainingWeeks?.filter((w) => w.goal_id === goal.id);
      const goalSchedule = scheduleData?.filter((s) => s.goal_id === goal.id);
      const goalPhaseVolumes = phaseVolumesData?.filter((v) => v.goal_id === goal.id);

      if (goal.type === "training_plan") {
        const total = goalMilestones?.length ?? 0;
        const done = goalMilestones?.filter((m) => m.completed).length ?? 0;
        return {
          id: goal.id,
          name: goal.name,
          type: goal.type,
          description: goal.description,
          status: goal.status,
          metric: null,
          unit: null,
          deadline: null,
          targetValue: total,
          currentValue: done,
          progress: total > 0 ? Math.round((done / total) * 100) : 0,
          milestones: goalMilestones,
        };
      }

      if (goal.type === "race") {
        const totalWeeks = goalTrainingWeeks?.length ?? 0;
        return {
          id: goal.id,
          name: goal.name,
          type: goal.type,
          description: goal.description,
          status: goal.status,
          metric: null,
          unit: null,
          deadline: goal.deadline,
          targetValue: totalWeeks,
          currentValue: totalWeeks,
          progress: 0,
          trainingWeeks: goalTrainingWeeks,
          schedule: goalSchedule,
          phaseVolumes: goalPhaseVolumes,
        };
      }

      // Target goal: auto-calculate current value
      let current = 0;
      const metric = goal.metric;

      if (metric && triSessions) {
        const disciplineMap: Record<string, string> = {
          run_km_week: "run",
          bike_km_week: "bike",
          swim_km_week: "swim",
          run_km_total: "run",
          bike_km_total: "bike",
          swim_km_total: "swim",
        };

        const disc = disciplineMap[metric];
        if (disc) {
          const isWeekly = metric.includes("_week");
          const filtered = triSessions.filter((s) => {
            if (s.discipline !== disc) return false;
            if (isWeekly) {
              return isWithinInterval(parseISO(s.date), {
                start: weekStart,
                end: weekEnd,
              });
            }
            return true;
          });
          current = filtered.reduce(
            (sum, s) => sum + Number(s.distance_km),
            0
          );
        }
      }

      if (metric === "workout_count_week" && workouts) {
        current = workouts.filter((w) =>
          isWithinInterval(parseISO(w.date), {
            start: weekStart,
            end: weekEnd,
          })
        ).length;
      }

      if (exercises) {
        const liftMap: Record<string, string[]> = {
          bench_press_kg: ["bench press", "dumbbell bench press"],
          squat_kg: ["squat", "front squat"],
          deadlift_kg: ["deadlift", "sumo deadlift"],
        };
        const names = metric ? liftMap[metric] : undefined;
        if (names) {
          const maxWeight = exercises
            .filter((e) =>
              names.some((n) => e.name.toLowerCase().includes(n))
            )
            .reduce(
              (max, e) => Math.max(max, Number(e.weight_kg)),
              0
            );
          current = maxWeight;
        }
      }

      if (metric === "custom") {
        current = Number(goal.current_value) || 0;
      }

      const tv = Number(goal.target_value) || 1;
      const progress = Math.min(100, Math.round((current / tv) * 100));

      return {
        id: goal.id,
        name: goal.name,
        type: goal.type,
        description: goal.description,
        status: goal.status,
        metric: goal.metric,
        unit: goal.unit,
        deadline: goal.deadline,
        targetValue: tv,
        currentValue: Math.round(current * 100) / 100,
        progress,
        milestones: goalMilestones,
      };
    });
  }, [goals, milestones, trainingWeeks, scheduleData, phaseVolumesData, triSessions, workouts, exercises]);

  // Merge gym workouts as strength sessions for execution scoring
  const allSessions: TriSessionRow[] = useMemo(() => {
    const tri = triSessions ?? [];
    const gymAsSessions: TriSessionRow[] = (workouts ?? []).map((w) => ({
      id: w.id,
      date: w.date,
      discipline: "strength" as any,
      distance_km: 0,
      duration_minutes: 60, // default strength duration
      workout_type: w.workout_type ?? "Strength",
    }));
    return [...tri, ...gymAsSessions];
  }, [triSessions, workouts]);

  return { goals: goalsWithProgress, isLoading: goalsLoading, triSessions: allSessions };
}
