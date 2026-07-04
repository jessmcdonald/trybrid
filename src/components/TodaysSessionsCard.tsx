import { useState } from "react";
import { motion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { toast } from "sonner";
import { Waves, Bike, PersonStanding, Check, Calendar, Loader2 } from "lucide-react";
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
import type { PlannedWorkoutWithStatus } from "@/hooks/useTrainingPlanToday";

interface Props {
  workouts: PlannedWorkoutWithStatus[];
  currentPhase: string | null;
}

const DISC_ICONS: Record<string, typeof Waves> = {
  swim: Waves,
  bike: Bike,
  run: PersonStanding,
};

const DISC_COLORS: Record<string, string> = {
  swim: "text-cyan-400",
  bike: "text-amber-400",
  run: "text-violet-400",
};

const DISC_BG: Record<string, string> = {
  swim: "bg-cyan-400/10 border-cyan-400/20",
  bike: "bg-amber-400/10 border-amber-400/20",
  run: "bg-violet-400/10 border-violet-400/20",
};

const TodaysSessionsCard = ({ workouts, currentPhase }: Props) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedWorkout, setSelectedWorkout] = useState<PlannedWorkoutWithStatus | null>(null);
  const [distanceKm, setDistanceKm] = useState("");
  const [durationMin, setDurationMin] = useState("");
  const [notes, setNotes] = useState("");
  const [elevationGain, setElevationGain] = useState("");

  const openWorkout = (w: PlannedWorkoutWithStatus) => {
    if (w.completed) return;
    setSelectedWorkout(w);
    setDistanceKm(w.distanceKm > 0 ? w.distanceKm.toFixed(1) : "");
    setDurationMin(w.durationMin > 0 ? Math.round(w.durationMin).toString() : "");
    setNotes("");
    setElevationGain("");
  };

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["training-plan-triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions-progress"] });
      toast.success("Workout logged!");
      setSelectedWorkout(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const completedCount = workouts.filter((w) => w.completed).length;

  if (workouts.length === 0) return null;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.3 }}
        className="bg-card border border-border rounded-lg p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Today's Plan
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {currentPhase && (
              <span className="text-xs font-medium text-primary capitalize px-2 py-0.5 bg-primary/10 rounded-full">
                {currentPhase}
              </span>
            )}
            <span className={`text-xs font-medium ${completedCount === workouts.length ? "text-emerald-400" : "text-muted-foreground"}`}>
              {completedCount}/{workouts.length}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {workouts.map((w, i) => {
            const Icon = DISC_ICONS[w.discipline];
            return (
              <button
                key={`${w.discipline}-${w.workoutType}-${i}`}
                onClick={() => openWorkout(w)}
                disabled={w.completed}
                className={`text-left border rounded-lg p-3 space-y-1.5 transition-all ${
                  w.completed
                    ? "bg-emerald-400/5 border-emerald-400/50"
                    : `${DISC_BG[w.discipline]} hover:border-primary/40 cursor-pointer`
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`flex items-center gap-1.5 text-sm font-semibold ${DISC_COLORS[w.discipline]}`}>
                    {Icon && <Icon className="h-4 w-4" />}
                    {w.workoutType}
                  </span>
                  {w.completed && <Check className="h-4 w-4 text-emerald-400" />}
                </div>
                <div className="text-xs text-muted-foreground">
                  {w.distanceKm > 0 && <span>{w.distanceKm.toFixed(1)} km</span>}
                  {w.distanceKm > 0 && w.durationMin > 0 && <span> · </span>}
                  {w.durationMin > 0 && <span>{Math.round(w.durationMin)} min</span>}
                </div>
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Log workout dialog */}
      <Dialog
        open={!!selectedWorkout}
        onOpenChange={(v) => { if (!v) setSelectedWorkout(null); }}
      >
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              {selectedWorkout && DISC_ICONS[selectedWorkout.discipline] && (() => {
                const Icon = DISC_ICONS[selectedWorkout.discipline];
                return <Icon className={`h-5 w-5 ${DISC_COLORS[selectedWorkout.discipline]}`} />;
              })()}
              Log {selectedWorkout?.workoutType}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                  Distance (km)
                </Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  placeholder="0.00"
                  className="bg-secondary border-border"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                  Duration (min)
                </Label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  placeholder="0"
                  className="bg-secondary border-border"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Notes
              </Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How did it feel?"
                maxLength={500}
                className="bg-secondary border-border resize-none h-20"
              />
            </div>

            {selectedWorkout && (selectedWorkout.discipline === "run" || selectedWorkout.discipline === "bike") && (
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                  Elevation Gain (m)
                </Label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={elevationGain}
                  onChange={(e) => setElevationGain(e.target.value)}
                  placeholder="0"
                  className="bg-secondary border-border"
                />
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
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TodaysSessionsCard;
