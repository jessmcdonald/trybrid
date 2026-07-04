import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { subMonths, parseISO } from "date-fns";
import { motion } from "framer-motion";
import { Dumbbell, ChevronDown, Check } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatPRWeight } from "@/lib/pr-constants";

type TimeScale = "3m" | "6m" | "1y" | "all";

const TIME_SCALES: { key: TimeScale; label: string }[] = [
  { key: "3m", label: "3 months" },
  { key: "6m", label: "6 months" },
  { key: "1y", label: "1 year" },
  { key: "all", label: "All time" },
];

const DEFAULT_EXERCISES = ["squat", "bench press", "deadlift"];

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(45, 93%, 58%)",
  "hsl(187, 85%, 53%)",
  "hsl(263, 70%, 58%)",
  "hsl(340, 75%, 55%)",
  "hsl(142, 71%, 45%)",
  "hsl(25, 95%, 53%)",
  "hsl(200, 80%, 50%)",
];

const PRProgressionChart = () => {
  const { user } = useAuth();
  const [timeScale, setTimeScale] = useState<TimeScale>("6m");
  const [selectedExercises, setSelectedExercises] = useState<Set<string> | null>(null);

  const { data: allPRs, isLoading } = useQuery({
    queryKey: ["pr-history-gym", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("personal_records")
        .select("event_name, pr_type, value, achieved_at")
        .eq("user_id", user.id)
        .eq("category", "gym")
        .eq("pr_type", "1rm")
        .order("achieved_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // All unique exercise names
  const allExerciseNames = useMemo(() => {
    if (!allPRs) return [];
    return [...new Set(allPRs.map((r) => r.event_name))].sort();
  }, [allPRs]);

  // Initialize selected exercises with defaults on first load
  const selected = useMemo(() => {
    if (selectedExercises !== null) return selectedExercises;
    const defaults = new Set<string>();
    for (const name of allExerciseNames) {
      if (DEFAULT_EXERCISES.some((d) => name.toLowerCase().includes(d))) {
        defaults.add(name);
      }
    }
    return defaults;
  }, [selectedExercises, allExerciseNames]);

  const toggleExercise = (name: string) => {
    const next = new Set(selected);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelectedExercises(next);
  };

  // Filter by time scale
  const cutoffDate = useMemo(() => {
    const now = new Date();
    if (timeScale === "3m") return subMonths(now, 3);
    if (timeScale === "6m") return subMonths(now, 6);
    if (timeScale === "1y") return subMonths(now, 12);
    return null;
  }, [timeScale]);

  // Build chart data: one point per date, with exercise values as keys
  const chartData = useMemo(() => {
    if (!allPRs || selected.size === 0) return [];

    const filtered = allPRs.filter((r) => {
      if (!selected.has(r.event_name)) return false;
      if (cutoffDate) {
        try {
          return parseISO(r.achieved_at) >= cutoffDate;
        } catch {
          return false;
        }
      }
      return true;
    });

    // Group by date
    const dateMap = new Map<string, Record<string, number>>();
    // Track running best per exercise to carry forward
    const runningBest = new Map<string, number>();

    // Get all unique dates sorted
    const allDates = [...new Set(filtered.map((r) => r.achieved_at))].sort();

    for (const date of allDates) {
      const dayRecords = filtered.filter((r) => r.achieved_at === date);
      for (const r of dayRecords) {
        const current = runningBest.get(r.event_name) ?? 0;
        const val = Number(r.value);
        if (val > current) {
          runningBest.set(r.event_name, val);
        }
      }
      const point: Record<string, any> = { date };
      for (const ex of selected) {
        const best = runningBest.get(ex);
        if (best !== undefined) {
          point[ex] = Number(best.toFixed(1));
        }
      }
      dateMap.set(date, point);
    }

    return Array.from(dateMap.values());
  }, [allPRs, selected, cutoffDate]);

  const exerciseArray = [...selected];

  if (isLoading) {
    return (
      <div className="bg-card border border-border rounded-lg p-6">
        <p className="text-muted-foreground text-sm">Loading PR data...</p>
      </div>
    );
  }

  if (allExerciseNames.length === 0) {
    return null; // No gym PRs at all, hide the widget
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      className="bg-card border border-border rounded-lg p-6 space-y-4"
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-5 w-5 text-primary" />
          <h2 className="text-lg text-foreground">PR Progression</h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Exercise selector */}
          <Popover>
            <PopoverTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-secondary text-foreground hover:bg-secondary/80 transition-colors border border-border">
                Exercises ({selected.size})
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-2 max-h-64 overflow-y-auto" align="end">
              {allExerciseNames.map((name) => (
                <button
                  key={name}
                  onClick={() => toggleExercise(name)}
                  className="flex items-center gap-2 w-full px-2 py-1.5 text-sm rounded-md hover:bg-secondary/60 transition-colors text-left"
                >
                  <div
                    className={cn(
                      "h-4 w-4 rounded border flex items-center justify-center shrink-0",
                      selected.has(name)
                        ? "bg-primary border-primary"
                        : "border-border"
                    )}
                  >
                    {selected.has(name) && <Check className="h-3 w-3 text-primary-foreground" />}
                  </div>
                  <span className="truncate text-foreground">{name}</span>
                </button>
              ))}
            </PopoverContent>
          </Popover>

          {/* Time scale selector */}
          <div className="flex bg-secondary rounded-lg p-0.5">
            {TIME_SCALES.map((ts) => (
              <button
                key={ts.key}
                onClick={() => setTimeScale(ts.key)}
                className={cn(
                  "px-2 py-1 text-[11px] font-semibold rounded-md transition-colors",
                  timeScale === ts.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {ts.key === "all" ? "All" : ts.key.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 ? (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 20%)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: "hsl(220, 10%, 50%)" }}
                tickFormatter={(d) => {
                  try {
                    const date = parseISO(d);
                    return `${date.getDate()}/${date.getMonth() + 1}`;
                  } catch {
                    return d;
                  }
                }}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "hsl(220, 10%, 50%)" }}
                tickFormatter={(v) => `${v}kg`}
                width={50}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(220, 20%, 12%)",
                  border: "1px solid hsl(220, 15%, 25%)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "hsl(220, 10%, 60%)" }}
                formatter={(value: number, name: string) => [
                  formatPRWeight(value),
                  name,
                ]}
                labelFormatter={(label) => {
                  try {
                    const d = parseISO(label);
                    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
                  } catch {
                    return label;
                  }
                }}
              />
              {exerciseArray.map((name, i) => (
                <Line
                  key={name}
                  type="monotone"
                  dataKey={name}
                  stroke={CHART_COLORS[i % CHART_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 3, fill: CHART_COLORS[i % CHART_COLORS.length] }}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-8 gap-2">
          <Dumbbell className="h-8 w-8 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">
            {selected.size === 0
              ? "Select exercises to view progression"
              : "No PR data in this time range"}
          </p>
        </div>
      )}

      {/* Legend */}
      {exerciseArray.length > 0 && chartData.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {exerciseArray.map((name, i) => (
            <div key={name} className="flex items-center gap-1.5">
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
              />
              <span className="text-xs text-muted-foreground">{name}</span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default PRProgressionChart;
