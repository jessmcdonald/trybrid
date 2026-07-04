import { useState } from "react";
import { differenceInWeeks, parseISO } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { CalendarPlus } from "lucide-react";
import type {
  PhaseAllocation,
  Frequency,
  ScheduleEntry,
  VolumeEntry,
  RaceDistance,
} from "./types";
import { RACE_DISTANCES, PHASE_VOLUME_MULTIPLIERS } from "./constants";
import StepDistance from "./StepDistance";
import StepPhases from "./StepPhases";
import StepFrequency from "./StepFrequency";
import StepSchedule from "./StepSchedule";
import StepVolumes from "./StepVolumes";

interface Props {
  goalId: string;
  deadline: string;
}

const STEP_TITLES = [
  "Race Distance",
  "Training Phases",
  "Weekly Frequency",
  "Weekly Schedule",
  "Phase Volumes",
];

const STEP_DESCRIPTIONS = [
  "Select your triathlon race distance",
  "Divide your training into periodisation phases",
  "Set how many sessions per discipline each week",
  "Place each session onto a day of the week",
  "Define volume for each workout type per phase",
];

const TOTAL_STEPS = 5;

const BuildPlanWizard = ({ goalId, deadline }: Props) => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const queryClient = useQueryClient();

  const maxWeeks = Math.max(
    0,
    differenceInWeeks(parseISO(deadline), new Date())
  );

  const [raceDistance, setRaceDistance] = useState<RaceDistance | null>(null);
  const [phases, setPhases] = useState<PhaseAllocation[]>([]);
  const [frequency, setFrequency] = useState<Frequency>({
    swim: 0,
    bike: 0,
    run: 0,
    strength: 0,
  });
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [volumes, setVolumes] = useState<VolumeEntry[]>([]);

  const savePlan = useMutation({
    mutationFn: async () => {
      const delResults = await Promise.all([
        supabase.from("training_plan_weeks").delete().eq("goal_id", goalId),
        supabase.from("training_plan_schedule").delete().eq("goal_id", goalId),
        supabase
          .from("training_plan_phase_volumes")
          .delete()
          .eq("goal_id", goalId),
      ]);
      for (const r of delResults) {
        if (r.error) throw r.error;
      }

      let weekNum = 1;
      const weekRows: {
        goal_id: string;
        week_number: number;
        swim_km: number;
        bike_km: number;
        run_km: number;
        notes: string;
      }[] = [];
      for (const p of phases) {
        for (let i = 0; i < p.weeks; i++) {
          weekRows.push({
            goal_id: goalId,
            week_number: weekNum++,
            swim_km: 0,
            bike_km: 0,
            run_km: 0,
            notes: p.phase,
          });
        }
      }
      if (weekRows.length) {
        const { error } = await supabase
          .from("training_plan_weeks")
          .insert(weekRows);
        if (error) throw error;
      }

      if (schedule.length) {
        const { error } = await supabase
          .from("training_plan_schedule")
          .insert(
            schedule.map((s) => ({
              goal_id: goalId,
              day_of_week: s.day,
              discipline: s.discipline,
              workout_type: s.workoutType,
            }))
          );
        if (error) throw error;
      }

      if (volumes.length) {
        const { error } = await supabase
          .from("training_plan_phase_volumes")
          .insert(
            volumes.map((v) => ({
              goal_id: goalId,
              phase: v.phase,
              discipline: v.discipline,
              workout_type: v.workoutType,
              distance_km: v.distanceKm,
              duration_minutes: v.durationMinutes,
            }))
          );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training_plan_weeks"] });
      toast.success("Training plan built!");
      setOpen(false);
      resetState();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resetState = () => {
    setStep(0);
    setRaceDistance(null);
    setPhases([]);
    setFrequency({ swim: 0, bike: 0, run: 0, strength: 0 });
    setSchedule([]);
    setVolumes([]);
  };

  const totalPhaseWeeks = phases.reduce((s, p) => s + p.weeks, 0);
  const isStep0Valid = raceDistance !== null;
  const isStep1Valid = totalPhaseWeeks > 0 && totalPhaseWeeks <= maxWeeks;
  const totalSessions = frequency.swim + frequency.bike + frequency.run + frequency.strength;
  const isStep2Valid = totalSessions > 0;
  const isStep3Valid = schedule.length === totalSessions;
  const isStep4Valid = volumes.length > 0;

  const canNext = [isStep0Valid, isStep1Valid, isStep2Valid, isStep3Valid, isStep4Valid][step];

  const generateSuggestedVolumes = (
    activePhases: PhaseAllocation[],
    uniqueWorkouts: ScheduleEntry[],
    distance: RaceDistance
  ): VolumeEntry[] => {
    const raceDist = RACE_DISTANCES[distance];
    const result: VolumeEntry[] = [];

    for (const p of activePhases) {
      const phaseLower = p.phase.toLowerCase();
      const multipliers = PHASE_VOLUME_MULTIPLIERS[phaseLower];
      if (!multipliers) continue;

      for (const w of uniqueWorkouts) {
        const disc = w.discipline as "swim" | "bike" | "run";
        const m = multipliers[disc];
        if (!m || !raceDist[disc]) {
          result.push({
            phase: p.phase,
            discipline: w.discipline,
            workoutType: w.workoutType,
            distanceKm: 0,
            durationMinutes: 0,
          });
          continue;
        }

        const dist = Math.round(raceDist[disc] * m.distanceMult * 10) / 10;
        const dur = Math.round(dist * m.durationPerKm);

        result.push({
          phase: p.phase,
          discipline: w.discipline,
          workoutType: w.workoutType,
          distanceKm: dist,
          durationMinutes: dur,
        });
      }
    }
    return result;
  };

  const handleNext = () => {
    if (step === 3 && raceDistance) {
      // Initialize volumes for step 4 with suggestions
      const uniqueWorkouts = [
        ...new Map(
          schedule.map((s) => [`${s.discipline}-${s.workoutType}`, s])
        ).values(),
      ];
      const activePhases = phases.filter((p) => p.weeks > 0);
      const suggested = generateSuggestedVolumes(activePhases, uniqueWorkouts, raceDistance);
      setVolumes(suggested);
    }
    setStep(step + 1);
  };

  const lastStep = TOTAL_STEPS - 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetState();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
          <CalendarPlus className="h-3 w-3" /> Build Plan
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[96vw] max-w-[1400px] h-[90vh] max-h-[90vh] bg-card border-border flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            {STEP_TITLES[step]}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Step {step + 1} of {TOTAL_STEPS} — {STEP_DESCRIPTIONS[step]}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-1">
          {step === 0 && (
            <StepDistance
              selected={raceDistance}
              setSelected={setRaceDistance}
            />
          )}
          {step === 1 && (
            <StepPhases
              maxWeeks={maxWeeks}
              phases={phases}
              setPhases={setPhases}
            />
          )}
          {step === 2 && (
            <StepFrequency
              frequency={frequency}
              setFrequency={setFrequency}
            />
          )}
          {step === 3 && (
            <StepSchedule
              frequency={frequency}
              schedule={schedule}
              setSchedule={setSchedule}
            />
          )}
          {step === 4 && (
            <StepVolumes
              phases={phases}
              volumes={volumes}
              setVolumes={setVolumes}
            />
          )}
        </div>

        <div className="flex justify-between pt-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (step > 0 ? setStep(step - 1) : setOpen(false))}
          >
            {step > 0 ? "Back" : "Cancel"}
          </Button>
          {step < lastStep ? (
            <Button size="sm" disabled={!canNext} onClick={handleNext}>
              Next
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={!canNext || savePlan.isPending}
              onClick={() => savePlan.mutate()}
            >
              Build Plan
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BuildPlanWizard;
