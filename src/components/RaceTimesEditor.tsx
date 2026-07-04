import { useState, useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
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
import { Loader2, Pencil, Timer } from "lucide-react";
import { RACE_DISTANCES } from "@/components/build-plan/constants";

const DISTANCE_OPTIONS = [
  { key: "full", label: "Full Distance (Ironman)" },
  { key: "middle", label: "Middle Distance (70.3)" },
  { key: "t100", label: "T100" },
  { key: "olympic", label: "Olympic" },
  { key: "sprint", label: "Sprint" },
  { key: "supersprint", label: "Super Sprint" },
];

function secondsToHms(totalSec: number): string {
  if (!totalSec || totalSec <= 0) return "";
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function hmsToSeconds(hms: string): number {
  if (!hms) return 0;
  const parts = hms.split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function formatSecondsDisplay(sec: number): string {
  if (!sec || sec <= 0) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function calcLegPace(discipline: string, seconds: number, distanceKm: number): string {
  if (!seconds || seconds <= 0 || !distanceKm || distanceKm <= 0) return "";
  if (discipline === "swim") {
    const secPer100 = seconds / (distanceKm * 10);
    const m = Math.floor(secPer100 / 60);
    const s = Math.round(secPer100 % 60);
    return `${m}:${String(s).padStart(2, "0")}/100m`;
  }
  if (discipline === "bike") {
    const hours = seconds / 3600;
    return `${(distanceKm / hours).toFixed(1)} km/h`;
  }
  // run
  const secPerKm = seconds / distanceKm;
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s).padStart(2, "0")}/km`;
}

interface RaceTimesRow {
  id: string;
  goal_id: string;
  time_type: string;
  swim_seconds: number;
  t1_seconds: number;
  bike_seconds: number;
  t2_seconds: number;
  run_seconds: number;
}

// Inline editor (always visible on the training plan page)
export function RaceTimesDisplay({
  goalId,
  raceDistance,
}: {
  goalId: string;
  raceDistance?: string | null;
}) {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);

  const { data: raceTimes } = useQuery({
    queryKey: ["race_times", goalId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("race_times")
        .select("*")
        .eq("goal_id", goalId);
      if (error) throw error;
      return data as RaceTimesRow[];
    },
  });

  const target = raceTimes?.find((r) => r.time_type === "target");

  const dist = raceDistance ? RACE_DISTANCES[raceDistance] : null;

  if (!target) {
    return (
      <div className="bg-secondary/50 border border-border rounded-lg p-3">
        <button
          onClick={() => setEditOpen(true)}
          className="flex items-center gap-2 text-xs text-primary hover:underline font-semibold"
        >
          <Timer className="h-3.5 w-3.5" />
          Add target times
        </button>
        <RaceTimesEditorDialog
          goalId={goalId}
          open={editOpen}
          onOpenChange={setEditOpen}
          timeType="target"
          existing={null}
          raceDistance={raceDistance}
        />
      </div>
    );
  }

  const totalTarget =
    target.swim_seconds + target.t1_seconds + target.bike_seconds + target.t2_seconds + target.run_seconds;

  const legs = [
    { label: "Swim", sec: target.swim_seconds, disc: "swim", km: dist?.swim },
    { label: "T1", sec: target.t1_seconds, disc: "t1", km: 0 },
    { label: "Bike", sec: target.bike_seconds, disc: "bike", km: dist?.bike },
    { label: "T2", sec: target.t2_seconds, disc: "t2", km: 0 },
    { label: "Run", sec: target.run_seconds, disc: "run", km: dist?.run },
  ];

  return (
    <div className="bg-secondary/50 border border-border rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-semibold text-foreground">
            Target: {formatSecondsDisplay(totalTarget)}
          </span>
        </div>
        <button
          onClick={() => setEditOpen(true)}
          className="text-muted-foreground hover:text-primary transition-colors p-1"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {legs.map((leg) => {
          if (!leg.sec) return null;
          const pace = leg.km ? calcLegPace(leg.disc, leg.sec, leg.km) : "";
          return (
            <span key={leg.label} className="text-[10px] text-muted-foreground bg-background border border-border rounded px-2 py-0.5">
              {leg.label}: {formatSecondsDisplay(leg.sec)}
              {pace && <span className="text-primary/70 ml-1">({pace})</span>}
            </span>
          );
        })}
      </div>
      <RaceTimesEditorDialog
        goalId={goalId}
        open={editOpen}
        onOpenChange={setEditOpen}
        timeType="target"
        existing={target}
        raceDistance={raceDistance}
      />
    </div>
  );
}

// Completion dialog for entering actual times
export function RaceCompletionDialog({
  goalId,
  open,
  onOpenChange,
  raceDistance,
  onComplete,
}: {
  goalId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  raceDistance?: string | null;
  onComplete: () => void;
}) {
  const queryClient = useQueryClient();

  const { data: raceTimes } = useQuery({
    queryKey: ["race_times", goalId],
    queryFn: async () => {
      const { data, error } = await supabase.from("race_times").select("*").eq("goal_id", goalId);
      if (error) throw error;
      return data as RaceTimesRow[];
    },
  });

  const target = raceTimes?.find((r) => r.time_type === "target");
  const existing = raceTimes?.find((r) => r.time_type === "actual");

  const [swim, setSwim] = useState("");
  const [t1, setT1] = useState("");
  const [bike, setBike] = useState("");
  const [t2, setT2] = useState("");
  const [run, setRun] = useState("");

  useEffect(() => {
    if (existing) {
      setSwim(secondsToHms(existing.swim_seconds));
      setT1(secondsToHms(existing.t1_seconds));
      setBike(secondsToHms(existing.bike_seconds));
      setT2(secondsToHms(existing.t2_seconds));
      setRun(secondsToHms(existing.run_seconds));
    }
  }, [existing]);

  const dist = raceDistance ? RACE_DISTANCES[raceDistance] : null;

  const legs = [
    { label: "Swim", value: swim, set: setSwim, disc: "swim", km: dist?.swim },
    { label: "T1", value: t1, set: setT1, disc: "t1", km: 0 },
    { label: "Bike", value: bike, set: setBike, disc: "bike", km: dist?.bike },
    { label: "T2", value: t2, set: setT2, disc: "t2", km: 0 },
    { label: "Run", value: run, set: setRun, disc: "run", km: dist?.run },
  ];

  const totalActualSec = legs.reduce((s, l) => s + hmsToSeconds(l.value), 0);
  const totalTargetSec = target
    ? target.swim_seconds + target.t1_seconds + target.bike_seconds + target.t2_seconds + target.run_seconds
    : 0;

  const saveMutation = useMutation({
    mutationFn: async () => {
      const row = {
        goal_id: goalId,
        time_type: "actual" as const,
        swim_seconds: hmsToSeconds(swim),
        t1_seconds: hmsToSeconds(t1),
        bike_seconds: hmsToSeconds(bike),
        t2_seconds: hmsToSeconds(t2),
        run_seconds: hmsToSeconds(run),
      };
      if (existing) {
        const { error } = await supabase.from("race_times").update(row).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("race_times").insert(row);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["race_times"] });
      onComplete();
      onOpenChange(false);
      toast.success("Race completed! 🎉");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">Enter Race Times</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          {legs.map((leg) => {
            const sec = hmsToSeconds(leg.value);
            const pace = leg.km ? calcLegPace(leg.disc, sec, leg.km) : "";
            const targetSec = target
              ? leg.disc === "swim" ? target.swim_seconds
              : leg.disc === "t1" ? target.t1_seconds
              : leg.disc === "bike" ? target.bike_seconds
              : leg.disc === "t2" ? target.t2_seconds
              : target.run_seconds
              : 0;
            const diff = sec && targetSec ? sec - targetSec : null;

            return (
              <div key={leg.label} className="space-y-1">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">{leg.label}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="text"
                    placeholder="hh:mm:ss"
                    value={leg.value}
                    onChange={(e) => leg.set(e.target.value)}
                    className="bg-secondary border-border h-9 flex-1"
                  />
                  {pace && <span className="text-xs text-primary font-medium whitespace-nowrap">{pace}</span>}
                  {diff !== null && (
                    <span className={`text-xs font-medium whitespace-nowrap ${diff <= 0 ? "text-green-400" : "text-red-400"}`}>
                      {diff <= 0 ? "−" : "+"}{formatSecondsDisplay(Math.abs(diff))}
                    </span>
                  )}
                </div>
                {targetSec > 0 && (
                  <p className="text-[10px] text-muted-foreground">Target: {formatSecondsDisplay(targetSec)}</p>
                )}
              </div>
            );
          })}

          <div className="border-t border-border pt-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">
              Total: {formatSecondsDisplay(totalActualSec)}
            </span>
            {totalTargetSec > 0 && totalActualSec > 0 && (
              <span className={`text-sm font-medium ${totalActualSec <= totalTargetSec ? "text-green-400" : "text-red-400"}`}>
                {totalActualSec <= totalTargetSec ? "−" : "+"}{formatSecondsDisplay(Math.abs(totalActualSec - totalTargetSec))} vs target
              </span>
            )}
          </div>

          <Button
            className="w-full"
            disabled={totalActualSec <= 0 || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
            Save & Complete Race
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Reusable editor dialog for target times (used from CreateRaceDialog and inline edit)
export function RaceTimesEditorDialog({
  goalId,
  open,
  onOpenChange,
  timeType,
  existing,
  raceDistance,
}: {
  goalId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  timeType: "target" | "actual";
  existing?: RaceTimesRow | null;
  raceDistance?: string | null;
}) {
  const queryClient = useQueryClient();
  const [swim, setSwim] = useState("");
  const [t1, setT1] = useState("");
  const [bike, setBike] = useState("");
  const [t2, setT2] = useState("");
  const [run, setRun] = useState("");
  const [localDistance, setLocalDistance] = useState(raceDistance || "");

  useEffect(() => {
    if (existing) {
      setSwim(secondsToHms(existing.swim_seconds));
      setT1(secondsToHms(existing.t1_seconds));
      setBike(secondsToHms(existing.bike_seconds));
      setT2(secondsToHms(existing.t2_seconds));
      setRun(secondsToHms(existing.run_seconds));
    } else {
      setSwim(""); setT1(""); setBike(""); setT2(""); setRun("");
    }
    setLocalDistance(raceDistance || "");
  }, [existing, open, raceDistance]);

  const effectiveDistance = raceDistance || localDistance;
  const dist = effectiveDistance ? RACE_DISTANCES[effectiveDistance] : null;

  const legs = [
    { label: "Swim", value: swim, set: setSwim, disc: "swim", km: dist?.swim },
    { label: "T1", value: t1, set: setT1, disc: "t1", km: 0 },
    { label: "Bike", value: bike, set: setBike, disc: "bike", km: dist?.bike },
    { label: "T2", value: t2, set: setT2, disc: "t2", km: 0 },
    { label: "Run", value: run, set: setRun, disc: "run", km: dist?.run },
  ];

  const totalSec = legs.reduce((s, l) => s + hmsToSeconds(l.value), 0);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const row = {
        goal_id: goalId,
        time_type: timeType,
        swim_seconds: hmsToSeconds(swim),
        t1_seconds: hmsToSeconds(t1),
        bike_seconds: hmsToSeconds(bike),
        t2_seconds: hmsToSeconds(t2),
        run_seconds: hmsToSeconds(run),
      };
      if (existing) {
        const { error } = await supabase.from("race_times").update(row).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("race_times").insert(row);
        if (error) throw error;
      }
      // If user selected a distance and it wasn't stored, save it to description
      if (!raceDistance && localDistance) {
        const { data: goal } = await supabase.from("goals").select("description").eq("id", goalId).single();
        const currentDesc = goal?.description || "";
        if (!currentDesc.includes("distance:")) {
          const newDesc = [currentDesc, `distance:${localDistance}`].filter(Boolean).join("\n");
          await supabase.from("goals").update({ description: newDesc }).eq("id", goalId);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["race_times"] });
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      onOpenChange(false);
      toast.success("Times saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            {timeType === "target" ? "Target Times" : "Actual Times"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          {!raceDistance && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Race Distance</Label>
              <Select value={localDistance} onValueChange={setLocalDistance}>
                <SelectTrigger className="bg-secondary border-border">
                  <SelectValue placeholder="Select distance for pace calculation" />
                </SelectTrigger>
                <SelectContent>
                  {DISTANCE_OPTIONS.map((d) => (
                    <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {legs.map((leg) => {
            const sec = hmsToSeconds(leg.value);
            const pace = leg.km ? calcLegPace(leg.disc, sec, leg.km) : "";
            const distLabel = leg.km ? `${leg.km} km` : "";
            return (
              <div key={leg.label} className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">{leg.label}</Label>
                  {distLabel && <span className="text-[10px] text-muted-foreground">{distLabel}</span>}
                </div>
                <div className="flex items-center gap-3">
                  <Input
                    type="text"
                    placeholder="hh:mm:ss"
                    value={leg.value}
                    onChange={(e) => leg.set(e.target.value)}
                    className="bg-secondary border-border h-9 flex-1"
                  />
                  {pace && <span className="text-xs text-primary font-medium whitespace-nowrap">{pace}</span>}
                </div>
              </div>
            );
          })}
          <div className="border-t border-border pt-3">
            <span className="text-sm font-semibold text-foreground">
              Total: {totalSec > 0 ? formatSecondsDisplay(totalSec) : "—"}
            </span>
          </div>
          <Button
            className="w-full"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Inline target times form for CreateRaceDialog (before the goal is saved)
export function RaceTimesInlineForm({
  raceDistance,
  swimHms,
  setSwimHms,
  t1Hms,
  setT1Hms,
  bikeHms,
  setBikeHms,
  t2Hms,
  setT2Hms,
  runHms,
  setRunHms,
}: {
  raceDistance?: string | null;
  swimHms: string;
  setSwimHms: (v: string) => void;
  t1Hms: string;
  setT1Hms: (v: string) => void;
  bikeHms: string;
  setBikeHms: (v: string) => void;
  t2Hms: string;
  setT2Hms: (v: string) => void;
  runHms: string;
  setRunHms: (v: string) => void;
}) {
  const dist = raceDistance ? RACE_DISTANCES[raceDistance] : null;

  const legs = [
    { label: "Swim", value: swimHms, set: setSwimHms, disc: "swim", km: dist?.swim },
    { label: "T1", value: t1Hms, set: setT1Hms, disc: "t1", km: 0 },
    { label: "Bike", value: bikeHms, set: setBikeHms, disc: "bike", km: dist?.bike },
    { label: "T2", value: t2Hms, set: setT2Hms, disc: "t2", km: 0 },
    { label: "Run", value: runHms, set: setRunHms, disc: "run", km: dist?.run },
  ];

  const totalSec = legs.reduce((s, l) => s + hmsToSeconds(l.value), 0);

  return (
    <div className="space-y-3">
      <Label className="text-muted-foreground text-xs uppercase tracking-wider">
        Target Times (optional)
      </Label>
      {legs.map((leg) => {
        const sec = hmsToSeconds(leg.value);
        const pace = leg.km ? calcLegPace(leg.disc, sec, leg.km) : "";
        return (
          <div key={leg.label} className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-10">{leg.label}</span>
            <Input
              type="text"
              placeholder="hh:mm:ss"
              value={leg.value}
              onChange={(e) => leg.set(e.target.value)}
              className="bg-secondary border-border h-9 flex-1"
            />
            {pace && <span className="text-xs text-primary font-medium whitespace-nowrap">{pace}</span>}
          </div>
        );
      })}
      {totalSec > 0 && (
        <p className="text-xs text-foreground font-semibold">
          Total: {formatSecondsDisplay(totalSec)}
        </p>
      )}
    </div>
  );
}
