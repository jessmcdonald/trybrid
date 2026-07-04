import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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
import { Plus, X, Loader2, Trash2, BookOpen, Pencil } from "lucide-react";
import ExerciseCombobox from "@/components/ExerciseCombobox";
import { STRENGTH_TYPES } from "@/components/build-plan/constants";

interface TemplateExercise {
  id: string;
  name: string;
  default_sets: number;
  default_reps: number;
  default_weight_kg: number;
}

type DialogMode = "list" | "create" | "edit";

const ManageTemplatesDialog = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<DialogMode>("list");
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newWorkoutType, setNewWorkoutType] = useState("");
  const [newExercises, setNewExercises] = useState<TemplateExercise[]>([]);

  const { data: templates, isLoading } = useQuery({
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

  const resetForm = () => {
    setMode("list");
    setEditingTemplateId(null);
    setNewName("");
    setNewWorkoutType("");
    setNewExercises([]);
  };

  const startEdit = (template: any) => {
    setEditingTemplateId(template.id);
    setNewName(template.name);
    setNewWorkoutType(template.workout_type || "");
    setNewExercises(
      (template.template_exercises as TemplateExercise[])
        ?.sort((a: any, b: any) => a.sort_order - b.sort_order)
        .map((ex: any) => ({
          id: ex.id,
          name: ex.name,
          default_sets: ex.default_sets,
          default_reps: ex.default_reps,
          default_weight_kg: ex.default_weight_kg,
        })) ?? []
    );
    setMode("edit");
  };

  const addExerciseToTemplate = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) return;
    setNewExercises((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: trimmed,
        default_sets: 3,
        default_reps: 10,
        default_weight_kg: 0,
      },
    ]);
  };

  const updateTemplateExercise = (
    id: string,
    field: "default_sets" | "default_reps" | "default_weight_kg",
    value: string
  ) => {
    const num = Math.max(0, Math.min(9999, Number(value) || 0));
    setNewExercises((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [field]: num } : e))
    );
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const name = newName.trim();
      if (!name) throw new Error("Template name required");
      if (newExercises.length === 0) throw new Error("Add at least one exercise");

      const { data: template, error: tErr } = await supabase
        .from("workout_templates")
        .insert({ user_id: user.id, name, workout_type: newWorkoutType || null })
        .select("id")
        .single();
      if (tErr) throw tErr;

      const rows = newExercises.map((ex, i) => ({
        template_id: template.id,
        name: ex.name,
        default_sets: ex.default_sets,
        default_reps: ex.default_reps,
        default_weight_kg: ex.default_weight_kg,
        sort_order: i,
      }));

      const { error: eErr } = await supabase
        .from("template_exercises")
        .insert(rows);
      if (eErr) throw eErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workout-templates"] });
      toast.success("Template saved!");
      resetForm();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!user || !editingTemplateId) throw new Error("Not authenticated");
      const name = newName.trim();
      if (!name) throw new Error("Template name required");
      if (newExercises.length === 0) throw new Error("Add at least one exercise");

      // Update template name
      const { error: tErr } = await supabase
        .from("workout_templates")
        .update({ name, workout_type: newWorkoutType || null })
        .eq("id", editingTemplateId);
      if (tErr) throw tErr;

      // Delete old exercises and re-insert
      const { error: dErr } = await supabase
        .from("template_exercises")
        .delete()
        .eq("template_id", editingTemplateId);
      if (dErr) throw dErr;

      const rows = newExercises.map((ex, i) => ({
        template_id: editingTemplateId,
        name: ex.name,
        default_sets: ex.default_sets,
        default_reps: ex.default_reps,
        default_weight_kg: ex.default_weight_kg,
        sort_order: i,
      }));

      const { error: eErr } = await supabase
        .from("template_exercises")
        .insert(rows);
      if (eErr) throw eErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workout-templates"] });
      toast.success("Template updated!");
      resetForm();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("workout_templates")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workout-templates"] });
      toast.success("Template deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const isEditing = mode === "edit";
  const isCreating = mode === "create";
  const isForm = isEditing || isCreating;
  const isPending = isEditing ? updateMutation.isPending : saveMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <BookOpen className="h-4 w-4" />
          Templates
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">
            {isEditing ? "Edit Template" : isCreating ? "New Template" : "Workout Templates"}
          </DialogTitle>
        </DialogHeader>

        {isForm ? (
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Template Name
              </Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Push Day"
                maxLength={200}
                className="bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Workout Type
              </Label>
              <Select value={newWorkoutType} onValueChange={setNewWorkoutType}>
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

            {newExercises.map((ex) => (
              <div
                key={ex.id}
                className="bg-secondary/50 border border-border rounded-lg p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <p className="text-foreground font-semibold text-sm">{ex.name}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setNewExercises((prev) => prev.filter((e) => e.id !== ex.id))
                    }
                    className="text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-[10px] text-muted-foreground uppercase">Sets</Label>
                    <Input
                      type="number"
                      min={0}
                      value={ex.default_sets || ""}
                      onChange={(e) =>
                        updateTemplateExercise(ex.id, "default_sets", e.target.value)
                      }
                      className="bg-card border-border h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground uppercase">Reps</Label>
                    <Input
                      type="number"
                      min={0}
                      value={ex.default_reps || ""}
                      onChange={(e) =>
                        updateTemplateExercise(ex.id, "default_reps", e.target.value)
                      }
                      className="bg-card border-border h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground uppercase">Weight (kg)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      value={ex.default_weight_kg || ""}
                      onChange={(e) =>
                        updateTemplateExercise(ex.id, "default_weight_kg", e.target.value)
                      }
                      className="bg-card border-border h-8 text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}

            <ExerciseCombobox
              onSelect={addExerciseToTemplate}
              placeholder="Add exercise..."
            />

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={resetForm}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                disabled={!newName.trim() || newExercises.length === 0 || isPending}
                onClick={() => isEditing ? updateMutation.mutate() : saveMutation.mutate()}
              >
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {isEditing ? "Update Template" : "Save Template"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 mt-2">
            <Button
              variant="outline"
              className="w-full gap-1.5"
              onClick={() => setMode("create")}
            >
              <Plus className="h-4 w-4" />
              Create Template
            </Button>

            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 text-primary animate-spin" />
              </div>
            ) : !templates?.length ? (
              <p className="text-center text-muted-foreground text-sm py-6">
                No templates yet. Create one to speed up your logging.
              </p>
            ) : (
              templates.map((t) => (
                <div
                  key={t.id}
                  className="bg-secondary/50 border border-border rounded-lg p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-foreground font-semibold">{t.name}</p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        className="text-muted-foreground hover:text-foreground transition-colors p-1"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(t.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(t.template_exercises as TemplateExercise[])
                      ?.sort((a: any, b: any) => a.sort_order - b.sort_order)
                      .map((ex: TemplateExercise) => (
                        <span
                          key={ex.id}
                          className="text-xs bg-card border border-border rounded-md px-2 py-1 text-muted-foreground"
                        >
                          {ex.name} · {ex.default_sets}×{ex.default_reps}
                          {ex.default_weight_kg > 0 && ` @ ${ex.default_weight_kg}kg`}
                        </span>
                      ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ManageTemplatesDialog;
