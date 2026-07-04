import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { toast } from "sonner";
import { Waves, Bike, PersonStanding, Dumbbell, Check, Calendar, Loader2, X, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { WeekDay, DayWorkout } from "@/hooks/useTrainingPlanToday";
import { cn } from "@/lib/utils";
import { usePRCheck, type PRResult } from "@/hooks/usePRCheck";
import PRCelebration from "@/components/PRCelebration";
import { generateWorkoutSuggestion, type WorkoutSuggestion } from "@/lib/workout-suggestions";

interface Props {
  weekDays: WeekDay[];
  currentPhase: string | null;
  currentWeekLabel?: string | null;
  raceTargets?: { swim_seconds: number; bike_seconds: number; run_seconds: number } | null;
  raceDistance?: string | null;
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

const WeekPlanCard = ({ weekDays, currentPhase, currentWeekLabel, raceTargets, raceDistance }: Props) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedWorkout, setSelectedWorkout] = useState<DayWorkout | null>(null);
  const [isLogMode, setIsLogMode] = useState(false); // true = logging, false = view suggestion only
  const [distanceKm, setDistanceKm] = useState("");
  const [durationMin, setDurationMin] = useState("");
  const [notes, setNotes] = useState("");
  const [elevationGain, setElevationGain] = useState("");
  const [prResult, setPrResult] = useState<PRResult | null>(null);
  const { checkTriathlonPR } = usePRCheck();

  const openWorkout = (w: DayWorkout) => {
    const isStrength = w.discipline === "strength";
    if (isStrength) return;
    setSelectedWorkout(w);
    const canLog = w.status === "today";
    setIsLogMode(canLog);
    setDistanceKm(w.distanceKm > 0 ? w.distanceKm.toFixed(1) : "");
    setDurationMin(w.durationMin > 0 ? Math.round(w.durationMin).toString() : "");
    setNotes("");
    setElevationGain("");
  };

  const suggestion = useMemo<WorkoutSuggestion | null>(() => {
    if (!selectedWorkout) return null;
    return generateWorkoutSuggestion(
      selectedWorkout.discipline,
      selectedWorkout.workoutType,
      raceTargets ?? null,
      raceDistance ?? null,
    );
  }, [selectedWorkout, raceTargets, raceDistance]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user || !selectedWorkout) throw new Error("Missing data");
      const dist = Number(distanceKm);
      const dur = Number(durationMin);
      if (!dist || dist <= 0) throw new Error("Enter a valid distance");
      if (!dur || dur <= 0) throw new Error("Enter a valid duration");

      const { error } = await supabase.from("triathlon_sessions").insert([{
        user_id: user.id,
        date: format(new Date(), "yyyy-MM-dd"),
        discipline: selectedWorkout.discipline as "swim" | "bike" | "run",
        distance_km: dist,
        duration_minutes: dur,
        notes: notes.trim() || null,
        workout_type: selectedWorkout.workoutType,
        elevation_gain_m: Number(elevationGain) || 0,
      }]);
      if (error) throw error;
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["training-plan-triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions-progress"] });
      queryClient.invalidateQueries({ queryKey: ["personal-records"] });
      if (selectedWorkout) {
        const pr = await checkTriathlonPR(selectedWorkout.discipline, Number(distanceKm), Number(durationMin));
        if (pr) setPrResult(pr);
      }
      toast.success("Workout logged!");
      setSelectedWorkout(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const totalWorkouts = weekDays.reduce((sum, d) => sum + d.workouts.length, 0);
  const completedCount = weekDays.reduce(
    (sum, d) => sum + d.workouts.filter((w) => w.status === "completed").length,
    0
  );

  if (totalWorkouts === 0) return null;

  return (
    <>
      <PRCelebration prResult={prResult} onDismiss={() => setPrResult(null)} />
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.3 }}
        className="bg-card border border-border rounded-lg p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              This Week's Plan
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {currentWeekLabel && (
              <span className="text-[10px] font-medium text-amber-400 capitalize px-2 py-0.5 bg-amber-400/10 rounded-full border border-amber-400/20">
                {currentWeekLabel}
              </span>
            )}
            {currentPhase && (
              <span className="text-xs font-medium text-primary capitalize px-2 py-0.5 bg-primary/10 rounded-full">
                {currentPhase}
              </span>
            )}
            <span className={cn(
              "text-xs font-medium",
              completedCount === totalWorkouts ? "text-emerald-400" : "text-muted-foreground"
            )}>
              {completedCount}/{totalWorkouts}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day) => (
            <div
              key={day.dayIndex}
              className={cn(
                "rounded-lg p-2 min-h-[80px] flex flex-col gap-1.5 border transition-colors",
                day.isToday
                  ? "border-primary/50 bg-primary/5"
                  : "border-transparent bg-secondary/30"
              )}
            >
              <span className={cn(
                "text-[10px] font-bold uppercase tracking-wider text-center",
                day.isToday ? "text-primary" : "text-muted-foreground"
              )}>
                {day.label}
              </span>

              {day.workouts.length === 0 && (
                <div className="flex-1 flex items-center justify-center">
                  <span className="text-[10px] text-muted-foreground/40">Rest</span>
                </div>
              )}

              {day.workouts.map((w, i) => {
                const Icon = DISC_ICONS[w.discipline];
                const isStrength = w.discipline === "strength";
                const isClickable = !isStrength;
                return (
                  <button
                    key={`${w.discipline}-${w.workoutType}-${i}`}
                    onClick={() => isClickable && openWorkout(w)}
                    disabled={!isClickable}
                    className={cn(
                      "rounded px-1.5 py-1 text-left transition-all w-full",
                      isClickable && "cursor-pointer",
                      w.status === "completed" && `${DISC_BG[w.discipline]} border border-emerald-400/40`,
                      w.status === "missed" && "bg-muted/30 border border-border opacity-50",
                      w.status === "today" && `${DISC_BG[w.discipline]} border border-primary/30 hover:border-primary/60`,
                      w.status === "upcoming" && `${DISC_BG[w.discipline]} border border-border/50 hover:border-primary/30 opacity-70 hover:opacity-100`,
                    )}
                  >
                    <div className="flex items-center gap-1">
                      {Icon && (
                        <Icon className={cn(
                          "h-3 w-3 flex-shrink-0",
                          w.status === "missed" ? "text-muted-foreground" :
                          DISC_COLORS[w.discipline]
                        )} />
                      )}
                      <span className={cn(
                        "text-[10px] font-semibold truncate",
                        w.status === "missed" ? "text-muted-foreground line-through" :
                        DISC_COLORS[w.discipline]
                      )}>
                        {w.workoutType}
                      </span>
                      {w.status === "completed" && <Check className="h-2.5 w-2.5 text-emerald-400 flex-shrink-0 ml-auto" />}
                      {w.status === "missed" && <X className="h-2.5 w-2.5 text-muted-foreground flex-shrink-0 ml-auto" />}
                    </div>
                    <div className={cn(
                      "text-[9px] mt-0.5",
                      w.status === "missed" ? "text-muted-foreground/60" : "text-muted-foreground"
                    )}>
                      {w.distanceKm > 0 && <span>{w.distanceKm.toFixed(1)}km</span>}
                      {w.distanceKm > 0 && w.durationMin > 0 && <span> · </span>}
                      {w.durationMin > 0 && <span>{Math.round(w.durationMin)}m</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </motion.div>

      {/* Log workout dialog */}
      <Dialog
        open={!!selectedWorkout}
        onOpenChange={(v) => { if (!v) setSelectedWorkout(null); }}
      >
        <DialogContent className="max-w-md bg-card border-border max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              {selectedWorkout && DISC_ICONS[selectedWorkout.discipline] && (() => {
                const Icon = DISC_ICONS[selectedWorkout.discipline];
                return <Icon className={`h-5 w-5 ${DISC_COLORS[selectedWorkout.discipline]}`} />;
              })()}
              {isLogMode ? "Log" : ""} {selectedWorkout?.workoutType}
            </DialogTitle>
          </DialogHeader>

          {/* Workout suggestion based on race targets */}
          {suggestion && (
            <div className={`rounded-lg border p-3 space-y-2 ${DISC_BG[selectedWorkout?.discipline ?? "run"]} border-border`}>
              <div className="flex items-center gap-2">
                <Lightbulb className={`h-4 w-4 ${DISC_COLORS[selectedWorkout?.discipline ?? "run"]}`} />
                <p className="text-xs font-semibold text-foreground">{suggestion.title}</p>
              </div>
              <p className="text-[11px] text-muted-foreground">{suggestion.description}</p>
              {suggestion.intervals && (
                <div className="space-y-1.5">
                  {suggestion.intervals.map((interval, i) => (
                    <div key={i} className="flex gap-2 text-[11px]">
                      <span className="font-medium text-foreground whitespace-nowrap min-w-0 shrink-0">{interval.name}</span>
                      <span className="text-muted-foreground">{interval.detail}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground pt-1 border-t border-border/50">
                {suggestion.totalDistance && <span>📏 {suggestion.totalDistance}</span>}
                {suggestion.totalDuration && <span>⏱ {suggestion.totalDuration}</span>}
              </div>
            </div>
          )}

          {!suggestion && !isLogMode && (
            <p className="text-sm text-muted-foreground">
              {selectedWorkout?.distanceKm ? `${selectedWorkout.distanceKm.toFixed(1)} km` : ""}
              {selectedWorkout?.distanceKm && selectedWorkout?.durationMin ? " · " : ""}
              {selectedWorkout?.durationMin ? `${Math.round(selectedWorkout.durationMin)} min` : ""}
              {!selectedWorkout?.distanceKm && !selectedWorkout?.durationMin ? "No workout details available." : ""}
            </p>
          )}

          {isLogMode && (
            <div className="space-y-4 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Distance (km)</Label>
                  <Input type="number" min={0} step={0.01} value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} placeholder="0.00" className="bg-secondary border-border" />
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Duration (min)</Label>
                  <Input type="number" min={0} step={1} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} placeholder="0" className="bg-secondary border-border" />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Notes</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="How did it feel?" maxLength={500} className="bg-secondary border-border resize-none h-20" />
              </div>

              {selectedWorkout && (selectedWorkout.discipline === "run" || selectedWorkout.discipline === "bike") && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider">Elevation Gain (m)</Label>
                  <Input type="number" min={0} step={1} value={elevationGain} onChange={(e) => setElevationGain(e.target.value)} placeholder="0" className="bg-secondary border-border" />
                </div>
              )}

              <Button
                className="w-full"
                disabled={!distanceKm || !durationMin || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Workout
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default WeekPlanCard;
