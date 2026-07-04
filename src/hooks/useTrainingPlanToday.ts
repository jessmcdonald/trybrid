import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  startOfWeek,
  endOfWeek,
  addWeeks,
  addDays,
  differenceInCalendarWeeks,
  parseISO,
  isWithinInterval,
  getDay,
  format,
} from "date-fns";

export interface PlannedWorkout {
  discipline: string;
  workoutType: string;
  distanceKm: number;
  durationMin: number;
  dayOfWeek: number;
}

export interface PlannedWorkoutWithStatus extends PlannedWorkout {
  completed: boolean;
}

export type WorkoutDayStatus = "completed" | "missed" | "upcoming" | "today";

export interface DayWorkout extends PlannedWorkout {
  status: WorkoutDayStatus;
}

export interface WeekDay {
  dayIndex: number; // 0=Mon, 6=Sun
  label: string;
  isToday: boolean;
  workouts: DayWorkout[];
}

export interface WeeklyPlanned {
  swim: { km: number; min: number };
  bike: { km: number; min: number };
  run: { km: number; min: number };
  strength: { km: number; min: number };
}

export interface WeeklyActual {
  swim: { km: number; min: number };
  bike: { km: number; min: number };
  run: { km: number; min: number };
  strength: { km: number; min: number };
}

export function useTrainingPlanToday() {
  const { user } = useAuth();

  const { data: raceGoals } = useQuery({
    queryKey: ["goals-race", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("goals")
        .select("*")
        .eq("user_id", user.id)
        .eq("type", "race")
        .eq("status", "active");
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: weeks } = useQuery({
    queryKey: ["training_plan_weeks", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("training_plan_weeks")
        .select("*")
        .order("week_number");
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: schedule } = useQuery({
    queryKey: ["training_plan_schedule", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("training_plan_schedule")
        .select("*");
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: phaseVolumes } = useQuery({
    queryKey: ["training_plan_phase_volumes", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("training_plan_phase_volumes")
        .select("*");
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: sessions } = useQuery({
    queryKey: ["training-plan-triathlon-sessions", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("triathlon_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch race target times for the first active race goal
  const raceGoalId = raceGoals?.[0]?.id;
  const { data: raceTimes } = useQuery({
    queryKey: ["race_times", raceGoalId],
    queryFn: async () => {
      if (!raceGoalId) return [];
      const { data, error } = await supabase
        .from("race_times")
        .select("*")
        .eq("goal_id", raceGoalId)
        .eq("time_type", "target");
      if (error) throw error;
      return data;
    },
    enabled: !!raceGoalId,
  });

  return useMemo(() => {
    const raceGoal = raceGoals?.[0];
    const goalWeeks = weeks?.filter((w) => w.goal_id === raceGoal?.id) ?? [];
    const goalSchedule = schedule?.filter((s) => s.goal_id === raceGoal?.id) ?? [];
    const goalVolumes = phaseVolumes?.filter((v) => v.goal_id === raceGoal?.id) ?? [];

    // Extract race distance from goal description
    const descMatch = raceGoal?.description?.match(/distance:(\w+)/);
    const raceDistance = descMatch ? descMatch[1] : null;

    const raceTargets = raceTimes?.[0] ? {
      swim_seconds: raceTimes[0].swim_seconds,
      bike_seconds: raceTimes[0].bike_seconds,
      run_seconds: raceTimes[0].run_seconds,
    } : null;

    if (!raceGoal?.deadline || goalWeeks.length === 0 || goalSchedule.length === 0) {
      return {
        todaysWorkouts: [] as PlannedWorkoutWithStatus[],
        weekDays: [] as WeekDay[],
        currentPhase: null as string | null,
        currentWeekNumber: null as number | null,
        currentWeekLabel: null as string | null,
        weeklyPlanned: null as WeeklyPlanned | null,
        weeklyActual: null as WeeklyActual | null,
        getPlannedForWeekDate: (_start: Date) => null as WeeklyPlanned | null,
        getPhaseForWeekDate: (_start: Date) => null as string | null,
        hasActivePlan: false,
        raceTargets,
        raceDistance,
      };
    }

    const deadline = parseISO(raceGoal.deadline);
    const totalWeeks = goalWeeks.length;
    const rawStart = addWeeks(deadline, -totalWeeks);
    const planStart = startOfWeek(rawStart, { weekStartsOn: 1 });

    const now = new Date();
    const currentMonday = startOfWeek(now, { weekStartsOn: 1 });
    const weekIdx = differenceInCalendarWeeks(currentMonday, planStart, { weekStartsOn: 1 });
    const currentWeekNumber = weekIdx + 1;

    const currentWeek = goalWeeks.find((w) => w.week_number === currentWeekNumber);
    const currentPhase = currentWeek?.notes?.toLowerCase() ?? null;

    // Get effective schedule for a week number (week-specific overrides > default)
    const getEffectiveScheduleForWeek = (weekNum: number) => {
      const weekSpecific = goalSchedule.filter(s => (s as any).week_number === weekNum);
      const defaults = goalSchedule.filter(s => (s as any).week_number === null || (s as any).week_number === undefined);
      return weekSpecific.length > 0 ? weekSpecific : defaults;
    };

    // Get effective volume for a schedule entry
    const getEffectiveVolume = (weekNum: number, phase: string, discipline: string, workoutType: string) => {
      const weekVol = goalVolumes.find(
        v => (v as any).week_number === weekNum && v.discipline === discipline && v.workout_type === workoutType
      );
      if (weekVol) return weekVol;
      return goalVolumes.find(
        v => ((v as any).week_number === null || (v as any).week_number === undefined) &&
          v.phase.toLowerCase() === phase && v.discipline === discipline && v.workout_type === workoutType
      );
    };

    // Helper: get planned totals for a given week number and phase
    const getPlannedForWeek = (weekNum: number, phase: string | null): WeeklyPlanned | null => {
      if (!phase) return null;
      const effectiveSched = getEffectiveScheduleForWeek(weekNum);
      const result: WeeklyPlanned = {
        swim: { km: 0, min: 0 },
        bike: { km: 0, min: 0 },
        run: { km: 0, min: 0 },
        strength: { km: 0, min: 0 },
      };

      for (const s of effectiveSched) {
        const vol = getEffectiveVolume(weekNum, phase, s.discipline, s.workout_type);
        const disc = s.discipline as keyof WeeklyPlanned;
        if (result[disc]) {
          result[disc].km += vol ? Number(vol.distance_km) : 0;
          result[disc].min += vol ? Number(vol.duration_minutes) : 0;
        }
      }

      return result;
    };

    // Get planned for a specific calendar week start date
    const getPlannedForWeekDate = (weekStartDate: Date): WeeklyPlanned | null => {
      const wIdx = differenceInCalendarWeeks(weekStartDate, planStart, { weekStartsOn: 1 });
      const wNum = wIdx + 1;
      const wk = goalWeeks.find((w) => w.week_number === wNum);
      if (!wk) return null;
      return getPlannedForWeek(wNum, wk.notes?.toLowerCase() ?? null);
    };

    // Get phase label for a specific calendar week start date
    const getPhaseForWeekDate = (weekStartDate: Date): string | null => {
      const wIdx = differenceInCalendarWeeks(weekStartDate, planStart, { weekStartsOn: 1 });
      const wNum = wIdx + 1;
      const wk = goalWeeks.find((w) => w.week_number === wNum);
      return wk?.notes ?? null;
    };

    const weeklyPlanned = getPlannedForWeek(currentWeekNumber, currentPhase);

    // Today's day index (0=Mon, 6=Sun)
    const jsDay = getDay(now); // 0=Sun, 1=Mon...
    const todayIdx = jsDay === 0 ? 6 : jsDay - 1;

    const effectiveCurrentSchedule = getEffectiveScheduleForWeek(currentWeekNumber);

    const todaysWorkouts: PlannedWorkout[] = effectiveCurrentSchedule
      .filter((s) => s.day_of_week === todayIdx)
      .map((s) => {
        const vol = getEffectiveVolume(currentWeekNumber, currentPhase ?? "", s.discipline, s.workout_type);
        return {
          discipline: s.discipline,
          workoutType: s.workout_type,
          distanceKm: vol ? Number(vol.distance_km) : 0,
          durationMin: vol ? Number(vol.duration_minutes) : 0,
          dayOfWeek: s.day_of_week,
        };
      });

    // This week's actual totals
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

    const weeklyActual: WeeklyActual = { swim: { km: 0, min: 0 }, bike: { km: 0, min: 0 }, run: { km: 0, min: 0 }, strength: { km: 0, min: 0 } };
    sessions?.forEach((s) => {
      const d = parseISO(s.date);
      if (isWithinInterval(d, { start: weekStart, end: weekEnd })) {
        const disc = s.discipline as keyof WeeklyActual;
        if (weeklyActual[disc]) {
          weeklyActual[disc].km += Number(s.distance_km);
          weeklyActual[disc].min += Number(s.duration_minutes);
        }
      }
    });

    // Check if today's workout types are already logged today
    const todayStr = now.toISOString().slice(0, 10);
    const todaysSessions = sessions?.filter((s) => s.date === todayStr) ?? [];

    const todaysWorkoutsWithStatus = todaysWorkouts.map((w) => {
      const logged = todaysSessions.find(
        (s) => s.discipline === w.discipline && s.workout_type === w.workoutType
      );
      return { ...w, completed: !!logged };
    });

    // Build full week view (Mon-Sun)
    const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekDays: WeekDay[] = DAY_LABELS.map((label, dayIdx) => {
      const dayDate = addDays(weekStart, dayIdx);
      const dayStr = format(dayDate, "yyyy-MM-dd");
      const isToday = dayIdx === todayIdx;
      const isPast = dayIdx < todayIdx;

      const daySessions = sessions?.filter((s) => s.date === dayStr) ?? [];

      const dayWorkouts: DayWorkout[] = effectiveCurrentSchedule
        .filter((s) => s.day_of_week === dayIdx)
        .map((s) => {
          const vol = getEffectiveVolume(currentWeekNumber, currentPhase ?? "", s.discipline, s.workout_type);
          const logged = daySessions.find(
            (sess) => sess.discipline === s.discipline && sess.workout_type === s.workout_type
          );
          let status: WorkoutDayStatus;
          if (logged) {
            status = "completed";
          } else if (isToday) {
            status = "today";
          } else if (isPast) {
            status = "missed";
          } else {
            status = "upcoming";
          }
          return {
            discipline: s.discipline,
            workoutType: s.workout_type,
            distanceKm: vol ? Number(vol.distance_km) : 0,
            durationMin: vol ? Number(vol.duration_minutes) : 0,
            dayOfWeek: s.day_of_week,
            status,
          };
        });

      return { dayIndex: dayIdx, label, isToday, workouts: dayWorkouts };
    });

    const currentWeekLabel = currentWeek?.label ?? null;

    return {
      todaysWorkouts: todaysWorkoutsWithStatus,
      weekDays,
      currentPhase,
      currentWeekNumber,
      currentWeekLabel,
      weeklyPlanned,
      weeklyActual,
      getPlannedForWeekDate,
      getPhaseForWeekDate,
      hasActivePlan: true,
      raceTargets,
      raceDistance,
    };
  }, [raceGoals, weeks, schedule, phaseVolumes, sessions, raceTimes]);
}
