import { Input } from "@/components/ui/input";
import { Waves, Bike, PersonStanding, Dumbbell } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DISCIPLINE_COLORS } from "./constants";
import type { PhaseAllocation, VolumeEntry } from "./types";

interface Props {
  phases: PhaseAllocation[];
  volumes: VolumeEntry[];
  setVolumes: (v: VolumeEntry[]) => void;
}

const DISCIPLINE_ICONS: Record<string, typeof Waves> = {
  swim: Waves,
  bike: Bike,
  run: PersonStanding,
  strength: Dumbbell,
};

const PHASE_COLORS: Record<string, string> = {
  Base: "data-[state=active]:text-blue-400",
  Build: "data-[state=active]:text-amber-400",
  Peak: "data-[state=active]:text-red-400",
  Taper: "data-[state=active]:text-green-400",
};

const StepVolumes = ({ phases, volumes, setVolumes }: Props) => {
  const activePhases = phases.filter((p) => p.weeks > 0);

  const updateVolume = (
    phase: string,
    discipline: string,
    workoutType: string,
    field: "distanceKm" | "durationMinutes",
    value: string
  ) => {
    setVolumes(
      volumes.map((v) =>
        v.phase === phase &&
        v.discipline === discipline &&
        v.workoutType === workoutType
          ? { ...v, [field]: Number(value) || 0 }
          : v
      )
    );
  };

  return (
    <div className="space-y-3 mt-2">
      <p className="text-sm text-muted-foreground">
        Set distance & duration per workout type for each training phase.
      </p>
      <Tabs defaultValue={activePhases[0]?.phase} className="w-full">
        <TabsList className="w-full bg-secondary">
          {activePhases.map((p) => (
            <TabsTrigger
              key={p.phase}
              value={p.phase}
              className={`flex-1 text-xs ${PHASE_COLORS[p.phase] || ""}`}
            >
              {p.phase}
            </TabsTrigger>
          ))}
        </TabsList>
        {activePhases.map((p) => {
          const phaseVolumes = volumes.filter((v) => v.phase === p.phase);
          return (
            <TabsContent
              key={p.phase}
              value={p.phase}
              className="space-y-2 mt-2"
            >
              {phaseVolumes.map((v) => {
                const Icon = DISCIPLINE_ICONS[v.discipline];
                const isStrength = v.discipline === "strength";
                return (
                  <div
                    key={`${v.discipline}-${v.workoutType}`}
                    className="flex items-center gap-2 bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  >
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      {Icon && (
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            DISCIPLINE_COLORS[v.discipline] || ""
                          }`}
                        />
                      )}
                      <span className="text-xs text-foreground truncate">
                        {v.workoutType}
                      </span>
                    </div>
                    {!isStrength && (
                      <div className="relative w-20 shrink-0">
                        <Input
                          type="number"
                          min={0}
                          step={0.1}
                          value={v.distanceKm || ""}
                          onChange={(e) =>
                            updateVolume(
                              p.phase,
                              v.discipline,
                              v.workoutType,
                              "distanceKm",
                              e.target.value
                            )
                          }
                          placeholder="0"
                          className="bg-background border-border h-8 pr-7 text-xs text-center"
                        />
                        <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                          km
                        </span>
                      </div>
                    )}
                    <div className="relative w-20 shrink-0">
                      <Input
                        type="number"
                        min={0}
                        value={v.durationMinutes || ""}
                        onChange={(e) =>
                          updateVolume(
                            p.phase,
                            v.discipline,
                            v.workoutType,
                            "durationMinutes",
                            e.target.value
                          )
                        }
                        placeholder="0"
                        className="bg-background border-border h-8 pr-8 text-xs text-center"
                      />
                      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                        min
                      </span>
                    </div>
                  </div>
                );
              })}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default StepVolumes;
