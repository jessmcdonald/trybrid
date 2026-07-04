import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useGoalsWithProgress } from "@/hooks/useGoalsWithProgress";
import {
  addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, eachWeekOfInterval, format, isSameMonth, isSameDay,
  isToday, parseISO, addWeeks, isWithinInterval,
} from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Waves, Bike, PersonStanding, Dumbbell } from "lucide-react";


const DISC_ICONS: Record<string, typeof Waves> = {
  swim: Waves, bike: Bike, run: PersonStanding, strength: Dumbbell,
};
const DISC_SOLID: Record<string, string> = {
  swim: "bg-cyan-400 text-cyan-950",
  bike: "bg-amber-400 text-amber-950",
  run: "bg-violet-400 text-violet-950",
  strength: "bg-fuchsia-400 text-fuchsia-950",
};
const DISC_OUTLINE: Record<string, string> = {
  swim: "border-cyan-400/60 text-cyan-400",
  bike: "border-amber-400/60 text-amber-400",
  run: "border-violet-400/60 text-violet-400",
  strength: "border-fuchsia-400/60 text-fuchsia-400",
};

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface PlannedItem {
  discipline: string;
  workoutType: string;
  distanceKm: number;
  durationMin: number;
  isOptional: boolean;
}

interface LoggedItem {
  discipline: string;
  distanceKm: number;
  durationMin: number;
  workoutType: string | null;
}

function formatHm(mins: number) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return h > 0 ? `${h}h${m > 0 ? m + "m" : ""}` : `${m}m`;
}

const Calendar = () => {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const { goals } = useGoalsWithProgress();

  // Fetch triathlon sessions
  const { data: triSessions } = useQuery({
    queryKey: ["cal-tri-sessions", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("triathlon_sessions")
        .select("id, date, discipline, distance_km, duration_minutes, workout_type")
        .eq("user_id", user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch gym workouts
  const { data: workouts } = useQuery({
    queryKey: ["cal-workouts", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("workouts")
        .select("id, date, name, workout_type")
        .eq("user_id", user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Build planned map from race goals with training plans
  const plannedMap = useMemo(() => {
    const map = new Map<string, PlannedItem[]>();
    if (!goals) return map;

    for (const goal of goals) {
      if (goal.type !== "race" || !goal.deadline || !goal.trainingWeeks?.length) continue;
      const deadlineDate = parseISO(goal.deadline);
      const totalWeeks = goal.trainingWeeks.length;
      const planStart = startOfWeek(addWeeks(deadlineDate, -totalWeeks), { weekStartsOn: 1 });

      const schedule = goal.schedule ?? [];
      const phaseVolumes = goal.phaseVolumes ?? [];

      for (const week of goal.trainingWeeks) {
        const weekStart = addWeeks(planStart, week.week_number - 1);
        const phase = (week.notes || "").toLowerCase();

        // Get effective schedule
        const weekSpecific = schedule.filter(s => s.week_number === week.week_number);
        const defaults = schedule.filter(s => s.week_number === null || s.week_number === undefined);
        const effectiveSchedule = weekSpecific.length > 0 ? weekSpecific : defaults;

        for (const s of effectiveSchedule) {
          const weekVol = phaseVolumes.find(
            v => v.week_number === week.week_number && v.discipline === s.discipline && v.workout_type === s.workout_type
          );
          const defaultVol = phaseVolumes.find(
            v => (v.week_number === null || v.week_number === undefined) &&
              v.phase.toLowerCase() === phase &&
              v.discipline === s.discipline && v.workout_type === s.workout_type
          );
          const vol = weekVol || defaultVol;

          // Calculate the actual date for this workout
          const dayDate = new Date(weekStart);
          dayDate.setDate(dayDate.getDate() + s.day_of_week);
          const key = format(dayDate, "yyyy-MM-dd");

          if (!map.has(key)) map.set(key, []);
          map.get(key)!.push({
            discipline: s.discipline,
            workoutType: s.workout_type,
            distanceKm: vol ? Number(vol.distance_km) : 0,
            durationMin: vol ? Number(vol.duration_minutes) : 0,
            isOptional: s.is_optional,
          });
        }
      }
    }
    return map;
  }, [goals]);

  // Build logged map
  const loggedMap = useMemo(() => {
    const map = new Map<string, LoggedItem[]>();
    for (const s of triSessions ?? []) {
      const key = s.date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({
        discipline: s.discipline,
        distanceKm: Number(s.distance_km),
        durationMin: Number(s.duration_minutes),
        workoutType: s.workout_type,
      });
    }
    for (const w of workouts ?? []) {
      const key = w.date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({
        discipline: "strength",
        distanceKm: 0,
        durationMin: 60,
        workoutType: w.workout_type ?? "Strength",
      });
    }
    return map;
  }, [triSessions, workouts]);

  // Calendar grid
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const allDays = eachDayOfInterval({ start: calStart, end: calEnd });
  const weekStarts = eachWeekOfInterval({ start: calStart, end: calEnd }, { weekStartsOn: 1 });

  // Phase badge map (week start date -> label)
  const phaseBadgeMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!goals) return map;
    for (const goal of goals) {
      if (goal.type !== "race" || !goal.deadline || !goal.trainingWeeks?.length) continue;
      const deadlineDate = parseISO(goal.deadline);
      const totalWeeks = goal.trainingWeeks.length;
      const planStart = startOfWeek(addWeeks(deadlineDate, -totalWeeks), { weekStartsOn: 1 });
      for (const week of goal.trainingWeeks) {
        const ws = addWeeks(planStart, week.week_number - 1);
        const label = week.label;
        if (label) map.set(format(ws, "yyyy-MM-dd"), label);
      }
    }
    return map;
  }, [goals]);

  // Week summary computation
  const getWeekSummary = (weekStartDate: Date) => {
    const we = endOfWeek(weekStartDate, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: weekStartDate, end: we });
    const planned: Record<string, { km: number; min: number; count: number }> = {};
    const actual: Record<string, { km: number; min: number; count: number }> = {};

    for (const d of ["swim", "bike", "run", "strength"]) {
      planned[d] = { km: 0, min: 0, count: 0 };
      actual[d] = { km: 0, min: 0, count: 0 };
    }

    for (const day of days) {
      const key = format(day, "yyyy-MM-dd");
      for (const p of plannedMap.get(key) ?? []) {
        const d = planned[p.discipline] ?? { km: 0, min: 0, count: 0 };
        d.km += p.distanceKm; d.min += p.durationMin; d.count++;
        planned[p.discipline] = d;
      }
      for (const l of loggedMap.get(key) ?? []) {
        const d = actual[l.discipline] ?? { km: 0, min: 0, count: 0 };
        d.km += l.distanceKm; d.min += l.durationMin; d.count++;
        actual[l.discipline] = d;
      }
    }

    return { planned, actual };
  };

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl font-display tracking-wider uppercase text-foreground">
          Calendar
        </h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(m => subMonths(m, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date())}>
            Today
          </Button>
          <span className="text-lg font-semibold text-foreground min-w-[160px] text-center">
            {format(currentMonth, "MMMM yyyy")}
          </span>
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(m => addMonths(m, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-cyan-400 inline-block" /> Swim</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-400 inline-block" /> Bike</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-violet-400 inline-block" /> Run</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-fuchsia-400 inline-block" /> Strength</span>
        <span className="ml-2 border border-dashed border-muted-foreground/50 rounded px-2 py-0.5">Planned</span>
        <span className="ml-1 bg-muted rounded px-2 py-0.5">Logged</span>
      </div>

      {/* Grid */}
      <div className="border border-border rounded-lg overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-[repeat(7,1fr)_180px] bg-muted/50">
          {DAY_LABELS.map(d => (
            <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-2 border-r border-border last:border-r-0">
              {d}
            </div>
          ))}
          <div className="text-center text-xs font-semibold text-muted-foreground py-2">Week Summary</div>
        </div>

        {/* Week rows */}
        {weekStarts.map((weekStart) => {
          const weekDays = eachDayOfInterval({
            start: weekStart,
            end: endOfWeek(weekStart, { weekStartsOn: 1 }),
          });
          const summary = getWeekSummary(weekStart);
          const phaseLabel = phaseBadgeMap.get(format(weekStart, "yyyy-MM-dd"));

          return (
            <div key={weekStart.toISOString()} className="grid grid-cols-[repeat(7,1fr)_180px] border-t border-border">
              {weekDays.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const planned = plannedMap.get(key) ?? [];
                const logged = loggedMap.get(key) ?? [];
                const inMonth = isSameMonth(day, currentMonth);
                const today = isToday(day);

                return (
                  <div
                    key={key}
                    className={`min-h-[100px] border-r border-border p-1.5 ${
                      !inMonth ? "bg-muted/30 opacity-50" : ""
                    } ${today ? "ring-1 ring-inset ring-primary" : ""}`}
                  >
                    <div className={`text-xs font-medium mb-1 ${today ? "text-primary font-bold" : "text-muted-foreground"}`}>
                      {format(day, "d")}
                    </div>
                    <div className="space-y-0.5">
                      {/* Planned workouts - outlined/dashed */}
                      {planned.map((p, i) => {
                        const Icon = DISC_ICONS[p.discipline];
                        return (
                          <div
                            key={`p-${i}`}
                            className={`flex items-center gap-1 rounded border border-dashed px-1 py-0.5 text-[10px] leading-tight ${DISC_OUTLINE[p.discipline] ?? ""} ${p.isOptional ? "opacity-50" : ""}`}
                          >
                            {Icon && <Icon className="h-3 w-3 shrink-0" />}
                            <span className="truncate">
                              {p.workoutType}
                              {p.distanceKm > 0 ? ` ${p.distanceKm}km` : ""}
                            </span>
                          </div>
                        );
                      })}
                      {/* Logged sessions - solid */}
                      {logged.map((l, i) => {
                        const Icon = DISC_ICONS[l.discipline];
                        return (
                          <div
                            key={`l-${i}`}
                            className={`flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight ${DISC_SOLID[l.discipline] ?? "bg-muted text-foreground"}`}
                          >
                            {Icon && <Icon className="h-3 w-3 shrink-0" />}
                            <span className="truncate">
                              {l.workoutType ?? l.discipline}
                              {l.distanceKm > 0 ? ` ${l.distanceKm}km` : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Week summary sidebar */}
              <div className="p-2 space-y-1 text-[10px]">
                {phaseLabel && (
                  <div className="mb-1">
                    <Badge variant="outline" className="text-[10px] capitalize">{phaseLabel}</Badge>
                  </div>
                )}
                {(["swim", "bike", "run", "strength"] as const).map((disc) => {
                  const p = summary.planned[disc];
                  const a = summary.actual[disc];
                  if (p.count === 0 && a.count === 0) return null;
                  const Icon = DISC_ICONS[disc];
                  return (
                    <div key={disc} className="flex items-center gap-1">
                      {Icon && <Icon className="h-3 w-3 text-muted-foreground shrink-0" />}
                      <div className="flex-1 min-w-0">
                        {disc !== "strength" ? (
                          <span>
                            <span className="text-muted-foreground">{p.km > 0 ? `${Math.round(p.km * 10) / 10}km` : ""}</span>
                            {p.km > 0 && a.km > 0 && " → "}
                            {a.km > 0 && <span className="text-foreground font-medium">{Math.round(a.km * 10) / 10}km</span>}
                          </span>
                        ) : (
                          <span>
                            <span className="text-muted-foreground">{p.count > 0 ? `${p.count}×` : ""}</span>
                            {p.count > 0 && a.count > 0 && " → "}
                            {a.count > 0 && <span className="text-foreground font-medium">{a.count}×</span>}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Calendar;
