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
import { RACE_DISTANCES } from "@/components/build-plan/constants";
import { RaceTimesInlineForm } from "@/components/RaceTimesEditor";

const DISTANCE_OPTIONS = [
  { key: "full", label: "Full Distance (Ironman)" },
  { key: "middle", label: "Middle Distance (70.3)" },
  { key: "t100", label: "T100" },
  { key: "olympic", label: "Olympic" },
  { key: "sprint", label: "Sprint" },
  { key: "supersprint", label: "Super Sprint" },
];

function hmsToSeconds(hms: string): number {
  if (!hms) return 0;
  const parts = hms.split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

const CreateRaceDialog = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState<Date | undefined>();
  const [raceDistance, setRaceDistance] = useState("");

  // Target times
  const [swimHms, setSwimHms] = useState("");
  const [t1Hms, setT1Hms] = useState("");
  const [bikeHms, setBikeHms] = useState("");
  const [t2Hms, setT2Hms] = useState("");
  const [runHms, setRunHms] = useState("");

  const resetForm = () => {
    setName("");
    setDescription("");
    setDeadline(undefined);
    setRaceDistance("");
    setSwimHms("");
    setT1Hms("");
    setBikeHms("");
    setT2Hms("");
    setRunHms("");
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      if (!name.trim()) throw new Error("Race name is required");

      const { data: goal, error } = await supabase.from("goals").insert({
        user_id: user.id,
        type: "race" as any,
        name: name.trim(),
        description: [description.trim(), raceDistance ? `distance:${raceDistance}` : ""].filter(Boolean).join("\n") || null,
        deadline: deadline ? format(deadline, "yyyy-MM-dd") : null,
      }).select("id").single();
      if (error) throw error;

      // Save target times if any entered
      const totalSec = hmsToSeconds(swimHms) + hmsToSeconds(t1Hms) + hmsToSeconds(bikeHms) + hmsToSeconds(t2Hms) + hmsToSeconds(runHms);
      if (totalSec > 0) {
        const { error: timeErr } = await supabase.from("race_times").insert({
          goal_id: goal.id,
          time_type: "target",
          swim_seconds: hmsToSeconds(swimHms),
          t1_seconds: hmsToSeconds(t1Hms),
          bike_seconds: hmsToSeconds(bikeHms),
          t2_seconds: hmsToSeconds(t2Hms),
          run_seconds: hmsToSeconds(runHms),
        });
        if (timeErr) throw timeErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      toast.success("Race created!");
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
        <Button size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" />
          New Race
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">
            New Race
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Race Name
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ironman 70.3 Cascais"
              maxLength={200}
              className="bg-secondary border-border"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Race Distance
            </Label>
            <Select value={raceDistance} onValueChange={setRaceDistance}>
              <SelectTrigger className="bg-secondary border-border">
                <SelectValue placeholder="Select distance" />
              </SelectTrigger>
              <SelectContent>
                {DISTANCE_OPTIONS.map((d) => (
                  <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Description (optional)
            </Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Race details, location, etc."
              maxLength={500}
              className="bg-secondary border-border resize-none h-16"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wider">
              Race Date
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
                  {deadline ? format(deadline, "MMM d, yyyy") : "Select race date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={deadline}
                  onSelect={setDeadline}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          </div>

          <RaceTimesInlineForm
            raceDistance={raceDistance || undefined}
            swimHms={swimHms}
            setSwimHms={setSwimHms}
            t1Hms={t1Hms}
            setT1Hms={setT1Hms}
            bikeHms={bikeHms}
            setBikeHms={setBikeHms}
            t2Hms={t2Hms}
            setT2Hms={setT2Hms}
            runHms={runHms}
            setRunHms={setRunHms}
          />

          <Button
            className="w-full"
            disabled={!name.trim() || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Create Race
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateRaceDialog;
