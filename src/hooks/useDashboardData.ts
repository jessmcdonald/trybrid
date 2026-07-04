import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  parseISO,
  isWithinInterval,
  format,
} from "date-fns";

export type TimeRange = "week" | "month";

interface TriSession {
  id: string;
  date: string;
  discipline: "swim" | "bike" | "run";
  distance_km: number;
  duration_minutes: number;
  notes: string | null;
}

interface Workout {
  id: string;
  date: string;
  name: string;
  notes: string | null;
}

interface Exercise {
  name: string;
  weight_kg: number;
  sets: number;
  reps: number;
  workout_id: string;
}

export interface DashboardData {
  swimKm: number;
  bikeKm: number;
  runKm: number;
  gymSessions: number;
  prs: { exercise: string; weight: number }[];
  recentActivity: ActivityItem[];
  isLoading: boolean;
}

export interface ActivityItem {
  id: string;
  type: "workout" | "triathlon";
  title: string;
  subtitle: string;
  date: string;
}

export function useDashboardData(range: TimeRange) {
  const { user } = useAuth();
  const now = new Date();

  const interval = useMemo(() => {
    if (range === "week") {
      return {
        start: startOfWeek(now, { weekStartsOn: 1 }),
        end: endOfWeek(now, { weekStartsOn: 1 }),
      };
    }
    return { start: startOfMonth(now), end: endOfMonth(now) };
  }, [range]);

  const { data: triSessions, isLoading: triLoading } = useQuery({
    queryKey: ["dashboard-tri", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("triathlon_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false });
      if (error) throw error;
      return data as TriSession[];
    },
    enabled: !!user,
  });

  const { data: workouts, isLoading: wLoading } = useQuery({
    queryKey: ["dashboard-workouts", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("workouts")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false });
      if (error) throw error;
      return data as Workout[];
    },
    enabled: !!user,
  });

  const { data: exercises } = useQuery({
    queryKey: ["dashboard-exercises", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("exercises")
        .select("name, weight_kg, sets, reps, workout_id, workouts!inner(user_id)")
        .eq("workouts.user_id", user.id);
      if (error) throw error;
      return data as (Exercise & { workouts: { user_id: string } })[];
    },
    enabled: !!user,
  });

  return useMemo((): DashboardData => {
    const inRange = (dateStr: string) => {
      try {
        return isWithinInterval(parseISO(dateStr), interval);
      } catch {
        return false;
      }
    };

    const filteredTri = (triSessions ?? []).filter((s) => inRange(s.date));
    const filteredWorkouts = (workouts ?? []).filter((w) => inRange(w.date));

    const swimKm = filteredTri
      .filter((s) => s.discipline === "swim")
      .reduce((sum, s) => sum + Number(s.distance_km), 0);
    const bikeKm = filteredTri
      .filter((s) => s.discipline === "bike")
      .reduce((sum, s) => sum + Number(s.distance_km), 0);
    const runKm = filteredTri
      .filter((s) => s.discipline === "run")
      .reduce((sum, s) => sum + Number(s.distance_km), 0);

    // PRs: find exercises in current period workouts with highest weight
    const periodWorkoutIds = new Set(filteredWorkouts.map((w) => w.id));
    const periodExercises = (exercises ?? []).filter((e) =>
      periodWorkoutIds.has(e.workout_id)
    );
    const allExercises = exercises ?? [];

    const prMap = new Map<string, number>();
    for (const e of periodExercises) {
      const name = e.name.toLowerCase();
      const w = Number(e.weight_kg);
      if (w <= 0) continue;
      // Check if this is an all-time PR
      const allTimeMax = allExercises
        .filter((ex) => ex.name.toLowerCase() === name)
        .reduce((max, ex) => Math.max(max, Number(ex.weight_kg)), 0);
      if (w >= allTimeMax && w > 0) {
        const existing = prMap.get(e.name) ?? 0;
        if (w > existing) prMap.set(e.name, w);
      }
    }
    const prs = Array.from(prMap.entries()).map(([exercise, weight]) => ({
      exercise,
      weight,
    }));

    // Recent activity (last 10 items)
    const triActivity: ActivityItem[] = (triSessions ?? [])
      .slice(0, 20)
      .map((s) => ({
        id: s.id,
        type: "triathlon" as const,
        title: `${s.discipline.charAt(0).toUpperCase() + s.discipline.slice(1)}`,
        subtitle: `${Number(s.distance_km).toFixed(1)} km · ${Number(s.duration_minutes)} min`,
        date: s.date,
      }));

    const workoutActivity: ActivityItem[] = (workouts ?? [])
      .slice(0, 20)
      .map((w) => ({
        id: w.id,
        type: "workout" as const,
        title: w.name,
        subtitle: "Gym session",
        date: w.date,
      }));

    const recentActivity = [...triActivity, ...workoutActivity]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);

    return {
      swimKm: Math.round(swimKm * 10) / 10,
      bikeKm: Math.round(bikeKm * 10) / 10,
      runKm: Math.round(runKm * 10) / 10,
      gymSessions: filteredWorkouts.length,
      prs,
      recentActivity,
      isLoading: triLoading || wLoading,
    };
  }, [triSessions, workouts, exercises, interval, triLoading, wLoading]);
}
