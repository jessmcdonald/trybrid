import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Bike, Loader2, Waves, PersonStanding, Plus, Pencil, Trash2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  startOfWeek,
  endOfWeek,
  subWeeks,
  format,
  isWithinInterval,
  parseISO,
} from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import LogSessionDialog from "@/components/LogSessionDialog";
import CreateGoalDialog from "@/components/CreateGoalDialog";
import { WORKOUT_TYPES } from "@/components/build-plan/constants";
import GoalsList from "@/components/GoalsList";
import { calcPace, minutesToHms, hmsToMinutes, formatDuration } from "@/lib/pace";
import WeekPlanCard from "@/components/WeekPlanCard";
import { useGoalsWithProgress } from "@/hooks/useGoalsWithProgress";
import { useTrainingPlanToday } from "@/hooks/useTrainingPlanToday";
import { toast } from "sonner";
import { usePRCheck, type PRResult } from "@/hooks/usePRCheck";
import PRCelebration from "@/components/PRCelebration";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

type Discipline = "swim" | "bike" | "run";

interface Session {
  id: string;
  created_at: string;
  date: string;
  discipline: Discipline;
  distance_km: number;
  duration_minutes: number;
  notes: string | null;
  workout_type: string | null;
  elevation_gain_m: number | null;
}

const DISCIPLINE_CONFIG: Record<
  Discipline,
  { label: string; icon: React.ReactNode; color: string; bgColor: string; barColor: string; plannedBarColor: string }
> = {
  swim: {
    label: "Swim",
    icon: <Waves className="h-5 w-5" />,
    color: "text-cyan-400",
    bgColor: "bg-cyan-400/10",
    barColor: "hsl(187, 85%, 53%)",
    plannedBarColor: "hsl(187, 85%, 53%, 0.25)",
  },
  bike: {
    label: "Bike",
    icon: <Bike className="h-5 w-5" />,
    color: "text-amber-400",
    bgColor: "bg-amber-400/10",
    barColor: "hsl(45, 93%, 58%)",
    plannedBarColor: "hsl(45, 93%, 58%, 0.25)",
  },
  run: {
    label: "Run",
    icon: <PersonStanding className="h-5 w-5" />,
    color: "text-violet-400",
    bgColor: "bg-violet-400/10",
    barColor: "hsl(263, 70%, 58%)",
    plannedBarColor: "hsl(263, 70%, 58%, 0.25)",
  },
};

const WORKOUT_TYPES_MAP: Record<Discipline, readonly { key: string; label: string }[]> = WORKOUT_TYPES;

const TRI_METRICS = ["run_km_week", "bike_km_week", "swim_km_week", "run_km_total", "bike_km_total", "swim_km_total", "workout_count_week", "custom"];

const Triathlon = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { goals: allGoals } = useGoalsWithProgress();
  const planData = useTrainingPlanToday();
  const triGoals = allGoals.filter(
    (g) => g.type === "target" && g.status === "active" && TRI_METRICS.includes(g.metric ?? "")
  );
  const fiveWeeksAgo = subWeeks(startOfWeek(new Date(), { weekStartsOn: 1 }), 4);

  // Edit session state
  const [editSession, setEditSession] = useState<Session | null>(null);
  const [editDistance, setEditDistance] = useState("");
  const [editDurationHms, setEditDurationHms] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editDiscipline, setEditDiscipline] = useState<Discipline>("run");
  const [editWorkoutType, setEditWorkoutType] = useState("");
  const [editElevation, setEditElevation] = useState("");
  const [chartMode, setChartMode] = useState<"distance" | "time">("distance");
  const [prResult, setPrResult] = useState<PRResult | null>(null);
  const { checkTriathlonPR } = usePRCheck();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["triathlon-sessions", user?.id],
    queryFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const { data, error } = await supabase
        .from("triathlon_sessions")
        .select("*")
        .eq("user_id", user.id)
        .gte("date", format(fiveWeeksAgo, "yyyy-MM-dd"))
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as Session[]).sort(
        (a, b) =>
          new Date(`${b.date}T00:00:00`).getTime() - new Date(`${a.date}T00:00:00`).getTime() ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    },
    enabled: !!user,
  });

  const openEditSession = (s: Session) => {
    setEditSession(s);
    setEditDistance(Number(s.distance_km).toFixed(2));
    setEditDurationHms(minutesToHms(Number(s.duration_minutes)));
    setEditNotes(s.notes ?? "");
    setEditDiscipline(s.discipline);
    setEditWorkoutType(s.workout_type ?? "");
    setEditElevation(s.elevation_gain_m ? Number(s.elevation_gain_m).toString() : "");
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editSession) throw new Error("No session");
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
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["training-plan-triathlon-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions-progress"] });
      queryClient.invalidateQueries({ queryKey: ["personal-records"] });
      const pr = await checkTriathlonPR(editDiscipline, Number(editDistance), hmsToMinutes(editDurationHms));
      if (pr) setPrResult(pr);
      toast.success("Session updated");
      setEditSession(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!editSession) throw new Error("No session");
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

  const stats = useMemo(() => {
    if (!sessions) return null;

    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

    const currentWeek: Record<Discipline, number> = { swim: 0, bike: 0, run: 0 };
    sessions.forEach((s) => {
      const d = parseISO(s.date);
      if (isWithinInterval(d, { start: weekStart, end: weekEnd })) {
        currentWeek[s.discipline] += Number(s.distance_km);
      }
    });

    const weeklyData = [];
    for (let i = 4; i >= 0; i--) {
      const ws = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const we = endOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      
      // Get phase label for this week
      const phase = planData.hasActivePlan ? planData.getPhaseForWeekDate(ws) : null;
      const dateLabel = format(ws, "MMM d");
      
      const week: Record<string, number | string> = {
        label: phase ? `${dateLabel}\n${phase}` : dateLabel,
        swim: 0,
        bike: 0,
        run: 0,
        swim_planned: 0,
        bike_planned: 0,
        run_planned: 0,
        swim_min: 0,
        bike_min: 0,
        run_min: 0,
        swim_min_planned: 0,
        bike_min_planned: 0,
        run_min_planned: 0,
      };
      sessions.forEach((s) => {
        const d = parseISO(s.date);
        if (isWithinInterval(d, { start: ws, end: we })) {
          (week[s.discipline] as number) += Number(s.distance_km);
          (week[`${s.discipline}_min`] as number) += Number(s.duration_minutes);
        }
      });

      if (planData.hasActivePlan) {
        const planned = planData.getPlannedForWeekDate(ws);
        if (planned) {
          week.swim_planned = Math.round(planned.swim.km * 100) / 100;
          week.bike_planned = Math.round(planned.bike.km * 100) / 100;
          week.run_planned = Math.round(planned.run.km * 100) / 100;
          week.swim_min_planned = Math.round(planned.swim.min * 100) / 100;
          week.bike_min_planned = Math.round(planned.bike.min * 100) / 100;
          week.run_min_planned = Math.round(planned.run.min * 100) / 100;
        }
      }

      week.swim = Math.round((week.swim as number) * 100) / 100;
      week.bike = Math.round((week.bike as number) * 100) / 100;
      week.run = Math.round((week.run as number) * 100) / 100;
      week.swim_min = Math.round((week.swim_min as number));
      week.bike_min = Math.round((week.bike_min as number));
      week.run_min = Math.round((week.run_min as number));
      weeklyData.push(week);
    }

    const rolling: Record<Discipline, number> = { swim: 0, bike: 0, run: 0 };
    for (let i = 1; i <= 4; i++) {
      const ws = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const we = endOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      sessions.forEach((s) => {
        const d = parseISO(s.date);
        if (isWithinInterval(d, { start: ws, end: we })) {
          rolling[s.discipline] += Number(s.distance_km);
        }
      });
    }
    rolling.swim = Math.round((rolling.swim / 4) * 100) / 100;
    rolling.bike = Math.round((rolling.bike / 4) * 100) / 100;
    rolling.run = Math.round((rolling.run / 4) * 100) / 100;

    return { currentWeek, weeklyData, rolling };
  }, [sessions, planData]);

  const hasPlannedData = planData.hasActivePlan && planData.weeklyPlanned;

  return (
    <>
    <PRCelebration prResult={prResult} onDismiss={() => setPrResult(null)} />
    <div className="p-6 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-5xl md:text-6xl text-foreground">Triathlon</h1>
          <p className="text-muted-foreground mt-2 font-medium">
            Swim, bike, run
          </p>
        </div>
        <div className="flex items-center gap-2">
          <LogSessionDialog />
        </div>
      </motion.div>

      {/* This Week's Plan */}
      {planData.hasActivePlan && planData.weekDays.length > 0 && (
        <WeekPlanCard
          weekDays={planData.weekDays}
          currentPhase={planData.currentPhase}
          currentWeekLabel={planData.currentWeekLabel}
          raceTargets={planData.raceTargets}
          raceDistance={planData.raceDistance}
        />
      )}

      {/* Triathlon Goals - only show if there are goals */}
      {triGoals.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.3 }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Goals</h2>
            </div>
            <CreateGoalDialog
              context="triathlon"
              trigger={
                <button className="text-xs text-muted-foreground hover:text-primary font-medium flex items-center gap-1 transition-colors">
                  <Plus className="h-3 w-3" />
                  Add goal
                </button>
              }
            />
          </div>
          <GoalsList goals={triGoals} />
        </motion.div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 text-primary animate-spin" />
        </div>
      ) : (
        <>
          {/* Weekly Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(["swim", "bike", "run"] as Discipline[]).map((disc, i) => {
              const config = DISCIPLINE_CONFIG[disc];
              const thisWeek = stats?.currentWeek[disc] ?? 0;
              const avg = stats?.rolling[disc] ?? 0;
              const planned = planData.weeklyPlanned;
              const plannedKm = planned ? planned[disc].km : 0;
              const plannedMin = planned ? planned[disc].min : 0;
              const actualMin = planData.weeklyActual ? planData.weeklyActual[disc].min : 0;

              return (
                <motion.div
                  key={disc}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1, duration: 0.4 }}
                  className="bg-card border border-border rounded-lg p-5 space-y-3 hover:border-primary/40 transition-colors"
                >
                  <div className={`${config.color}`}>{config.icon}</div>
                  <div>
                    <p className="text-3xl font-bold font-display tracking-wider text-foreground">
                      {thisWeek.toFixed(1)}
                      {hasPlannedData && plannedKm > 0 && (
                        <span className="text-base text-muted-foreground ml-1 font-body font-normal tracking-normal">
                          / {plannedKm.toFixed(1)}
                        </span>
                      )}
                      <span className="text-base text-muted-foreground ml-1 font-body font-normal tracking-normal lowercase">
                        km
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {config.label} this week
                    </p>
                  </div>

                  {hasPlannedData && plannedMin > 0 && (
                    <div className="pt-2 border-t border-border">
                      <p className="text-xs text-muted-foreground">
                        Time:{" "}
                        <span className="text-foreground font-semibold">
                          {formatDuration(actualMin)}
                        </span>
                        <span className="text-muted-foreground">
                          {" "}/ {formatDuration(plannedMin)}
                        </span>
                      </p>
                    </div>
                  )}

                  {hasPlannedData && plannedKm > 0 && (
                    <div className="w-full bg-secondary rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, (thisWeek / plannedKm) * 100)}%`,
                          backgroundColor: config.barColor,
                        }}
                      />
                    </div>
                  )}

                  {!hasPlannedData && (
                    <div className="pt-2 border-t border-border">
                      <p className="text-xs text-muted-foreground">
                        4-week avg:{" "}
                        <span className="text-foreground font-semibold">
                          {avg.toFixed(1)} km
                        </span>
                      </p>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Weekly Bar Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="bg-card border border-border rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl text-foreground">Weekly {chartMode === "distance" ? "Distance" : "Time"}</h2>
              <div className="flex items-center gap-1 bg-secondary rounded-lg p-0.5">
                <button
                  onClick={() => setChartMode("distance")}
                  className={`text-xs px-3 py-1 rounded-md transition-colors ${chartMode === "distance" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  km
                </button>
                <button
                  onClick={() => setChartMode("time")}
                  className={`text-xs px-3 py-1 rounded-md transition-colors ${chartMode === "time" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  time
                </button>
              </div>
            </div>
            {stats && stats.weeklyData.some((w) => (w.swim as number) + (w.bike as number) + (w.run as number) > 0 || (w.swim_planned as number) + (w.bike_planned as number) + (w.run_planned as number) > 0) ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={stats.weeklyData}
                  margin={{ top: 5, right: 5, bottom: 20, left: -10 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(220, 15%, 18%)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={({ x, y, payload }) => {
                      const lines = (payload.value as string).split("\n");
                      return (
                        <g transform={`translate(${x},${y})`}>
                          <text
                            x={0}
                            y={0}
                            dy={12}
                            textAnchor="middle"
                            fill="hsl(220, 10%, 50%)"
                            fontSize={12}
                          >
                            {lines[0]}
                          </text>
                          {lines[1] && (
                            <text
                              x={0}
                              y={0}
                              dy={26}
                              textAnchor="middle"
                              fill="hsl(var(--primary))"
                              fontSize={10}
                              fontWeight={600}
                              style={{ textTransform: "capitalize" }}
                            >
                              {lines[1]}
                            </text>
                          )}
                        </g>
                      );
                    }}
                    axisLine={false}
                    tickLine={false}
                    height={45}
                  />
                  <YAxis
                    tick={{ fill: "hsl(220, 10%, 50%)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    unit={chartMode === "distance" ? " km" : " min"}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(220, 18%, 10%)",
                      border: "1px solid hsl(220, 15%, 18%)",
                      borderRadius: "0.5rem",
                      color: "hsl(0, 0%, 95%)",
                      fontSize: 13,
                    }}
                    formatter={(value: number, name: string) => {
                      const isPlanned = name.includes("_planned");
                      const cleanName = name.replace("_planned", "").replace("_min", "");
                      const disc = cleanName as Discipline;
                      const label = DISCIPLINE_CONFIG[disc]?.label ?? disc;
                      const unit = chartMode === "distance" ? "km" : "min";
                      return [
                        chartMode === "distance" ? `${value.toFixed(1)} ${unit}` : `${formatDuration(value)}`,
                        isPlanned ? `${label} (planned)` : label,
                      ];
                    }}
                    labelFormatter={(label: string) => label.split("\n")[0]}
                  />
                  {hasPlannedData && (
                    <>
                      <Bar dataKey={chartMode === "distance" ? "swim_planned" : "swim_min_planned"} stackId="planned" fill={DISCIPLINE_CONFIG.swim.plannedBarColor} radius={[0, 0, 0, 0]} />
                      <Bar dataKey={chartMode === "distance" ? "bike_planned" : "bike_min_planned"} stackId="planned" fill={DISCIPLINE_CONFIG.bike.plannedBarColor} radius={[0, 0, 0, 0]} />
                      <Bar dataKey={chartMode === "distance" ? "run_planned" : "run_min_planned"} stackId="planned" fill={DISCIPLINE_CONFIG.run.plannedBarColor} radius={[4, 4, 0, 0]} />
                    </>
                  )}
                  <Bar dataKey={chartMode === "distance" ? "swim" : "swim_min"} stackId="actual" fill={DISCIPLINE_CONFIG.swim.barColor} radius={[0, 0, 0, 0]} />
                  <Bar dataKey={chartMode === "distance" ? "bike" : "bike_min"} stackId="actual" fill={DISCIPLINE_CONFIG.bike.barColor} radius={[0, 0, 0, 0]} />
                  <Bar dataKey={chartMode === "distance" ? "run" : "run_min"} stackId="actual" fill={DISCIPLINE_CONFIG.run.barColor} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center">
                <p className="text-muted-foreground text-sm">
                  Log sessions to see your weekly chart
                </p>
              </div>
            )}
            <div className="flex items-center gap-4 justify-center flex-wrap">
              {(["swim", "bike", "run"] as Discipline[]).map((d) => (
                <div key={d} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <div
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: DISCIPLINE_CONFIG[d].barColor }}
                  />
                  {DISCIPLINE_CONFIG[d].label}
                </div>
              ))}
              {hasPlannedData && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <div className="h-2.5 w-2.5 rounded-sm bg-muted-foreground/30" />
                  Planned
                </div>
              )}
            </div>
          </motion.div>

          {/* Recent Sessions */}
          {sessions && sessions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.4 }}
              className="space-y-3"
            >
              <h2 className="text-xl text-foreground">Recent Sessions</h2>
              {sessions.slice(0, 10).map((s, i) => {
                const config = DISCIPLINE_CONFIG[s.discipline];
                const pace = calcPace(s.discipline, Number(s.distance_km), Number(s.duration_minutes));
                return (
                  <motion.button
                    key={s.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04, duration: 0.3 }}
                    onClick={() => openEditSession(s)}
                    className="w-full text-left bg-card border border-border rounded-lg p-4 flex items-center gap-4 hover:border-primary/40 transition-colors cursor-pointer"
                  >
                    <div
                      className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${config.color} ${config.bgColor}`}
                    >
                      {config.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-foreground font-semibold text-sm">
                          {config.label} · {Number(s.distance_km).toFixed(1)} km
                        </p>
                        {s.workout_type && (
                          <span className="text-[11px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded capitalize">
                            {s.workout_type}
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {formatDuration(Number(s.duration_minutes))} · {pace}
                        {(s.discipline === "run" || s.discipline === "bike") && Number(s.elevation_gain_m) > 0 && (
                          <span> · {Number(s.elevation_gain_m)}m ↑</span>
                        )}
                      </p>
                      {s.notes && (
                        <p className="text-muted-foreground text-xs mt-0.5 truncate">
                          {s.notes}
                        </p>
                      )}
                    </div>
                    <span className="text-muted-foreground text-xs shrink-0">
                      {format(parseISO(s.date), "MMM d")}
                    </span>
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </>
      )}

      {/* Edit Session Dialog */}
      <Dialog open={!!editSession} onOpenChange={(v) => { if (!v) setEditSession(null); }}>
        <DialogContent className="max-w-sm bg-card border-border">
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
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={editDistance}
                  onChange={(e) => setEditDistance(e.target.value)}
                  className="bg-secondary border-border"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Duration</Label>
                <Input
                  type="text"
                  placeholder="00:00:00"
                  value={editDurationHms}
                  onChange={(e) => setEditDurationHms(e.target.value)}
                  className="bg-secondary border-border"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Pace</Label>
                <div className="h-10 flex items-center text-sm text-primary font-medium">
                  {calcPace(editDiscipline, Number(editDistance), hmsToMinutes(editDurationHms))}
                </div>
              </div>
            </div>
            {(editDiscipline === "run" || editDiscipline === "bike") && (
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase tracking-wider">Elevation Gain (m)</Label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={editElevation}
                  onChange={(e) => setEditElevation(e.target.value)}
                  placeholder="0"
                  className="bg-secondary border-border"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">Notes</Label>
              <Textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                maxLength={500}
                className="bg-secondary border-border resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter className="flex-row gap-2 mt-2">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending || updateMutation.isPending}
              className="mr-auto"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
            <Button
              size="sm"
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending || deleteMutation.isPending || !editDistance || !editDurationHms}
            >
              {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Pencil className="h-4 w-4 mr-1" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </>
  );
};

export default Triathlon;
