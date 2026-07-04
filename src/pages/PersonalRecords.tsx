import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { Trophy, Waves, Bike, PersonStanding, Dumbbell } from "lucide-react";
import { PR_EVENTS, formatPRTime, formatPRWeight } from "@/lib/pr-constants";

const CATEGORY_CONFIG: Record<string, { label: string; icon: typeof Trophy; color: string; bgColor: string }> = {
  swim: { label: "Swim", icon: Waves, color: "text-cyan-400", bgColor: "bg-cyan-400/10" },
  bike: { label: "Bike", icon: Bike, color: "text-amber-400", bgColor: "bg-amber-400/10" },
  run: { label: "Run", icon: PersonStanding, color: "text-violet-400", bgColor: "bg-violet-400/10" },
  gym: { label: "Gym", icon: Dumbbell, color: "text-primary", bgColor: "bg-primary/10" },
};

/**
 * From all PR history rows, find the best value per (category, event_name, pr_type).
 * For "time" PRs, best = lowest. For gym PRs, best = highest.
 */
function getBestRecords(records: any[]) {
  const map = new Map<string, any>();

  for (const r of records) {
    const key = `${r.category}-${r.event_name}-${r.pr_type}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, r);
      continue;
    }

    const isTimeBased = r.pr_type === "time";
    const isBetter = isTimeBased
      ? Number(r.value) < Number(existing.value)
      : Number(r.value) > Number(existing.value);

    if (isBetter) {
      map.set(key, r);
    }
  }

  return map;
}

const PersonalRecords = () => {
  const { user } = useAuth();

  const { data: records, isLoading } = useQuery({
    queryKey: ["personal-records", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("personal_records")
        .select("*")
        .eq("user_id", user.id)
        .order("category")
        .order("event_name");
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const bestMap = getBestRecords(records ?? []);

  const getRecord = (category: string, eventName: string, prType: string) => {
    return bestMap.get(`${category}-${eventName}-${prType}`);
  };

  const gymExercises = [...new Set(records?.filter((r) => r.category === "gym").map((r) => r.event_name) ?? [])].sort();

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <Trophy className="h-7 w-7 text-yellow-400" />
        <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">Personal Records</h1>
      </motion.div>

      {isLoading && <p className="text-muted-foreground">Loading...</p>}

      {(["swim", "bike", "run"] as const).map((discipline) => {
        const config = CATEGORY_CONFIG[discipline];
        const Icon = config.icon;
        const events = PR_EVENTS[discipline];

        return (
          <motion.div
            key={discipline}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card border border-border rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <div className={`p-1.5 rounded-md ${config.bgColor}`}>
                <Icon className={`h-4 w-4 ${config.color}`} />
              </div>
              <h2 className="font-semibold text-foreground">{config.label}</h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {events.map((ev) => {
                const record = getRecord(discipline, ev.name, "time");
                return (
                  <div
                    key={ev.name}
                    className={`rounded-lg border p-3 ${
                      record ? "border-primary/30 bg-primary/5" : "border-border bg-secondary/30"
                    }`}
                  >
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{ev.name}</p>
                    <p className={`text-lg font-bold mt-1 ${record ? "text-foreground" : "text-muted-foreground/40"}`}>
                      {record ? formatPRTime(Number(record.value)) : "—"}
                    </p>
                    {record && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">{record.achieved_at}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        );
      })}

      {gymExercises.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card border border-border rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-md ${CATEGORY_CONFIG.gym.bgColor}`}>
              <Dumbbell className={`h-4 w-4 ${CATEGORY_CONFIG.gym.color}`} />
            </div>
            <h2 className="font-semibold text-foreground">Gym</h2>
          </div>

          <div className="space-y-2">
            {gymExercises.map((exercise) => {
              const rm1 = getRecord("gym", exercise, "1rm");
              const rm3 = getRecord("gym", exercise, "3rm");
              const vol = getRecord("gym", exercise, "volume");

              return (
                <div key={exercise} className="rounded-lg border border-border bg-secondary/30 p-3">
                  <p className="text-sm font-semibold text-foreground mb-2">{exercise}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">1RM</p>
                      <p className={`text-sm font-bold ${rm1 ? "text-foreground" : "text-muted-foreground/40"}`}>
                        {rm1 ? formatPRWeight(Number(rm1.value)) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">3RM</p>
                      <p className={`text-sm font-bold ${rm3 ? "text-foreground" : "text-muted-foreground/40"}`}>
                        {rm3 ? formatPRWeight(Number(rm3.value)) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Volume</p>
                      <p className={`text-sm font-bold ${vol ? "text-foreground" : "text-muted-foreground/40"}`}>
                        {vol ? `${Number(vol.value).toFixed(0)} kg` : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {!isLoading && (!records || records.length === 0) && (
        <div className="text-center py-12">
          <Trophy className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">No personal records yet.</p>
          <p className="text-sm text-muted-foreground/60 mt-1">
            Log sessions to start tracking your PRs!
          </p>
        </div>
      )}
    </div>
  );
};

export default PersonalRecords;
