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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { Plus, Loader2, CalendarIcon } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type GoalMetric = Database["public"]["Enums"]["goal_metric"];

const ALL_METRIC_OPTIONS: { value: GoalMetric; label: string; unit: string; context: "gym" | "triathlon" | "both" }[] = [
  { value: "run_km_week", label: "Run km / week", unit: "km", context: "triathlon" },
  { value: "bike_km_week", label: "Bike km / week", unit: "km", context: "triathlon" },
  { value: "swim_km_week", label: "Swim km / week", unit: "km", context: "triathlon" },
  { value: "run_km_total", label: "Run km (total)", unit: "km", context: "triathlon" },
  { value: "bike_km_total", label: "Bike km (total)", unit: "km", context: "triathlon" },
  { value: "swim_km_total", label: "Swim km (total)", unit: "km", context: "triathlon" },
  { value: "bench_press_kg", label: "Bench Press max", unit: "kg", context: "gym" },
  { value: "squat_kg", label: "Squat max", unit: "kg", context: "gym" },
  { value: "deadlift_kg", label: "Deadlift max", unit: "kg", context: "gym" },
  { value: "workout_count_week", label: "Workouts / week", unit: "sessions", context: "both" },
  { value: "custom", label: "Custom metric", unit: "", context: "both" },
];

export type GoalContext = "gym" | "triathlon";

interface CreateGoalDialogProps {
  context?: GoalContext;
  trigger?: React.ReactNode;
}

const CreateGoalDialog = ({ context, trigger }: CreateGoalDialogProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState<Date | undefined>();
  const [metric, setMetric] = useState<GoalMetric | "">("");
  const [targetValue, setTargetValue] = useState("");
  const [customUnit, setCustomUnit] = useState("");

  const metricOptions = context
    ? ALL_METRIC_OPTIONS.filter((m) => m.context === context || m.context === "both")
    : ALL_METRIC_OPTIONS;

  const selectedMetric = ALL_METRIC_OPTIONS.find((m) => m.value === metric);
  const unit = metric === "custom" ? customUnit : selectedMetric?.unit ?? "";

  const resetForm = () => {
    setName("");
    setDescription("");
    setMetric("");
    setTargetValue("");
    setCustomUnit("");
    setDeadline(undefined);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      if (!name.trim()) throw new Error("Goal name is required");
      if (!metric) throw new Error("Select a metric");

      const tv = Number(targetValue);
      if (!tv || tv <= 0) throw new Error("Enter a valid target value");

      const { error } = await supabase.from("goals").insert({
        user_id: user.id,
        type: "target",
        name: name.trim(),
        description: description.trim() || null,
        metric: metric as GoalMetric,
        target_value: tv,
        unit,
        deadline: deadline ? format(deadline, "yyyy-MM-dd") : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      toast.success("Goal created!");
      resetForm();
      setOpen(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetForm();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" />
            Add Goal
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">
            New {context === "gym" ? "Gym" : context === "triathlon" ? "Triathlon" : ""} Goal
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Name */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Goal Name
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                context === "gym"
                  ? "e.g. Bench press 100kg"
                  : context === "triathlon"
                  ? "e.g. Run 20km per week"
                  : "e.g. Hit a new PR"
              }
              maxLength={200}
              className="bg-secondary border-border"
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Description (optional)
            </Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Why this goal matters..."
              maxLength={500}
              className="bg-secondary border-border resize-none h-16"
            />
          </div>

          {/* Metric */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Metric
            </Label>
            <Select
              value={metric}
              onValueChange={(v) => setMetric(v as GoalMetric)}
            >
              <SelectTrigger className="bg-secondary border-border">
                <SelectValue placeholder="Select a metric" />
              </SelectTrigger>
              <SelectContent>
                {metricOptions.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {metric === "custom" && (
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Unit
              </Label>
              <Input
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value)}
                placeholder="e.g. reps, laps, hours"
                maxLength={50}
                className="bg-secondary border-border"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Target Value
              </Label>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder="0"
                className="bg-secondary border-border"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Deadline
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal bg-secondary border-border",
                      !deadline && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="h-4 w-4" />
                    {deadline ? format(deadline, "MMM d, yyyy") : "Optional"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={deadline}
                    onSelect={setDeadline}
                    disabled={(d) => d < new Date()}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <Button
            className="w-full"
            disabled={!name.trim() || !metric || !targetValue || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Create Goal
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateGoalDialog;
