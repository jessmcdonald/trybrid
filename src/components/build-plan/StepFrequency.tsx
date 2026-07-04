import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Waves, Bike, PersonStanding, Dumbbell } from "lucide-react";
import type { Frequency } from "./types";

const DISCIPLINES = [
  { key: "swim" as const, label: "Swim", icon: Waves, color: "text-cyan-400" },
  { key: "bike" as const, label: "Bike", icon: Bike, color: "text-amber-400" },
  { key: "run" as const, label: "Run", icon: PersonStanding, color: "text-violet-400" },
  { key: "strength" as const, label: "Strength", icon: Dumbbell, color: "text-fuchsia-400" },
];

interface Props {
  frequency: Frequency;
  setFrequency: (f: Frequency) => void;
}

const StepFrequency = ({ frequency, setFrequency }: Props) => {
  const total = frequency.swim + frequency.bike + frequency.run + frequency.strength;

  return (
    <div className="space-y-4 mt-2">
      <p className="text-sm text-muted-foreground">
        How many sessions per week for each discipline?
      </p>
      {DISCIPLINES.map((d) => (
        <div key={d.key} className="flex items-center gap-3">
          <div className="flex items-center gap-2 flex-1">
            <d.icon className={`h-4 w-4 ${d.color}`} />
            <Label className={`text-sm font-semibold ${d.color}`}>
              {d.label}
            </Label>
          </div>
          <div className="relative w-24 shrink-0">
            <Input
              type="number"
              min={0}
              max={7}
              value={frequency[d.key] || ""}
              onChange={(e) =>
                setFrequency({
                  ...frequency,
                  [d.key]: Number(e.target.value) || 0,
                })
              }
              placeholder="0"
              className="bg-secondary border-border h-9 pr-14 text-center"
            />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              /week
            </span>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between pt-2 border-t border-border">
        <span className="text-xs text-muted-foreground">
          {total} sessions/week
        </span>
        {total > 14 && (
          <span className="text-xs font-semibold text-destructive">
            That's a lot of sessions!
          </span>
        )}
      </div>
    </div>
  );
};

export default StepFrequency;
