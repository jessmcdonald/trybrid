import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, X, Loader2, ChevronLeft, BookOpen, CalendarIcon } from "lucide-react";
import ExerciseCombobox from "@/components/ExerciseCombobox";
import { usePRCheck, type PRResult } from "@/hooks/usePRCheck";
import PRCelebration from "@/components/PRCelebration";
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

type DialogStep = "choose" | "manual";

const NewWorkoutDialog = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<DialogStep>("choose");
  const [workoutName, setWorkoutName] = useState("");
  const [workoutDate, setWorkoutDate] = useState<Date>(new Date());
  const [workoutType, setWorkoutType] = useState("");
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [prResults, setPrResults] = useState<PRResult[]>([]);
  const [currentPrIndex, setCurrentPrIndex] = useState(0);
  const { checkGymPRs } = usePRCheck();

  // Fetch templates
  const { data: templates } = useQuery({
    queryKey: ["workout-templates", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("workout_templates")
        .select("*, template_exercises(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user && open,
  });

  const resetForm = useCallback(() => {
    setWorkoutName("");
    setWorkoutDate(new Date());
    setWorkoutType("");
    setExercises([]);
    setStep("choose");
  }, []);

  const loadTemplate = (template: any) => {
    setWorkoutName(template.name);
    setWorkoutType(template.workout_type || "");
    const exs: ExerciseEntry[] = (template.template_exercises as any[])
      ?.sort((a: any, b: any) => a.sort_order - b.sort_order)
      .map((te: any) => ({
        id: crypto.randomUUID(),
        name: te.name,
        grip: "pronated",
        sets: Array.from({ length: te.default_sets }, () => ({
          reps: te.default_reps,
          weight: Number(te.default_weight_kg),
        })),
      })) ?? [];
    setExercises(exs);
    setStep("manual");
  };

  const addExercise = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) return;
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

  const removeExercise = (id: string) => {
    setExercises((prev) => prev.filter((e) => e.id !== id));
  };

  const addSet = (exerciseId: string) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exerciseId
          ? { ...e, sets: [...e.sets, { reps: 0, weight: 0 }] }
          : e
      )
    );
  };

  const removeSet = (exerciseId: string, setIndex: number) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exerciseId
          ? { ...e, sets: e.sets.filter((_, i) => i !== setIndex) }
          : e
      )
    );
  };

  const updateSet = (
    exerciseId: string,
    setIndex: number,
    field: "reps" | "weight",
    value: string
  ) => {
    const num = Math.max(0, Math.min(9999, Number(value) || 0));
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exerciseId
          ? {
              ...e,
              sets: e.sets.map((s, i) =>
                i === setIndex ? { ...s, [field]: num } : s
              ),
            }
          : e
      )
    );
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const name = workoutName.trim() || format(workoutDate, "EEEE, MMM d");
      if (name.length > 200) throw new Error("Workout name too long");
      if (!workoutType) throw new Error("Select a workout type");
      if (exercises.length === 0) throw new Error("Add at least one exercise");

      const { data: workout, error: workoutErr } = await supabase
        .from("workouts")
        .insert({ user_id: user.id, name, date: format(workoutDate, "yyyy-MM-dd"), workout_type: workoutType })
        .select("id")
        .single();
      if (workoutErr) throw workoutErr;

      const exerciseRows = exercises.flatMap((ex) =>
        ex.sets.map((s) => ({
          workout_id: workout.id,
          name: ex.name,
          sets: 1,
          reps: s.reps,
          weight_kg: s.weight,
          grip: ex.grip || null,
        }))
      );

      if (exerciseRows.length > 0) {
        const { error: exErr } = await supabase
          .from("exercises")
          .insert(exerciseRows);
        if (exErr) throw exErr;
      }
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["workouts"] });
      queryClient.invalidateQueries({ queryKey: ["personal-records"] });
      // Check gym PRs
      const prs = await checkGymPRs(exercises);
      if (prs.length > 0) {
        setPrResults(prs);
        setCurrentPrIndex(0);
      }
      toast.success("Workout saved!");
      resetForm();
      setOpen(false);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const hasTemplates = (templates?.length ?? 0) > 0;

  const handlePrDismiss = () => {
    if (currentPrIndex < prResults.length - 1) {
      setCurrentPrIndex((i) => i + 1);
    } else {
      setPrResults([]);
      setCurrentPrIndex(0);
    }
  };

  return (
    <>
    <PRCelebration
      prResult={prResults.length > 0 ? prResults[currentPrIndex] : null}
      onDismiss={handlePrDismiss}
    />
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
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">
            {step === "choose" ? "Log Session" : "Log Session"}
          </DialogTitle>
        </DialogHeader>

        {/* Step: Choose template or manual */}
        {step === "choose" && (
          <div className="space-y-4 mt-2">
            <Button
              variant="outline"
              className="w-full h-auto py-4 flex flex-col items-center gap-2"
              onClick={() => setStep("manual")}
            >
              <Plus className="h-5 w-5 text-primary" />
              <span className="font-semibold">Start from Scratch</span>
              <span className="text-xs text-muted-foreground font-normal">
                Add exercises manually
              </span>
            </Button>

            {hasTemplates && (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                    Or use a template
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                <div className="space-y-2">
                  {templates!.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => loadTemplate(t)}
                      className="w-full text-left bg-secondary/50 border border-border rounded-lg p-4 hover:border-primary/40 transition-colors space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <p className="text-foreground font-semibold text-sm">
                          {t.name}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(t.template_exercises as any[])
                          ?.sort((a: any, b: any) => a.sort_order - b.sort_order)
                          .map((ex: any) => (
                            <span
                              key={ex.id}
                              className="text-xs bg-card border border-border rounded-md px-2 py-0.5 text-muted-foreground"
                            >
                              {ex.name}
                            </span>
                          ))}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {!hasTemplates && (
              <p className="text-center text-muted-foreground text-xs">
                Tip: Create templates from the Templates button to speed up logging.
              </p>
            )}
          </div>
        )}

        {/* Step: Manual entry */}
        {step === "manual" && (
          <div className="space-y-6 mt-2">
            {hasTemplates && (
              <button
                type="button"
                onClick={() => {
                  setStep("choose");
                  setExercises([]);
                  setWorkoutName("");
                }}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                Back to templates
              </button>
            )}

            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Date
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal bg-secondary border-border",
                      !workoutDate && "text-muted-foreground"
                    )}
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
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Workout Name
              </Label>
              <Input
                value={workoutName}
                onChange={(e) => setWorkoutName(e.target.value)}
                placeholder={format(workoutDate, "EEEE, MMM d")}
                maxLength={200}
                className="bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Workout Type
              </Label>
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

            {/* Exercises List */}
            {exercises.map((exercise) => (
              <div
                key={exercise.id}
                className="bg-secondary/50 border border-border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-foreground font-semibold text-sm">
                    {exercise.name}
                  </p>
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
                    <button
                      type="button"
                      onClick={() => removeExercise(exercise.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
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
                    <div
                      key={si}
                      className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-center"
                    >
                      <span className="w-6 text-center text-xs text-muted-foreground font-semibold">
                        {si + 1}
                      </span>
                      <Input
                        type="number"
                        min={0}
                        max={9999}
                        value={set.reps || ""}
                        onChange={(e) =>
                          updateSet(exercise.id, si, "reps", e.target.value)
                        }
                        placeholder="0"
                        className="bg-card border-border h-9 text-sm"
                      />
                      <Input
                        type="number"
                        min={0}
                        max={9999}
                        step={0.5}
                        value={set.weight || ""}
                        onChange={(e) =>
                          updateSet(exercise.id, si, "weight", e.target.value)
                        }
                        placeholder="0"
                        className="bg-card border-border h-9 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => removeSet(exercise.id, si)}
                        className="w-6 text-muted-foreground hover:text-destructive transition-colors"
                        disabled={exercise.sets.length <= 1}
                      >
                        <X className="h-3.5 w-3.5 mx-auto" />
                      </button>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-primary"
                  onClick={() => addSet(exercise.id)}
                >
                  + Add Set
                </Button>
              </div>
            ))}

            {/* Add Exercise via Combobox */}
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Add Exercise
              </Label>
              <ExerciseCombobox onSelect={addExercise} />
            </div>

            <Button
              className="w-full"
              disabled={exercises.length === 0 || !workoutType || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Save Workout
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
};

export default NewWorkoutDialog;
