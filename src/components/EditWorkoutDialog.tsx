import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Trash2, Pencil, X, CalendarIcon } from "lucide-react";
import ExerciseCombobox from "@/components/ExerciseCombobox";
import { STRENGTH_TYPES, GRIP_OPTIONS } from "@/components/build-plan/constants";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface WorkoutSet {
  reps: number;
  weight: number;
}

interface ExerciseEntry {
  id: string;
  name: string;
  grip: string;
  sets: WorkoutSet[];
}

interface WorkoutWithExercises {
  id: string;
  name: string;
  date: string;
  workout_type: string | null;
  notes: string | null;
  exercises: { id: string; name: string; sets: number; reps: number; weight_kg: number; grip?: string | null }[];
}

interface Props {
  workout: WorkoutWithExercises | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

function groupExercises(rows?: WorkoutWithExercises["exercises"]): ExerciseEntry[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const map = new Map<string, ExerciseEntry>();
  for (const row of rows) {
    const groupKey = `${row.name}::${row.grip ?? "pronated"}`;
    const existing = map.get(groupKey);
    if (existing) {
      existing.sets.push({ reps: row.reps, weight: Number(row.weight_kg) });
    } else {
      map.set(groupKey, {
        id: crypto.randomUUID(),
        name: row.name,
        grip: row.grip ?? "pronated",
        sets: [{ reps: row.reps, weight: Number(row.weight_kg) }],
      });
    }
  }
  return Array.from(map.values());
}

const EditWorkoutDialog = ({ workout, open, onOpenChange }: Props) => {
  const queryClient = useQueryClient();
  const [workoutName, setWorkoutName] = useState("");
  const [workoutDate, setWorkoutDate] = useState<Date>(new Date());
  const [workoutType, setWorkoutType] = useState("");
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);

  useEffect(() => {
    if (workout) {
      setWorkoutName(workout.name);
      setWorkoutDate(new Date(workout.date + "T12:00:00"));
      setWorkoutType(workout.workout_type || "");
      setExercises(groupExercises(workout.exercises));
    }
  }, [workout]);

  const addExercise = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setExercises((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name: trimmed, grip: "pronated", sets: [{ reps: 0, weight: 0 }] },
    ]);
  };

  const updateGrip = (exerciseId: string, grip: string) => {
    setExercises((prev) =>
      prev.map((e) => (e.id === exerciseId ? { ...e, grip } : e))
    );
  };

  const removeExercise = (id: string) => setExercises((prev) => prev.filter((e) => e.id !== id));

  const addSet = (exerciseId: string) =>
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exerciseId ? { ...e, sets: [...e.sets, { reps: 0, weight: 0 }] } : e
      )
    );

  const removeSet = (exerciseId: string, setIndex: number) =>
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exerciseId ? { ...e, sets: e.sets.filter((_, i) => i !== setIndex) } : e
      )
    );

  const updateSet = (exerciseId: string, setIndex: number, field: "reps" | "weight", value: string) => {
    const num = Math.max(0, Math.min(9999, Number(value) || 0));
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exerciseId
          ? { ...e, sets: e.sets.map((s, i) => (i === setIndex ? { ...s, [field]: num } : s)) }
          : e
      )
    );
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!workout) throw new Error("No workout");
      const name = workoutName.trim() || format(workoutDate, "EEEE, MMM d");
      if (!workoutType) throw new Error("Select a workout type");

      const { error: workoutErr } = await supabase
        .from("workouts")
        .update({ name, date: format(workoutDate, "yyyy-MM-dd"), workout_type: workoutType })
        .eq("id", workout.id);
      if (workoutErr) throw workoutErr;

      // Delete old exercises and re-insert
      const { error: delErr } = await supabase.from("exercises").delete().eq("workout_id", workout.id);
      if (delErr) throw delErr;

      const rows = exercises.flatMap((ex) =>
        ex.sets.map((s) => ({
          workout_id: workout.id,
          name: ex.name,
          sets: 1,
          reps: s.reps,
          weight_kg: s.weight,
          grip: ex.grip || null,
        }))
      );
      if (rows.length > 0) {
        const { error: insErr } = await supabase.from("exercises").insert(rows);
        if (insErr) throw insErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workouts"] });
      queryClient.invalidateQueries({ queryKey: ["personal-records"] });
      toast.success("Workout updated");
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!workout) throw new Error("No workout");
      const { error } = await supabase.from("workouts").delete().eq("id", workout.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workouts"] });
      toast.success("Workout deleted");
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const isPending = updateMutation.isPending || deleteMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">Edit Workout</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-2">
          {/* Date */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn("w-full justify-start text-left font-normal bg-secondary border-border")}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(workoutDate, "EEEE, MMM d, yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={workoutDate}
                  onSelect={(d) => d && setWorkoutDate(d)}
                  initialFocus
                  className="p-3 pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Name */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">Workout Name</Label>
            <Input
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
              placeholder={format(workoutDate, "EEEE, MMM d")}
              maxLength={200}
              className="bg-secondary border-border"
            />
          </div>

          {/* Type */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">Workout Type</Label>
            <Select value={workoutType} onValueChange={setWorkoutType}>
              <SelectTrigger className="bg-secondary border-border">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {STRENGTH_TYPES.map((t) => (
                  <SelectItem key={t.key} value={t.label}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Exercises */}
          {exercises.map((exercise) => (
            <div key={exercise.id} className="bg-secondary/50 border border-border rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-foreground font-semibold text-sm">{exercise.name}</p>
                <div className="flex items-center gap-2">
                  <Select value={exercise.grip} onValueChange={(v) => updateGrip(exercise.id, v)}>
                    <SelectTrigger className="h-7 text-[10px] w-auto min-w-[100px] bg-card border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {GRIP_OPTIONS.map((g) => (
                        <SelectItem key={g.key} value={g.key} className="text-xs">{g.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <button type="button" onClick={() => removeExercise(exercise.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 text-xs text-muted-foreground uppercase tracking-wider px-1">
                  <span className="w-6">Set</span>
                  <span>Reps</span>
                  <span>Weight (kg)</span>
                  <span className="w-6" />
                </div>
                {exercise.sets.map((set, si) => (
                  <div key={si} className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
                    <span className="w-6 text-center text-xs text-muted-foreground font-semibold">{si + 1}</span>
                    <Input type="number" min={0} max={9999} value={set.reps || ""} onChange={(e) => updateSet(exercise.id, si, "reps", e.target.value)} placeholder="0" className="bg-card border-border h-9 text-sm" />
                    <Input type="number" min={0} max={9999} step={0.5} value={set.weight || ""} onChange={(e) => updateSet(exercise.id, si, "weight", e.target.value)} placeholder="0" className="bg-card border-border h-9 text-sm" />
                    <button type="button" onClick={() => removeSet(exercise.id, si)} className="w-6 text-muted-foreground hover:text-destructive transition-colors" disabled={exercise.sets.length <= 1}>
                      <X className="h-3.5 w-3.5 mx-auto" />
                    </button>
                  </div>
                ))}
              </div>
              <Button type="button" variant="ghost" size="sm" className="text-xs text-primary" onClick={() => addSet(exercise.id)}>
                + Add Set
              </Button>
            </div>
          ))}

          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">Add Exercise</Label>
            <ExerciseCombobox onSelect={addExercise} />
          </div>
        </div>

        <DialogFooter className="flex-row gap-2 mt-4">
          <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate()} disabled={isPending} className="mr-auto">
            {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Trash2 className="h-4 w-4 mr-1" />}
            Delete
          </Button>
          <Button size="sm" onClick={() => updateMutation.mutate()} disabled={isPending || !workoutType}>
            {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Pencil className="h-4 w-4 mr-1" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditWorkoutDialog;
