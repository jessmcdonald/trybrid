import { useState } from "react";
import { motion } from "framer-motion";
import { Flag, Loader2, Trash2, Trophy } from "lucide-react";
import { useGoalsWithProgress } from "@/hooks/useGoalsWithProgress";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format, parseISO, differenceInDays } from "date-fns";
import CreateRaceDialog from "@/components/CreateRaceDialog";
import TrainingPlanManager from "@/components/TrainingPlanManager";
import BuildPlanWizard from "@/components/build-plan/BuildPlanWizard";
import { RaceTimesDisplay, RaceCompletionDialog } from "@/components/RaceTimesEditor";

// Extract race distance from description metadata
function extractRaceDistance(description: string | null): string | null {
  if (!description) return null;
  const match = description.match(/distance:(\w+)/);
  return match ? match[1] : null;
}

const TrainingPlan = () => {
  const { goals, isLoading, triSessions } = useGoalsWithProgress();
  const queryClient = useQueryClient();
  const [completingRaceId, setCompletingRaceId] = useState<string | null>(null);

  const raceGoals = goals.filter((g) => g.type === "race");
  const activeRaces = raceGoals.filter((g) => g.status === "active");
  const completedRaces = raceGoals.filter((g) => g.status === "completed");

  const deleteGoal = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("goals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      toast.success("Race deleted");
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
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleDoneClick = (goalId: string) => {
    setCompletingRaceId(goalId);
  };

  return (
    <div className="p-6 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-5xl md:text-6xl text-foreground">Training Plan</h1>
          <p className="text-muted-foreground mt-2 font-medium">
            Prepare for your races
          </p>
        </div>
        <CreateRaceDialog />
      </motion.div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 text-primary animate-spin" />
        </div>
      ) : raceGoals.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 flex flex-col items-center justify-center gap-4">
          <Flag className="h-12 w-12 text-primary/50" />
          <p className="text-muted-foreground text-center">
            No races yet. Add your first race to start planning!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {activeRaces.length > 0 && (
            <div className="space-y-4">
              {activeRaces.map((goal, i) => {
                const hasPlan = (goal.trainingWeeks?.length ?? 0) > 0;
                const raceDistance = extractRaceDistance(goal.description);

                return (
                  <motion.div
                    key={goal.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.3 }}
                    className="bg-card border border-border rounded-lg p-5 space-y-4 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm">🏁</span>
                          <p className="text-foreground font-semibold truncate">
                            {goal.name}
                          </p>
                        </div>
                        {goal.description && (
                          <p className="text-muted-foreground text-sm mt-1 truncate">
                            {goal.description.replace(/\ndistance:\w+/, "").replace(/^distance:\w+\n?/, "")}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleDoneClick(goal.id)}
                          className="text-xs text-primary hover:underline font-semibold px-2 flex items-center gap-1"
                          title="Mark as completed"
                        >
                          <Trophy className="h-3.5 w-3.5" />
                          Done
                        </button>
                        <button
                          onClick={() => deleteGoal.mutate(goal.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {goal.deadline && (
                      <div className="flex items-center gap-2 text-sm">
                        <Flag className="h-4 w-4 text-primary" />
                        <span className="text-foreground font-medium">
                          {format(parseISO(goal.deadline), "MMM d, yyyy")}
                        </span>
                        <span className="text-muted-foreground">
                          ({differenceInDays(parseISO(goal.deadline), new Date())} days away)
                        </span>
                      </div>
                    )}

                    <RaceTimesDisplay goalId={goal.id} raceDistance={raceDistance} />

                    <div className="flex items-center gap-2">
                      {goal.deadline && !hasPlan && (
                        <BuildPlanWizard
                          goalId={goal.id}
                          deadline={goal.deadline}
                        />
                      )}
                    </div>

                    <TrainingPlanManager
                      goalId={goal.id}
                      weeks={goal.trainingWeeks ?? []}
                      schedule={goal.schedule}
                      phaseVolumes={goal.phaseVolumes}
                      deadline={goal.deadline}
                      triSessions={triSessions}
                    />
                  </motion.div>
                );
              })}
            </div>
          )}

          {completedRaces.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                Completed
              </p>
              {completedRaces.map((goal) => (
                <div
                  key={goal.id}
                  className="bg-card border border-border rounded-lg p-4 opacity-60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm">✅</span>
                    <p className="text-foreground font-semibold truncate text-sm">
                      {goal.name}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteGoal.mutate(goal.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors p-1 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Race completion dialog */}
      {completingRaceId && (
        <RaceCompletionDialog
          goalId={completingRaceId}
          open={!!completingRaceId}
          onOpenChange={(v) => { if (!v) setCompletingRaceId(null); }}
          raceDistance={extractRaceDistance(
            raceGoals.find((g) => g.id === completingRaceId)?.description ?? null
          )}
          onComplete={() => completeGoal.mutate(completingRaceId)}
        />
      )}
    </div>
  );
};

export default TrainingPlan;
