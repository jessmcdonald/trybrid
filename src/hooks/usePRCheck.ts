import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { matchPREvent, estimate1RM } from "@/lib/pr-constants";

export interface PRResult {
  isPR: boolean;
  eventName: string;
  prType: string;
  oldValue: number | null;
  newValue: number;
  category: string;
}

/**
 * Hook that provides PR checking functions for triathlon sessions and gym workouts.
 * PR history is preserved — every new record is inserted, never overwritten.
 */
export function usePRCheck() {
  const { user } = useAuth();

  /**
   * Get the current best value for a PR (lowest for time, highest for weight/volume).
   */
  const getBestValue = useCallback(
    async (category: string, eventName: string, prType: string): Promise<number | null> => {
      if (!user) return null;

      const isTimeBased = prType === "time";

      const { data } = await supabase
        .from("personal_records")
        .select("value")
        .eq("user_id", user.id)
        .eq("category", category)
        .eq("event_name", eventName)
        .eq("pr_type", prType)
        .order("value", { ascending: isTimeBased })
        .limit(1)
        .maybeSingle();

      return data ? Number(data.value) : null;
    },
    [user]
  );

  const checkTriathlonPR = useCallback(
    async (
      discipline: string,
      distanceKm: number,
      durationMinutes: number,
      sessionId?: string
    ): Promise<PRResult | null> => {
      if (!user) return null;

      const event = matchPREvent(discipline, distanceKm);
      if (!event) return null;

      const newTimeSeconds = durationMinutes * 60;
      if (newTimeSeconds <= 0) return null;

      const bestValue = await getBestValue(discipline, event.name, "time");

      // Always insert the record for history
      await supabase.from("personal_records").insert({
        user_id: user.id,
        category: discipline,
        event_name: event.name,
        pr_type: "time",
        value: newTimeSeconds,
        achieved_at: new Date().toISOString().split("T")[0],
        session_id: sessionId || null,
      });

      // Don't celebrate first-time entries
      if (bestValue === null) return null;

      // For time, lower is better
      if (newTimeSeconds >= bestValue) return null;

      return {
        isPR: true,
        eventName: event.name,
        prType: "time",
        oldValue: bestValue,
        newValue: newTimeSeconds,
        category: discipline,
      };
    },
    [user, getBestValue]
  );

  const checkGymPRs = useCallback(
    async (
      exercises: Array<{ name: string; sets: Array<{ reps: number; weight: number }> }>,
      workoutId?: string
    ): Promise<PRResult[]> => {
      if (!user) return [];

      const results: PRResult[] = [];

      for (const exercise of exercises) {
        let best1RM = 0;
        let best3RMWeight = 0;
        let totalVolume = 0;

        for (const set of exercise.sets) {
          const estimated = estimate1RM(set.weight, set.reps);
          if (estimated > best1RM) best1RM = estimated;
          if (set.reps >= 3 && set.weight > best3RMWeight) best3RMWeight = set.weight;
          totalVolume += set.weight * set.reps;
        }

        const prChecks: Array<{ type: string; value: number }> = [];
        if (best1RM > 0) prChecks.push({ type: "1rm", value: best1RM });
        if (best3RMWeight > 0) prChecks.push({ type: "3rm", value: best3RMWeight });
        if (totalVolume > 0) prChecks.push({ type: "volume", value: totalVolume });

        for (const check of prChecks) {
          const bestValue = await getBestValue("gym", exercise.name, check.type);

          // Always insert for history
          await supabase.from("personal_records").insert({
            user_id: user.id,
            category: "gym",
            event_name: exercise.name,
            pr_type: check.type,
            value: check.value,
            achieved_at: new Date().toISOString().split("T")[0],
            workout_id: workoutId || null,
          });

          // Don't celebrate first-time entries
          if (bestValue === null) continue;

          // For gym, higher is better
          if (check.value <= bestValue) continue;

          results.push({
            isPR: true,
            eventName: exercise.name,
            prType: check.type,
            oldValue: bestValue,
            newValue: check.value,
            category: "gym",
          });
        }
      }

      return results;
    },
    [user, getBestValue]
  );

  return { checkTriathlonPR, checkGymPRs };
}
