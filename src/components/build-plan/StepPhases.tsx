import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PHASES } from "./constants";
import type { PhaseAllocation } from "./types";

interface Props {
  maxWeeks: number;
  phases: PhaseAllocation[];
  setPhases: (p: PhaseAllocation[]) => void;
}

const StepPhases = ({ maxWeeks, phases, setPhases }: Props) => {
  const phaseMap: Record<string, number> = {};
  phases.forEach((p) => {
    phaseMap[p.phase] = p.weeks;
  });

  const total = phases.reduce((s, p) => s + p.weeks, 0);
  const remaining = maxWeeks - total;

  const update = (phase: string, value: string) => {
    const weeks = Number(value) || 0;
    const newPhases = PHASES.map((p) => ({
      phase: p.label,
      weeks: p.label === phase ? weeks : phaseMap[p.label] || 0,
    })).filter((p) => p.weeks > 0);
    setPhases(newPhases);
  };

  return (
    <div className="space-y-3 mt-2">
      <p className="text-sm text-muted-foreground">
        Allocate weeks across phases.{" "}
        <span className="text-foreground font-semibold">{maxWeeks}</span> weeks
        until race day.
      </p>
      {PHASES.map((phase) => (
        <div key={phase.key} className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <Label className={`text-sm font-semibold ${phase.color}`}>
              {phase.label}
            </Label>
            <p className="text-xs text-muted-foreground truncate">
              {phase.description}
            </p>
          </div>
          <div className="relative w-20 shrink-0">
            <Input
              type="number"
              min={0}
              max={maxWeeks}
              value={phaseMap[phase.label] || ""}
              onChange={(e) => update(phase.label, e.target.value)}
              placeholder="0"
              className="bg-secondary border-border h-9 pr-8 text-center"
            />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              wk
            </span>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between pt-2 border-t border-border">
        <span className="text-xs text-muted-foreground">
          {total} of {maxWeeks} weeks
        </span>
        <span
          className={`text-xs font-semibold ${
            remaining < 0
              ? "text-destructive"
              : remaining === 0
              ? "text-green-400"
              : "text-muted-foreground"
          }`}
        >
          {remaining < 0
            ? `${Math.abs(remaining)} over`
            : `${remaining} remaining`}
        </span>
      </div>
    </div>
  );
};

export default StepPhases;
