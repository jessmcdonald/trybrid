import { useState, useMemo } from "react";
import { differenceInWeeks, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { CalendarPlus } from "lucide-react";

const PHASES = [
  { key: "base", label: "Base", description: "Aerobic foundation & volume building", color: "text-blue-400" },
  { key: "build", label: "Build", description: "Increasing intensity & race-specific work", color: "text-amber-400" },
  { key: "peak", label: "Peak", description: "High intensity, race simulation", color: "text-red-400" },
  { key: "taper", label: "Taper", description: "Reduce volume, stay sharp", color: "text-green-400" },
] as const;

interface BuildPlanDialogProps {
  goalId: string;
  deadline: string;
  onBuild: (plan: { phase: string; weeks: number }[]) => void;
  isPending?: boolean;
}

const BuildPlanDialog = ({ goalId, deadline, onBuild, isPending }: BuildPlanDialogProps) => {
  const [open, setOpen] = useState(false);
  const [phaseWeeks, setPhaseWeeks] = useState<Record<string, string>>({
    base: "",
    build: "",
    peak: "",
    taper: "",
  });

  const maxWeeks = useMemo(() => {
    const diff = differenceInWeeks(parseISO(deadline), new Date());
    return Math.max(0, diff);
  }, [deadline]);

  const totalWeeks = Object.values(phaseWeeks).reduce(
    (sum, v) => sum + (Number(v) || 0),
    0
  );

  const remaining = maxWeeks - totalWeeks;
  const isValid = totalWeeks > 0 && totalWeeks <= maxWeeks;

  const handleSubmit = () => {
    const plan = PHASES
      .map((p) => ({ phase: p.label, weeks: Number(phaseWeeks[p.key]) || 0 }))
      .filter((p) => p.weeks > 0);
    onBuild(plan);
    setOpen(false);
    setPhaseWeeks({ base: "", build: "", peak: "", taper: "" });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
          <CalendarPlus className="h-3 w-3" /> Build Plan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Build Training Plan</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Allocate weeks across training phases. You have{" "}
            <span className="text-foreground font-semibold">{maxWeeks}</span> weeks until race day.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 mt-2">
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
                  value={phaseWeeks[phase.key]}
                  onChange={(e) =>
                    setPhaseWeeks((prev) => ({
                      ...prev,
                      [phase.key]: e.target.value,
                    }))
                  }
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
              {totalWeeks} of {maxWeeks} weeks allocated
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

          <Button
            className="w-full"
            disabled={!isValid || isPending}
            onClick={handleSubmit}
          >
            Build Plan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BuildPlanDialog;
