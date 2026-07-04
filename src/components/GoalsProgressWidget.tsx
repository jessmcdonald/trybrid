import { motion } from "framer-motion";
import { Target } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useGoalsWithProgress, GoalWithProgress } from "@/hooks/useGoalsWithProgress";

const GoalsProgressWidget = () => {
  const { goals, isLoading } = useGoalsWithProgress();

  const activeGoals = goals.filter((g) => g.status === "active" && g.type === "target").slice(0, 4);

  if (isLoading) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4, duration: 0.4 }}
      className="bg-card border border-border rounded-lg p-6 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-xl text-foreground">Goals Progress</h2>
      </div>

      {activeGoals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 gap-2">
          <Target className="h-8 w-8 text-primary/30" />
          <p className="text-muted-foreground text-sm">No active goals</p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeGoals.map((goal) => (
            <GoalProgressRow key={goal.id} goal={goal} />
          ))}
        </div>
      )}
    </motion.div>
  );
};

const GoalProgressRow = ({ goal }: { goal: GoalWithProgress }) => {
  const isComplete = goal.progress >= 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs shrink-0">🎯</span>
          <span className="text-sm text-foreground font-medium truncate">
            {goal.name}
          </span>
        </div>
        <span
          className={`text-sm font-bold shrink-0 ${
            isComplete ? "text-primary" : "text-foreground"
          }`}
        >
          {goal.progress}%
        </span>
      </div>
      <Progress value={goal.progress} className="h-1.5" />
      <p className="text-[11px] text-muted-foreground">
        {goal.currentValue} / {goal.targetValue} {goal.unit ?? ""}
      </p>
    </div>
  );
};

export default GoalsProgressWidget;
