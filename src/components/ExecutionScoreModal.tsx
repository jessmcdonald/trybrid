import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Waves, Bike, PersonStanding, Dumbbell, AlertTriangle, X, ArrowRightLeft, Pencil, Trash2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, addDays, parseISO, isSameDay } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { calcPace, minutesToHms, hmsToMinutes } from "@/lib/pace";
import { WORKOUT_TYPES } from "@/components/build-plan/constants";
import type { WeekExecutionScore, LoggedSession } from "@/lib/execution-score";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DISC_ICONS: Record<string, typeof Waves> = {
  swim: Waves, bike: Bike, run: PersonStanding, strength: Dumbbell,
};
const DISC_COLORS: Record<string, string> = {
  swim: "text-cyan-400", bike: "text-amber-400", run: "text-violet-400", strength: "text-fuchsia-400",
};
const DISC_BG: Record<string, string> = {
  swim: "bg-cyan-400/10", bike: "bg-amber-400/10", run: "bg-violet-400/10", strength: "bg-fuchsia-400/10",
};

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-400";
  if (score >= 50) return "text-amber-400";
  return "text-destructive";
}

function scoreBg(score: number) {
  if (score >= 80) return "bg-emerald-400/10 border-emerald-400/30";
  if (score >= 50) return "bg-amber-400/10 border-amber-400/30";
  return "bg-destructive/10 border-destructive/30";
}

function WorkoutPill({ discipline, type, detail, icon, onClick }: { discipline: string; type: string; detail?: string; icon?: React.ReactNode; onClick?: () => void }) {
  const Icon = DISC_ICONS[discipline];
  return (
    <div
      className={cn(
        "rounded px-1.5 py-1 border border-border/50 w-full",
        DISC_BG[discipline],
        onClick && "cursor-pointer hover:border-primary/50 transition-colors"
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-1">
        {icon}
        {!icon && Icon && <Icon className={cn("h-2.5 w-2.5 flex-shrink-0", DISC_COLORS[discipline])} />}
        <span className={cn("text-[9px] font-semibold truncate", DISC_COLORS[discipline])}>{type}</span>
        {onClick && <Pencil className="h-2 w-2 text-muted-foreground ml-auto flex-shrink-0" />}
      </div>
      {detail && <p className="text-[8px] text-muted-foreground mt-0.5">{detail}</p>}
    </div>
  );
}

type Discipline = "swim" | "bike" | "run";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  weekNumber: number;
  score: WeekExecutionScore;
  weekStartDate: Date;
  sessions: LoggedSession[];
}

const ExecutionScoreModal = ({ open, onOpenChange, weekNumber, score, weekStartDate, sessions }: Props) => {
  const queryClient = useQueryClient();
  const [editSession, setEditSession] = useState<LoggedSession | null>(null);
  const [editDistance, setEditDistance] = useState("");
  const [editDurationHms, setEditDurationHms] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editDiscipline, setEditDiscipline] = useState<Discipline>("run");
  const [editWorkoutType, setEditWorkoutType] = useState("");
  const [editElevation, setEditElevation] = useState("");

  const WORKOUT_TYPES_MAP: Record<Discipline, readonly { key: string; label: string }[]> = WORKOUT_TYPES;

  const openEdit = (s: LoggedSession) => {
    setEditSession(s);
    setEditDistance(Number(s.distance_km).toFixed(2));
    setEditDurationHms(minutesToHms(Number(s.duration_minutes)));
    setEditNotes("");
    setEditDiscipline(s.discipline as Discipline);
    setEditWorkoutType(s.workout_type ?? "");
    setEditElevation("");
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editSession?.id) throw new Error("No session");
      const { error } = await supabase
        .from("triathlon_sessions")
        .update({
          discipline: editDiscipline,
          distance_km: Number(editDistance),
          duration_minutes: hmsToMinutes(editDurationHms),
          notes: editNotes.trim() || null,
          workout_type: editWorkoutType.trim() || null,
          elevation_gain_m: Number(editElevation) || 0,
        })
        .eq("id", editSession.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["training-plan-triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions-progress"] });
      toast.success("Session updated");
      setEditSession(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!editSession?.id) throw new Error("No session");
      const { error } = await supabase
        .from("triathlon_sessions")
        .delete()
        .eq("id", editSession.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["training-plan-triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions-progress"] });
      toast.success("Session deleted");
      setEditSession(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const byDay = DAYS.map((_, dayIdx) => {
    const date = addDays(weekStartDate, dayIdx);
    const planned = score.workoutScores.filter((ws) => ws.planned.day === dayIdx);
    const actualSessions = sessions.filter((s) => isSameDay(parseISO(s.date), date));
    return { date, planned, actualSessions };
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl bg-card border-border max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Week {weekNumber} Execution Score
            </DialogTitle>
          </DialogHeader>

          {/* Overall score + summary */}
          <div className="flex items-center gap-4">
            <div className={cn("rounded-lg border px-5 py-3 text-center shrink-0", scoreBg(score.total))}>
              <p className={cn("text-3xl font-bold", scoreColor(score.total))}>{score.total}</p>
              <p className="text-[10px] text-muted-foreground">/ 100</p>
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-sm text-foreground">{score.summary}</p>
              {score.improvements.length > 0 && (
                <div className="space-y-1">
                  {score.improvements.map((imp, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                      <AlertTriangle className="h-3 w-3 text-amber-400 mt-0.5 flex-shrink-0" />
                      <span>{imp}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Day-by-day breakdown */}
          <div className="grid grid-cols-7 gap-1.5 mt-2">
            {byDay.map((day, dayIdx) => {
              const hasContent = day.planned.length > 0 || day.actualSessions.length > 0;

              return (
                <div
                  key={dayIdx}
                  className={cn(
                    "rounded-lg border p-2 min-h-[140px] flex flex-col gap-2",
                    hasContent ? "border-border bg-secondary/30" : "border-transparent bg-secondary/10"
                  )}
                >
                  {/* Day header with date */}
                  <div className="text-center border-b border-border/50 pb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                      {DAYS[dayIdx]}
                    </span>
                    <span className="text-[9px] text-muted-foreground/70">
                      {format(day.date, "d MMM")}
                    </span>
                  </div>

                  {!hasContent && (
                    <div className="flex-1 flex items-center justify-center">
                      <span className="text-[9px] text-muted-foreground/30">Rest</span>
                    </div>
                  )}

                  {/* Planned workouts */}
                  {day.planned.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Plan</p>
                      {day.planned.map((ws, i) => {
                        const p = ws.planned;
                        const plannedDetail = [
                          p.distanceKm > 0 ? `${p.distanceKm.toFixed(1)}km` : null,
                          p.durationMin > 0 ? `${Math.round(p.durationMin)}m` : null,
                          p.isOptional ? '(optional)' : null,
                        ].filter(Boolean).join(" · ");
                        return (
                          <WorkoutPill key={i} discipline={p.discipline} type={p.workoutType} detail={plannedDetail} />
                        );
                      })}
                    </div>
                  )}

                  {/* Actual sessions logged on this date - clickable */}
                  <div className="space-y-1">
                    <p className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Actual</p>
                    {day.actualSessions.length > 0 ? (
                      day.actualSessions.map((s, i) => {
                        const detail = [
                          Number(s.distance_km) > 0 ? `${Number(s.distance_km).toFixed(1)}km` : null,
                          Number(s.duration_minutes) > 0 ? `${Math.round(Number(s.duration_minutes))}m` : null,
                        ].filter(Boolean).join(" · ");
                        const isPlannedDiscipline = day.planned.some(ws => ws.planned.discipline === s.discipline);
                        return (
                          <WorkoutPill
                            key={i}
                            discipline={s.discipline}
                            type={s.workout_type || "session"}
                            detail={detail}
                            icon={!isPlannedDiscipline && day.planned.length > 0 ? <ArrowRightLeft className="h-2.5 w-2.5 text-amber-400 flex-shrink-0" /> : undefined}
                            onClick={s.id ? () => openEdit(s) : undefined}
                          />
                        );
                      })
                    ) : (
                      day.planned.length > 0 ? (
                        (() => {
                          const allOptional = day.planned.every(ws => ws.planned.isOptional);
                          return (
                            <div className={cn("rounded px-1.5 py-1 border w-full", allOptional ? "border-muted/30 bg-muted/5" : "border-destructive/30 bg-destructive/5")}>
                              <div className="flex items-center gap-1">
                                <X className={cn("h-2.5 w-2.5 flex-shrink-0", allOptional ? "text-muted-foreground" : "text-destructive")} />
                                <span className={cn("text-[9px] font-semibold", allOptional ? "text-muted-foreground" : "text-destructive")}>
                                  {allOptional ? "Skipped (optional)" : "Missed"}
                                </span>
                              </div>
                            </div>
                          );
                        })()
                      ) : null
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Session Dialog */}
      <Dialog open={!!editSession} onOpenChange={(v) => { if (!v) setEditSession(null); }}>
        <DialogContent className="max-w-md bg-card border-border" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-foreground">Edit Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">Discipline</Label>
              <Select value={editDiscipline} onValueChange={(v) => { setEditDiscipline(v as Discipline); setEditWorkoutType(""); }}>
                <SelectTrigger className="bg-secondary border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="swim">Swim</SelectItem>
                  <SelectItem value="bike">Bike</SelectItem>
                  <SelectItem value="run">Run</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">Workout Type</Label>
              <Select value={editWorkoutType} onValueChange={setEditWorkoutType}>
                <SelectTrigger className="bg-secondary border-border">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {WORKOUT_TYPES_MAP[editDiscipline]?.map((wt) => (
                    <SelectItem key={wt.key} value={wt.label}>{wt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Distance (km)</Label>
                <Input type="number" min={0} step={0.01} value={editDistance} onChange={(e) => setEditDistance(e.target.value)} className="bg-secondary border-border" />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Duration</Label>
                <Input type="text" placeholder="00:00:00" value={editDurationHms} onChange={(e) => setEditDurationHms(e.target.value)} className="bg-secondary border-border" />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Pace</Label>
                <div className="h-10 flex items-center text-sm text-primary font-medium">
                  {calcPace(editDiscipline, Number(editDistance), hmsToMinutes(editDurationHms))}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">Notes</Label>
              <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} maxLength={500} className="bg-secondary border-border resize-none h-20" />
            </div>
          </div>
          <DialogFooter className="flex-row gap-2 mt-2">
            <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending || updateMutation.isPending} className="mr-auto">
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
            <Button size="sm" onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending || deleteMutation.isPending || !editDistance || !editDurationHms}>
              {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Pencil className="h-4 w-4 mr-1" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ExecutionScoreModal;
