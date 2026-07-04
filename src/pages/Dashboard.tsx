import { useState } from "react";
import { motion } from "framer-motion";
import {
  Dumbbell,
  Trophy,
  Waves,
  Bike,
  Footprints,
  Clock,
  Target,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { Progress } from "@/components/ui/progress";
import { useGoalsWithProgress } from "@/hooks/useGoalsWithProgress";
import PRProgressionChart from "@/components/PRProgressionChart";
import { useDashboardData, TimeRange } from "@/hooks/useDashboardData";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";

const DISCIPLINE_COLORS = {
  swim: "hsl(187, 85%, 53%)",
  bike: "hsl(45, 93%, 58%)",
  run: "hsl(263, 70%, 58%)",
};

const DISCIPLINE_ICONS = {
  swim: Waves,
  bike: Bike,
  run: Footprints,
};

const RingChart = ({
  value,
  maxValue,
  color,
  label,
  unit,
}: {
  value: number;
  maxValue: number;
  color: string;
  label: string;
  unit: string;
}) => {
  const pct = maxValue > 0 ? Math.min(100, (value / maxValue) * 100) : 0;
  const data = [
    { value: pct },
    { value: 100 - pct },
  ];
  const Icon = DISCIPLINE_ICONS[label.toLowerCase() as keyof typeof DISCIPLINE_ICONS];

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-24 h-24 md:w-28 md:h-28">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius="70%"
              outerRadius="90%"
              startAngle={90}
              endAngle={-270}
              dataKey="value"
              stroke="none"
            >
              <Cell fill={color} />
              <Cell fill="hsl(220, 15%, 15%)" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {Icon && <Icon className="h-4 w-4 mb-0.5" style={{ color }} />}
          <span className="text-lg font-bold font-display tracking-wider text-foreground">
            {value}
          </span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
        {label}
      </span>
      <span className="text-[10px] text-muted-foreground">{unit}</span>
    </div>
  );
};

const Dashboard = () => {
  const [range, setRange] = useState<TimeRange>("week");
  const data = useDashboardData(range);
  const { goals, isLoading: goalsLoading } = useGoalsWithProgress();
  const navigate = useNavigate();

  const activeGoals = goals.filter((g) => g.status === "active").slice(0, 4);
  const rangeLabel = range === "week" ? "This Week" : "This Month";

  // Dynamic max for rings (at least some reasonable baseline)
  const triMax = Math.max(data.swimKm, data.bikeKm, data.runKm, 1);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-5xl md:text-6xl text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1 font-medium">{rangeLabel} overview</p>
        </div>
        <div className="flex bg-secondary rounded-lg p-0.5 shrink-0">
          {(["week", "month"] as TimeRange[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize",
                range === r
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Triathlon Rings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="bg-card border border-border rounded-lg p-6"
        >
          <h2 className="text-lg text-foreground mb-4">Triathlon</h2>
          {data.swimKm === 0 && data.bikeKm === 0 && data.runKm === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2">
              <Waves className="h-8 w-8 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">No sessions logged {rangeLabel.toLowerCase()}</p>
            </div>
          ) : (
            <div className="flex justify-around items-center">
              <RingChart value={data.swimKm} maxValue={triMax} color={DISCIPLINE_COLORS.swim} label="Swim" unit="km" />
              <RingChart value={data.bikeKm} maxValue={triMax} color={DISCIPLINE_COLORS.bike} label="Bike" unit="km" />
              <RingChart value={data.runKm} maxValue={triMax} color={DISCIPLINE_COLORS.run} label="Run" unit="km" />
            </div>
          )}
        </motion.div>

        {/* Gym Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          className="bg-card border border-border rounded-lg p-6"
        >
          <h2 className="text-lg text-foreground mb-4">Gym</h2>
          <div className="flex items-center gap-4 mb-4">
            <div className="bg-secondary rounded-lg p-4 flex flex-col items-center min-w-[80px]">
              <Dumbbell className="h-5 w-5 text-primary mb-1" />
              <span className="text-2xl font-bold font-display tracking-wider text-foreground">
                {data.gymSessions}
              </span>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Sessions</span>
            </div>
            <div className="flex-1 min-w-0">
              {data.prs.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-primary font-semibold uppercase tracking-wider">
                    <Trophy className="h-3.5 w-3.5" /> New PRs
                  </div>
                  {data.prs.slice(0, 3).map((pr) => (
                    <div key={pr.exercise} className="flex items-center justify-between gap-2 bg-secondary/50 rounded-md px-3 py-1.5">
                      <span className="text-sm text-foreground truncate">{pr.exercise}</span>
                      <span className="text-sm text-primary font-bold shrink-0">{pr.weight} kg</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-4 gap-1">
                  <p className="text-muted-foreground text-sm">
                    {data.gymSessions > 0 ? "No new PRs this period" : `No sessions ${rangeLabel.toLowerCase()}`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Goals Progress */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="bg-card border border-border rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg text-foreground">Goals</h2>
            <button
              onClick={() => navigate("/gym")}
              className="text-xs text-primary hover:underline font-semibold"
            >
              View All
            </button>
          </div>
          {activeGoals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 gap-2">
              <Target className="h-8 w-8 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">No active goals</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeGoals.map((goal) => (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs shrink-0">
                        {goal.type === "target" ? "🎯" : "📋"}
                      </span>
                      <span className="text-sm text-foreground font-medium truncate">
                        {goal.name}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "text-sm font-bold shrink-0",
                        goal.progress >= 100 ? "text-primary" : "text-foreground"
                      )}
                    >
                      {goal.progress}%
                    </span>
                  </div>
                  <Progress value={goal.progress} className="h-1.5" />
                  <p className="text-[11px] text-muted-foreground">
                    {goal.type === "target"
                      ? `${goal.currentValue} / ${goal.targetValue} ${goal.unit ?? ""}`
                      : `${goal.currentValue} / ${goal.targetValue} milestones`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4 }}
          className="bg-card border border-border rounded-lg p-6 space-y-4"
        >
          <h2 className="text-lg text-foreground">Recent Activity</h2>
          {data.recentActivity.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 gap-2">
              <Clock className="h-8 w-8 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">No activity yet</p>
            </div>
          ) : (
            <div className="space-y-1">
              {data.recentActivity.map((item) => {
                const Icon =
                  item.type === "triathlon"
                    ? DISCIPLINE_ICONS[
                        item.title.toLowerCase() as keyof typeof DISCIPLINE_ICONS
                      ] ?? Waves
                    : Dumbbell;
                const iconColor =
                  item.type === "triathlon"
                    ? DISCIPLINE_COLORS[
                        item.title.toLowerCase() as keyof typeof DISCIPLINE_COLORS
                      ] ?? "hsl(207,100%,50%)"
                    : "hsl(var(--primary))";

                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 py-2 px-2 rounded-md hover:bg-secondary/50 transition-colors"
                  >
                    <div
                      className="h-8 w-8 rounded-md flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${iconColor}15` }}
                    >
                      <Icon className="h-4 w-4" style={{ color: iconColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground font-medium truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {format(parseISO(item.date), "MMM d")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* PR Progression Chart */}
      <PRProgressionChart />
    </div>
  );
};

export default Dashboard;
