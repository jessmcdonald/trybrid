import { useState } from "react";
import { Waves, Bike, PersonStanding, Dumbbell, Plus, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DAYS, WORKOUT_TYPES, DISCIPLINE_COLORS } from "./constants";
import type { Frequency, ScheduleEntry } from "./types";

interface Props {
  frequency: Frequency;
  schedule: ScheduleEntry[];
  setSchedule: (s: ScheduleEntry[]) => void;
}

const DISCIPLINE_ICONS: Record<string, typeof Waves> = {
  swim: Waves,
  bike: Bike,
  run: PersonStanding,
  strength: Dumbbell,
};

const StepSchedule = ({ frequency, schedule, setSchedule }: Props) => {
  const [activeDay, setActiveDay] = useState<number | null>(null);

  const placed: Record<string, number> = { swim: 0, bike: 0, run: 0, strength: 0 };
  schedule.forEach((s) => {
    placed[s.discipline] = (placed[s.discipline] || 0) + 1;
  });

  const available = (
    Object.keys(WORKOUT_TYPES) as Array<keyof typeof WORKOUT_TYPES>
  ).filter((d) => placed[d] < frequency[d]);

  const addEntry = (day: number, discipline: string, workoutType: string) => {
    setSchedule([...schedule, { day, discipline, workoutType }]);
    setActiveDay(null);
  };

  const removeEntry = (idx: number) => {
    setSchedule(schedule.filter((_, i) => i !== idx));
  };

  const totalNeeded = frequency.swim + frequency.bike + frequency.run + frequency.strength;

  return (
    <div className="space-y-3 mt-2 h-full flex flex-col">
      <p className="text-sm text-muted-foreground">
        Assign workouts to days. {schedule.length}/{totalNeeded} placed.
      </p>

      <div className="flex gap-3 text-xs flex-wrap">
        {(["swim", "bike", "run", "strength"] as const).map((d) => {
          const rem = frequency[d] - placed[d];
          if (frequency[d] === 0) return null;
          return (
            <span
              key={d}
              className={`${DISCIPLINE_COLORS[d]} ${
                rem === 0 ? "opacity-50" : ""
              }`}
            >
              {rem} {d} left
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-3 flex-1 auto-rows-fr min-h-0">
        {DAYS.map((day, dayIdx) => {
          const dayEntries = schedule
            .map((s, i) => ({ ...s, idx: i }))
            .filter((s) => s.day === dayIdx);

          return (
            <div key={day} className="space-y-1 min-w-0 h-full">
              <p className="text-xs text-muted-foreground text-center font-semibold">
                {day}
              </p>
              <div className="bg-secondary/50 border border-border rounded-md h-full min-h-[180px] p-2.5 space-y-2 overflow-hidden">
                {dayEntries.map((entry) => {
                  const Icon = DISCIPLINE_ICONS[entry.discipline];
                  return (
                    <div
                      key={entry.idx}
                      className={`text-sm rounded px-2 py-2 flex items-start gap-1.5 bg-background border border-border min-h-[56px] w-full overflow-hidden ${
                        DISCIPLINE_COLORS[entry.discipline] || ""
                      }`}
                    >
                      {Icon && <Icon className="h-3 w-3 shrink-0 mt-0.5" />}
                      <span className="min-w-0 flex-1 whitespace-normal break-words [overflow-wrap:anywhere] leading-snug">
                        {entry.workoutType}
                      </span>
                      <button
                        onClick={() => removeEntry(entry.idx)}
                        className="shrink-0 hover:text-destructive mt-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
                {available.length > 0 && (
                  <Popover
                    open={activeDay === dayIdx}
                    onOpenChange={(v) => setActiveDay(v ? dayIdx : null)}
                  >
                    <PopoverTrigger asChild>
                      <button className="w-full flex justify-center py-0.5 text-muted-foreground hover:text-foreground transition-colors">
                        <Plus className="h-3 w-3" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="w-48 p-2 bg-card border-border"
                      side="bottom"
                      align="center"
                    >
                      <div className="space-y-2">
                        {available.map((disc) => (
                          <div key={disc}>
                            <p
                              className={`text-xs font-semibold ${DISCIPLINE_COLORS[disc]} mb-1`}
                            >
                              {disc.charAt(0).toUpperCase() + disc.slice(1)}
                            </p>
                            {WORKOUT_TYPES[disc].map((wt) => (
                              <button
                                key={wt.key}
                                onClick={() =>
                                  addEntry(dayIdx, disc, wt.label)
                                }
                                className="w-full text-left text-xs px-2 py-1 rounded hover:bg-secondary text-foreground transition-colors"
                              >
                                {wt.label}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default StepSchedule;
