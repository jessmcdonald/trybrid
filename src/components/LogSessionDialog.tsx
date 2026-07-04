import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Loader2 } from "lucide-react";
import { WORKOUT_TYPES } from "@/components/build-plan/constants";
import { calcPace, hmsToMinutes } from "@/lib/pace";
import { usePRCheck, type PRResult } from "@/hooks/usePRCheck";
import PRCelebration from "@/components/PRCelebration";

type Discipline = "swim" | "bike" | "run";

const LogSessionDialog = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [prResult, setPrResult] = useState<PRResult | null>(null);
  const { checkTriathlonPR } = usePRCheck();
  const [discipline, setDiscipline] = useState<Discipline>("run");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [distanceKm, setDistanceKm] = useState("");
  const [durationHms, setDurationHms] = useState("");
  const [notes, setNotes] = useState("");
  const [workoutType, setWorkoutType] = useState<string>("");
  const [elevationGain, setElevationGain] = useState("");

  const workoutTypesForDiscipline = WORKOUT_TYPES[discipline];

  const durationMinutes = hmsToMinutes(durationHms);
  const pace = calcPace(discipline, Number(distanceKm) || 0, durationMinutes);

  const resetForm = () => {
    setDiscipline("run");
    setDate(format(new Date(), "yyyy-MM-dd"));
    setDistanceKm("");
    setDurationHms("");
    setNotes("");
    setWorkoutType("");
    setElevationGain("");
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const dist = Number(distanceKm);
      const dur = durationMinutes;
      if (!dist || dist <= 0) throw new Error("Enter a valid distance");
      if (!dur || dur <= 0) throw new Error("Enter a valid duration");
      if (dist > 99999 || dur > 99999) throw new Error("Value too large");

      const { error } = await supabase.from("triathlon_sessions").insert({
        user_id: user.id,
        date,
        discipline,
        distance_km: dist,
        duration_minutes: dur,
        notes: notes.trim() || null,
        workout_type: workoutType || null,
        elevation_gain_m: Number(elevationGain) || 0,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, _vars) => {
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["training-plan-triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions-progress"] });
      queryClient.invalidateQueries({ queryKey: ["personal-records"] });
      // Check for PR
      const pr = await checkTriathlonPR(discipline, Number(distanceKm), durationMinutes);
      if (pr) {
        setPrResult(pr);
      }
      toast.success("Session logged!");
      resetForm();
      setOpen(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <>
    <PRCelebration prResult={prResult} onDismiss={() => setPrResult(null)} />
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" />
          Log Session
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">
            Log Session
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Discipline
              </Label>
              <Select
                value={discipline}
                onValueChange={(v) => {
                  setDiscipline(v as Discipline);
                  setWorkoutType("");
                }}
              >
                <SelectTrigger className="bg-secondary border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="swim">🏊 Swim</SelectItem>
                  <SelectItem value="bike">🚴 Bike</SelectItem>
                  <SelectItem value="run">🏃 Run</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Date
              </Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="bg-secondary border-border"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Workout Type
            </Label>
            <Select value={workoutType} onValueChange={setWorkoutType}>
              <SelectTrigger className="bg-secondary border-border">
                <SelectValue placeholder="Select type (optional)" />
              </SelectTrigger>
              <SelectContent>
                {workoutTypesForDiscipline.map((wt) => (
                  <SelectItem key={wt.key} value={wt.label}>
                    {wt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-3">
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
                Duration
              </Label>
              <Input
                type="text"
                value={durationHms}
                onChange={(e) => setDurationHms(e.target.value)}
                placeholder="00:00:00"
                className="bg-secondary border-border"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Pace
              </Label>
              <div className="h-10 flex items-center text-sm text-primary font-medium">
                {pace}
              </div>
            </div>
          </div>

          {(discipline === "run" || discipline === "bike") && (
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

          <Button
            className="w-full"
            disabled={!distanceKm || !durationHms || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Save Session
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default LogSessionDialog;
