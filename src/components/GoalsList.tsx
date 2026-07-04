import { motion } from "framer-motion";
import { Target, Trash2, Trophy } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Progress } from "@/components/ui/progress";
import { GoalWithProgress } from "@/hooks/useGoalsWithProgress";
import { cn } from "@/lib/utils";

interface GoalsListProps {
  goals: GoalWithProgress[];
  emptyMessage?: string;
  addAction?: React.ReactNode;
}

const GoalsList = ({ goals, emptyMessage = "No goals yet", addAction }: GoalsListProps) => {
  const queryClient = useQueryClient();

  const deleteGoal = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("goals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      toast.success("Goal deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const completeGoal = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("goals")
        .update({ status: "completed" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      toast.success("Goal completed! 🎉");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (goals.length === 0) {
    return (
      <div className="bg-card border border-border rounded-lg p-8 flex flex-col items-center justify-center gap-3">
        <Target className="h-8 w-8 text-muted-foreground/30" />
        <p className="text-muted-foreground text-sm text-center">{emptyMessage}</p>
        {addAction}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {goals.map((goal, i) => (
        <motion.div
          key={goal.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05, duration: 0.3 }}
          className={cn(
            "bg-card border border-border rounded-lg p-4 space-y-3 transition-colors",
            goal.status === "completed"
              ? "opacity-60"
              : "hover:border-primary/40"
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm">
                  {goal.status === "completed" ? "✅" : "🎯"}
                </span>
                <p className="text-foreground font-semibold truncate text-sm">
                  {goal.name}
                </p>
              </div>
              {goal.description && (
                <p className="text-muted-foreground text-xs mt-1 truncate">
                  {goal.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {goal.status === "active" && (
                <button
                  onClick={() => completeGoal.mutate(goal.id)}
                  className="text-xs text-primary hover:underline font-semibold px-2 flex items-center gap-1"
                  title="Mark as achieved"
                >
                  <Trophy className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => deleteGoal.mutate(goal.id)}
                className="text-muted-foreground hover:text-destructive transition-colors p-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">
                {goal.currentValue} / {goal.targetValue} {goal.unit}
              </span>
              <span className="text-foreground font-semibold">
                {goal.progress}%
              </span>
            </div>
            <Progress value={goal.progress} className="h-1.5" />
            {goal.deadline && (
              <p className="text-[11px] text-muted-foreground">
                Deadline: {format(parseISO(goal.deadline), "MMM d, yyyy")}
              </p>
            )}
          </div>
        </motion.div>
      ))}
      {addAction && (
        <div className="flex justify-center pt-1">
          {addAction}
        </div>
      )}
    </div>
  );
};

export default GoalsList;
