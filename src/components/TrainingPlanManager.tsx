import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Waves, Bike, PersonStanding, Dumbbell, Check, Loader2, X } from "lucide-react";
import { addWeeks, startOfWeek, endOfWeek, parseISO, isWithinInterval, isBefore, format } from "date-fns";
import { DAYS, WORKOUT_TYPES } from "@/components/build-plan/constants";
import { calcPace, minutesToHms, hmsToMinutes, formatDuration } from "@/lib/pace";
import type { TrainingWeekRow, ScheduleRow, PhaseVolumeRow, TriSessionRow } from "@/hooks/useGoalsWithProgress";
import WeekLabelBadge from "@/components/WeekLabelBadge";
import WeekPhaseBadge from "@/components/WeekPhaseBadge";
import { calculateWeekScore, type WeekExecutionScore, type PlannedWorkout } from "@/lib/execution-score";
import ExecutionScoreModal from "@/components/ExecutionScoreModal";

interface TrainingPlanManagerProps {
  goalId: string;
  weeks: TrainingWeekRow[];
  schedule?: ScheduleRow[];
  phaseVolumes?: PhaseVolumeRow[];
  deadline?: string | null;
  triSessions?: TriSessionRow[];
}

const DISC_ICONS: Record<string, typeof Waves> = {
  swim: Waves,
  bike: Bike,
  run: PersonStanding,
  strength: Dumbbell,
};

const DISC_COLORS: Record<string, string> = {
  swim: "text-cyan-400",
  bike: "text-amber-400",
  run: "text-violet-400",
  strength: "text-fuchsia-400",
};

const DISC_BG: Record<string, string> = {
  swim: "bg-cyan-400/10",
  bike: "bg-amber-400/10",
  run: "bg-violet-400/10",
  strength: "bg-fuchsia-400/10",
};

const ALL_DISCIPLINES = ["swim", "bike", "run", "strength"] as const;

interface EditingEntry {
  id: string; // local id for keying
  day: number;
  discipline: string;
  workoutType: string;
  distanceKm: string;
  durationHms: string;
  isOptional: boolean;
  // tracking original DB ids for updates
  scheduleId: string | null;
  volumeId: string | null;
  isNew: boolean;
}

let entryIdCounter = 0;
function nextEntryId() {
  return `entry-${++entryIdCounter}`;
}

const TrainingPlanManager = ({
  goalId,
  weeks,
  schedule = [],
  phaseVolumes = [],
  deadline,
  triSessions = [],
}: TrainingPlanManagerProps) => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [weekNumber, setWeekNumber] = useState(
    (weeks.length > 0 ? Math.max(...weeks.map((w) => w.week_number)) + 1 : 1).toString()
  );
  const [swimKm, setSwimKm] = useState("");
  const [bikeKm, setBikeKm] = useState("");
  const [runKm, setRunKm] = useState("");

  // Edit state
  const [editingWeek, setEditingWeek] = useState<{ weekNumber: number; phase: string } | null>(null);
  const [editEntries, setEditEntries] = useState<EditingEntry[]>([]);
  const [showScopeDialog, setShowScopeDialog] = useState(false);
  const [scoreModalWeek, setScoreModalWeek] = useState<{ weekNumber: number; score: WeekExecutionScore; weekStartDate: Date } | null>(null);

  const planStartDate = useMemo(() => {
    if (!deadline || weeks.length === 0) return null;
    const deadlineDate = parseISO(deadline);
    const totalWeeks = weeks.length;
    const rawStart = addWeeks(deadlineDate, -totalWeeks);
    return startOfWeek(rawStart, { weekStartsOn: 1 });
  }, [deadline, weeks.length]);

  // Get effective schedule for a specific week number (week-specific overrides > default)
  const getEffectiveSchedule = (weekNum: number, phase: string) => {
    const weekSpecific = schedule.filter(s => s.week_number === weekNum);
    const defaults = schedule.filter(s => s.week_number === null || s.week_number === undefined);
    const effectiveSchedule = weekSpecific.length > 0 ? weekSpecific : defaults;

    return effectiveSchedule.map((s) => {
      // Find week-specific volume first, then default
      const weekVol = phaseVolumes.find(
        v => v.week_number === weekNum && v.discipline === s.discipline && v.workout_type === s.workout_type
      );
      const defaultVol = phaseVolumes.find(
        v => (v.week_number === null || v.week_number === undefined) &&
          v.phase.toLowerCase() === phase &&
          v.discipline === s.discipline &&
          v.workout_type === s.workout_type
      );
      const vol = weekVol || defaultVol;
      return { schedule: s, volume: vol };
    });
  };

  const enrichedWeeks = useMemo(() => {
    const sortedWeeks = [...weeks].sort((a, b) => a.week_number - b.week_number);

    return sortedWeeks.map((week) => {
      const phase = (week.notes || "").toLowerCase();
      const effective = getEffectiveSchedule(week.week_number, phase);

      const dayWorkouts = DAYS.map((label, dayIdx) => {
        const dayItems = effective.filter((e) => e.schedule.day_of_week === dayIdx);
        const workouts = dayItems.map((item) => ({
          discipline: item.schedule.discipline,
          type: item.schedule.workout_type,
          distanceKm: item.volume ? Number(item.volume.distance_km) : 0,
          durationMin: item.volume ? Number(item.volume.duration_minutes) : 0,
          isOptional: (item.schedule as any).is_optional === true,
        }));
        return { label, dayIdx, workouts };
      });

      const discTotals: Record<string, { km: number; min: number }> = { swim: { km: 0, min: 0 }, bike: { km: 0, min: 0 }, run: { km: 0, min: 0 }, strength: { km: 0, min: 0 } };
      for (const day of dayWorkouts) {
        for (const w of day.workouts) {
          if (discTotals[w.discipline]) {
            discTotals[w.discipline].km += w.distanceKm;
            discTotals[w.discipline].min += w.durationMin;
          }
        }
      }

      const totalPlanned = dayWorkouts.reduce((s, d) => s + d.workouts.length, 0);
      let completedByDisc: Record<string, number> = { swim: 0, bike: 0, run: 0, strength: 0 };
      let weekStartDate: Date | null = null;
      let weekEndDate: Date | null = null;

      if (planStartDate) {
        weekStartDate = addWeeks(planStartDate, week.week_number - 1);
        weekEndDate = endOfWeek(weekStartDate, { weekStartsOn: 1 });

        for (const session of triSessions) {
          const sessionDate = parseISO(session.date);
          if (isWithinInterval(sessionDate, { start: weekStartDate, end: weekEndDate })) {
            completedByDisc[session.discipline] = (completedByDisc[session.discipline] || 0) + 1;
          }
        }
      }

      const totalCompleted = Object.values(completedByDisc).reduce((s, c) => s + c, 0);

      // Calculate execution score for past weeks
      let executionScore: WeekExecutionScore | null = null;
      const now = new Date();
      const isPast = weekEndDate && isBefore(weekEndDate, now);
      if (isPast && weekStartDate && weekEndDate) {
        const plannedWorkouts: PlannedWorkout[] = [];
        for (const day of dayWorkouts) {
          for (const w of day.workouts) {
            plannedWorkouts.push({
              day: day.dayIdx,
              discipline: w.discipline,
              workoutType: w.type,
              distanceKm: w.distanceKm,
              durationMin: w.durationMin,
              isOptional: w.isOptional,
            });
          }
        }
        executionScore = calculateWeekScore(plannedWorkouts, triSessions, weekStartDate, weekEndDate);
      }

      return { ...week, phase, dayWorkouts, discTotals, totalPlanned, completedByDisc, totalCompleted, weekStartDate, weekEndDate, executionScore };
    });
  }, [weeks, schedule, phaseVolumes, planStartDate, triSessions]);

  const openWeekEditor = (weekNumber: number, phase: string) => {
    const effective = getEffectiveSchedule(weekNumber, phase);

    const entries: EditingEntry[] = effective
      .sort((a, b) => a.schedule.day_of_week - b.schedule.day_of_week)
      .map((item) => ({
        id: nextEntryId(),
        day: item.schedule.day_of_week,
        discipline: item.schedule.discipline,
        workoutType: item.schedule.workout_type,
        distanceKm: item.volume ? Number(item.volume.distance_km).toString() : "0",
        durationHms: minutesToHms(item.volume ? Number(item.volume.duration_minutes) : 0),
        isOptional: (item.schedule as any).is_optional === true,
        scheduleId: item.schedule.id,
        volumeId: item.volume?.id ?? null,
        isNew: false,
      }));

    setEditEntries(entries);
    setEditingWeek({ weekNumber, phase });
  };

  const updateEntry = (entryId: string, field: Partial<EditingEntry>) => {
    setEditEntries((prev) => prev.map((e) => (e.id === entryId ? { ...e, ...field } : e)));
  };

  const removeEntry = (entryId: string) => {
    setEditEntries((prev) => prev.filter((e) => e.id !== entryId));
  };

  const addWorkoutToDay = (dayIdx: number) => {
    setEditEntries((prev) => [
      ...prev,
      {
        id: nextEntryId(),
        day: dayIdx,
        discipline: "swim",
        workoutType: WORKOUT_TYPES.swim[0].label,
        distanceKm: "0",
        durationHms: "00:00:00",
        isOptional: false,
        scheduleId: null,
        volumeId: null,
        isNew: true,
      },
    ]);
  };

  const handleSaveClick = () => {
    setShowScopeDialog(true);
  };

  const saveChanges = async (scope: "this-week" | "all-future") => {
    if (!editingWeek) return;

    const weekNum = editingWeek.weekNumber;
    const phase = editingWeek.phase;

    if (scope === "this-week") {
      // Delete existing week-specific schedule entries for this week
      const existingWeekSchedule = schedule.filter(s => s.week_number === weekNum);
      for (const s of existingWeekSchedule) {
        await supabase.from("training_plan_schedule").delete().eq("id", s.id);
      }
      // Delete existing week-specific volumes for this week
      const existingWeekVolumes = phaseVolumes.filter(v => v.week_number === weekNum);
      for (const v of existingWeekVolumes) {
        await supabase.from("training_plan_phase_volumes").delete().eq("id", v.id);
      }

      // Insert new week-specific schedule + volumes
      for (const entry of editEntries) {
        const durationMinutes = hmsToMinutes(entry.durationHms);
        const distanceKm = Number(entry.distanceKm) || 0;

        const { error: schedErr } = await supabase.from("training_plan_schedule").insert({
          goal_id: goalId,
          day_of_week: entry.day,
          discipline: entry.discipline,
          workout_type: entry.workoutType,
          week_number: weekNum,
          is_optional: entry.isOptional,
        } as any);
        if (schedErr) throw schedErr;

        const { error: volErr } = await supabase.from("training_plan_phase_volumes").insert({
          goal_id: goalId,
          phase: phase,
          discipline: entry.discipline,
          workout_type: entry.workoutType,
          distance_km: distanceKm,
          duration_minutes: durationMinutes,
          week_number: weekNum,
        });
        if (volErr) throw volErr;
      }
    } else {
      // "all-future": update the default schedule pattern + phase volumes
      // First delete ALL default schedule entries
      const defaultSchedule = schedule.filter(s => s.week_number === null || s.week_number === undefined);
      for (const s of defaultSchedule) {
        await supabase.from("training_plan_schedule").delete().eq("id", s.id);
      }
      // Delete default phase volumes for this phase
      const defaultVolumes = phaseVolumes.filter(
        v => (v.week_number === null || v.week_number === undefined) && v.phase.toLowerCase() === phase
      );
      for (const v of defaultVolumes) {
        await supabase.from("training_plan_phase_volumes").delete().eq("id", v.id);
      }

      // Also delete week-specific overrides for this and future weeks
      const futureWeekNums = weeks
        .filter(w => w.week_number >= weekNum)
        .map(w => w.week_number);
      for (const wn of futureWeekNums) {
        const weekSched = schedule.filter(s => s.week_number === wn);
        for (const s of weekSched) {
          await supabase.from("training_plan_schedule").delete().eq("id", s.id);
        }
        const weekVols = phaseVolumes.filter(v => v.week_number === wn);
        for (const v of weekVols) {
          await supabase.from("training_plan_phase_volumes").delete().eq("id", v.id);
        }
      }

      // Insert new default entries
      for (const entry of editEntries) {
        const durationMinutes = hmsToMinutes(entry.durationHms);
        const distanceKm = Number(entry.distanceKm) || 0;

        const { error: schedErr } = await supabase.from("training_plan_schedule").insert({
          goal_id: goalId,
          day_of_week: entry.day,
          discipline: entry.discipline,
          workout_type: entry.workoutType,
          is_optional: entry.isOptional,
        } as any);
        if (schedErr) throw schedErr;

        const { error: volErr } = await supabase.from("training_plan_phase_volumes").insert({
          goal_id: goalId,
          phase: phase,
          discipline: entry.discipline,
          workout_type: entry.workoutType,
          distance_km: distanceKm,
          duration_minutes: durationMinutes,
        });
        if (volErr) throw volErr;
      }
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (scope: "this-week" | "all-future") => {
      await saveChanges(scope);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      queryClient.invalidateQueries({ queryKey: ["training_plan_phase_volumes"] });
      queryClient.invalidateQueries({ queryKey: ["training_plan_schedule"] });
      toast.success("Plan updated");
      setShowScopeDialog(false);
      setEditingWeek(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addWeek = useMutation({
    mutationFn: async () => {
      const wn = Number(weekNumber);
      if (!wn || wn <= 0) throw new Error("Invalid week number");
      const { error } = await supabase.from("training_plan_weeks").insert({
        goal_id: goalId, week_number: wn,
        swim_km: Number(swimKm) || 0, bike_km: Number(bikeKm) || 0, run_km: Number(runKm) || 0,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training_plan_weeks"] });
      setSwimKm(""); setBikeKm(""); setRunKm("");
      setWeekNumber((prev) => String(Number(prev) + 1));
      setOpen(false);
      toast.success("Week added");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteWeek = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("training_plan_weeks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training_plan_weeks"] });
      toast.success("Week removed");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateLabelMutation = useMutation({
    mutationFn: async ({ weekId, label }: { weekId: string; label: string | null }) => {
      const { error } = await supabase
        .from("training_plan_weeks")
        .update({ label: label || null })
        .eq("id", weekId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training_plan_weeks"] });
      queryClient.invalidateQueries({ queryKey: ["goals"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updatePhaseMutation = useMutation({
    mutationFn: async ({ weekId, phase }: { weekId: string; phase: string | null }) => {
      const { error } = await supabase
        .from("training_plan_weeks")
        .update({ notes: phase || null })
        .eq("id", weekId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training_plan_weeks"] });
      queryClient.invalidateQueries({ queryKey: ["goals"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Group edit entries by day
  const entriesByDay = useMemo(() => {
    const grouped: Record<number, EditingEntry[]> = {};
    for (let i = 0; i < 7; i++) grouped[i] = [];
    editEntries.forEach((entry) => {
      grouped[entry.day].push(entry);
    });
    return grouped;
  }, [editEntries]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
          Training Plan
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
              <Plus className="h-3 w-3" /> Add Week
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm bg-card border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground">Add Training Week</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Week Number</Label>
                <Input type="number" min={1} value={weekNumber} onChange={(e) => setWeekNumber(e.target.value)} className="bg-secondary border-border h-9" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {([
                  { key: "swim", icon: Waves, label: "Swim", value: swimKm, set: setSwimKm },
                  { key: "bike", icon: Bike, label: "Bike", value: bikeKm, set: setBikeKm },
                  { key: "run", icon: PersonStanding, label: "Run", value: runKm, set: setRunKm },
                ] as const).map((d) => (
                  <div key={d.key} className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground flex items-center gap-1">
                      <d.icon className="h-3 w-3" /> {d.label}
                    </Label>
                    <div className="relative">
                      <Input type="number" min={0} step={0.1} value={d.value} onChange={(e) => d.set(e.target.value)} placeholder="0" className="bg-secondary border-border h-9 pr-8" />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">km</span>
                    </div>
                  </div>
                ))}
              </div>
              <Button className="w-full" disabled={!weekNumber || addWeek.isPending} onClick={() => addWeek.mutate()}>
                Add Week
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {enrichedWeeks.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-3">No training weeks yet. Add your first week!</p>
      ) : (
        <div className="space-y-2">
          {enrichedWeeks.map((week) => {
            const hasSchedule = schedule.length > 0;
            const now = new Date();
            const isCurrentWeek = week.weekStartDate && week.weekEndDate &&
              isWithinInterval(now, { start: week.weekStartDate, end: week.weekEndDate });
            const isPastWeek = week.weekEndDate && isBefore(week.weekEndDate, now);

            return (
              <div
                key={week.id}
                className={`bg-secondary/50 border rounded-lg px-4 py-3 group space-y-2 cursor-pointer transition-colors ${
                  isCurrentWeek
                    ? "border-primary ring-1 ring-primary/30"
                    : isPastWeek
                    ? "border-border opacity-50"
                    : "border-border hover:border-primary/40"
                }`}
                onClick={() => hasSchedule && openWeekEditor(week.week_number, week.phase)}
              >
                {/* Header row */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground font-semibold w-10 shrink-0">Wk {week.week_number}</span>
                    <WeekPhaseBadge
                      phase={week.notes ?? null}
                      onSave={(phase) => updatePhaseMutation.mutate({ weekId: week.id, phase })}
                    />
                    {week.weekStartDate && (
                      <span className="text-xs text-muted-foreground">
                        {format(week.weekStartDate, "MMM d")}
                        {week.weekEndDate && ` – ${format(week.weekEndDate, "MMM d")}`}
                      </span>
                    )}
                    <WeekLabelBadge
                      weekId={week.id}
                      label={week.label ?? null}
                      onSave={(label) => updateLabelMutation.mutate({ weekId: week.id, label })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {week.executionScore && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setScoreModalWeek({ weekNumber: week.week_number, score: week.executionScore!, weekStartDate: week.weekStartDate! });
                        }}
                        className={cn(
                          "text-xs font-bold px-2 py-0.5 rounded-full border transition-colors hover:opacity-80",
                          week.executionScore.total >= 80 ? "text-emerald-400 bg-emerald-400/10 border-emerald-400/30" :
                          week.executionScore.total >= 50 ? "text-amber-400 bg-amber-400/10 border-amber-400/30" :
                          "text-destructive bg-destructive/10 border-destructive/30"
                        )}
                      >
                        {week.executionScore.total}
                      </button>
                    )}
                    {hasSchedule && week.totalPlanned > 0 && (
                      <span className={`text-xs font-medium flex items-center gap-1 ${week.totalCompleted >= week.totalPlanned ? "text-emerald-400" : "text-muted-foreground"}`}>
                        <Check className="h-3 w-3" /> {week.totalCompleted}/{week.totalPlanned}
                      </span>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteWeek.mutate(week.id); }}
                      className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Day-based workout view */}
                {hasSchedule && (
                  <div className="flex gap-1.5">
                    <div className="grid grid-cols-7 gap-1 flex-1 min-w-0">
                      {week.dayWorkouts.map((day) => (
                        <div key={day.dayIdx} className="rounded-md bg-background/40 p-1.5 min-h-[52px] flex flex-col gap-1">
                          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground text-center">{day.label}</span>
                          {day.workouts.length === 0 && (
                            <div className="flex-1 flex items-center justify-center">
                              <span className="text-[8px] text-muted-foreground/30">—</span>
                            </div>
                          )}
                          {day.workouts.map((w, wi) => {
                            const Icon = DISC_ICONS[w.discipline];
                            return (
                              <div key={wi} className={cn("rounded px-1 py-0.5 border border-border/50", DISC_BG[w.discipline], w.isOptional && "opacity-60")}>
                                <div className="flex items-center gap-0.5">
                                  {Icon && <Icon className={cn("h-2.5 w-2.5 flex-shrink-0", DISC_COLORS[w.discipline])} />}
                                  <span className={cn("text-[8px] font-semibold truncate", DISC_COLORS[w.discipline])}>{w.type}</span>
                                  {w.isOptional && <span className="text-[6px] text-muted-foreground ml-auto">opt</span>}
                                </div>
                                <div className="text-[8px] text-muted-foreground">
                                  {w.distanceKm > 0 && <span>{w.distanceKm.toFixed(1)}km</span>}
                                  {w.distanceKm > 0 && w.durationMin > 0 && <span> · </span>}
                                  {w.durationMin > 0 && <span>{Math.round(w.durationMin)}m</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>

                    {/* Totals sidebar */}
                    <div className="w-24 shrink-0 flex flex-col gap-1 justify-center border-l border-border pl-2">
                      {(["swim", "bike", "run", "strength"] as const).map((d) => {
                        const t = week.discTotals[d];
                        if (!t || (t.km === 0 && t.min === 0)) return null;
                        const Icon = DISC_ICONS[d];
                        return (
                          <div key={d} className="flex items-center gap-1">
                            {Icon && <Icon className={`h-2.5 w-2.5 flex-shrink-0 ${DISC_COLORS[d]}`} />}
                            <div className="text-[9px] text-muted-foreground leading-tight">
                              {t.km > 0 && <span className="font-medium text-foreground">{t.km.toFixed(1)}km</span>}
                              {t.min > 0 && <span className="ml-1">{formatDuration(t.min)}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Fallback: simple km */}
                {!hasSchedule && (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-cyan-400"><Waves className="h-3 w-3" />{Number(week.swim_km)}km</span>
                    <span className="flex items-center gap-1 text-amber-400"><Bike className="h-3 w-3" />{Number(week.bike_km)}km</span>
                    <span className="flex items-center gap-1 text-violet-400"><PersonStanding className="h-3 w-3" />{Number(week.run_km)}km</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Week Edit Dialog */}
      <Dialog open={!!editingWeek && !showScopeDialog} onOpenChange={(v) => { if (!v) setEditingWeek(null); }}>
        <DialogContent className="max-w-2xl bg-card border-border max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Edit Week {editingWeek?.weekNumber}
              {editingWeek?.phase && (
                <span className="text-xs text-primary capitalize font-normal ml-2">({editingWeek.phase})</span>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            {DAYS.map((dayLabel, dayIdx) => {
              const dayEntries = entriesByDay[dayIdx];

              return (
                <div key={dayIdx} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{dayLabel}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
                      onClick={() => addWorkoutToDay(dayIdx)}
                    >
                      <Plus className="h-3 w-3" /> Add
                    </Button>
                  </div>
                  {dayEntries.length === 0 && (
                    <p className="text-[10px] text-muted-foreground/50 pl-2">Rest day</p>
                  )}
                  {dayEntries.map((entry) => {
                    const Icon = DISC_ICONS[entry.discipline];
                    const durationMin = hmsToMinutes(entry.durationHms);
                    const distKm = Number(entry.distanceKm) || 0;
                    const pace = entry.discipline !== "strength" ? calcPace(entry.discipline, distKm, durationMin) : null;
                    const workoutOptions = WORKOUT_TYPES[entry.discipline as keyof typeof WORKOUT_TYPES] || [];

                    return (
                      <div key={entry.id} className="bg-secondary/50 border border-border rounded-lg p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          {/* Discipline selector */}
                          <Select
                            value={entry.discipline}
                            onValueChange={(v) => {
                              const newTypes = WORKOUT_TYPES[v as keyof typeof WORKOUT_TYPES];
                              updateEntry(entry.id, {
                                discipline: v,
                                workoutType: newTypes?.[0]?.label || "",
                                distanceKm: v === "strength" ? "0" : entry.distanceKm,
                              });
                            }}
                          >
                            <SelectTrigger className="h-8 bg-background border-border text-xs w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ALL_DISCIPLINES.map((d) => {
                                const DIcon = DISC_ICONS[d];
                                return (
                                  <SelectItem key={d} value={d}>
                                    <span className={`flex items-center gap-1.5 ${DISC_COLORS[d]}`}>
                                      {DIcon && <DIcon className="h-3 w-3" />}
                                      <span className="capitalize">{d}</span>
                                    </span>
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                          {/* Workout type selector */}
                          <Select
                            value={entry.workoutType}
                            onValueChange={(v) => updateEntry(entry.id, { workoutType: v })}
                          >
                            <SelectTrigger className="h-8 bg-background border-border text-xs w-44">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {workoutOptions.map((wt) => (
                                <SelectItem key={wt.key} value={wt.label}>{wt.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <label className="flex items-center gap-1 text-[10px] text-muted-foreground cursor-pointer" title="Optional workouts don't affect execution score if missed">
                            <input
                              type="checkbox"
                              checked={entry.isOptional}
                              onChange={(e) => updateEntry(entry.id, { isOptional: e.target.checked })}
                              className="h-3 w-3 rounded border-border"
                            />
                            Optional
                          </label>
                          <button
                            onClick={() => removeEntry(entry.id)}
                            className="ml-auto text-muted-foreground hover:text-destructive transition-colors p-1"
                            title="Remove workout"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className={`grid ${entry.discipline === "strength" ? "grid-cols-1" : "grid-cols-3"} gap-3 items-end`}>
                          {entry.discipline !== "strength" && (
                            <div className="space-y-1">
                              <Label className="text-muted-foreground text-[10px] uppercase tracking-wider">Distance</Label>
                              <div className="relative">
                                <Input
                                  type="number" min={0} step={0.1}
                                  value={entry.distanceKm}
                                  onChange={(e) => updateEntry(entry.id, { distanceKm: e.target.value })}
                                  className="bg-background border-border h-8 text-xs pr-7"
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">km</span>
                              </div>
                            </div>
                          )}
                          <div className="space-y-1">
                            <Label className="text-muted-foreground text-[10px] uppercase tracking-wider">Duration</Label>
                            <Input
                              type="text"
                              placeholder="00:00:00"
                              value={entry.durationHms}
                              onChange={(e) => updateEntry(entry.id, { durationHms: e.target.value })}
                              className="bg-background border-border h-8 text-xs"
                            />
                          </div>
                          {entry.discipline !== "strength" && pace && (
                            <div className="space-y-1">
                              <Label className="text-muted-foreground text-[10px] uppercase tracking-wider">Pace</Label>
                              <div className="h-8 flex items-center text-xs text-primary font-medium">
                                {pace}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <DialogFooter className="mt-2">
            <Button
              className="w-full"
              onClick={handleSaveClick}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save Scope Dialog */}
      <Dialog open={showScopeDialog} onOpenChange={(v) => { if (!v) setShowScopeDialog(false); }}>
        <DialogContent className="max-w-md bg-card border-border p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-foreground text-lg">Apply Changes</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              How would you like to apply these changes?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 mt-4">
            <button
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate("this-week")}
              className="w-full text-left rounded-lg border border-border bg-secondary/60 hover:bg-secondary p-4 transition-colors disabled:opacity-50"
            >
              <p className="font-semibold text-sm text-foreground">This week only</p>
              <p className="text-xs text-muted-foreground mt-1">Changes apply only to week {editingWeek?.weekNumber}</p>
            </button>
            <button
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate("all-future")}
              className="w-full text-left rounded-lg border border-primary bg-primary/10 hover:bg-primary/20 p-4 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-2">
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                <p className="font-semibold text-sm text-foreground">This & all future weeks</p>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Update the workout pattern for this and all upcoming weeks</p>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Execution Score Modal */}
      <ExecutionScoreModal
        open={!!scoreModalWeek}
        onOpenChange={(v) => { if (!v) setScoreModalWeek(null); }}
        weekNumber={scoreModalWeek?.weekNumber ?? 0}
        score={scoreModalWeek?.score ?? { total: 0, workoutScores: [], extraSessions: [], summary: "", improvements: [] }}
        weekStartDate={scoreModalWeek?.weekStartDate ?? new Date()}
        sessions={triSessions}
      />
    </div>
  );
};

export default TrainingPlanManager;
