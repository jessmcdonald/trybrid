import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const PHASES = [
  { key: "base", label: "Base", color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/30" },
  { key: "build", label: "Build", color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/30" },
  { key: "peak", label: "Peak", color: "text-red-400", bg: "bg-red-400/10", border: "border-red-400/30" },
  { key: "taper", label: "Taper", color: "text-green-400", bg: "bg-green-400/10", border: "border-green-400/30" },
  { key: "recover", label: "Recover", color: "text-purple-400", bg: "bg-purple-400/10", border: "border-purple-400/30" },
] as const;

interface WeekPhaseBadgeProps {
  phase: string | null;
  onSave: (phase: string | null) => void;
}

const WeekPhaseBadge = ({ phase, onSave }: WeekPhaseBadgeProps) => {
  const [open, setOpen] = useState(false);

  const current = PHASES.find((p) => p.key === phase?.toLowerCase());

  const handleSelect = (key: string) => {
    // Toggle off if already selected
    if (current?.key === key) {
      onSave(null);
    } else {
      onSave(key);
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          onClick={(e) => e.stopPropagation()}
          className={`text-[10px] font-semibold rounded-full px-2.5 py-0.5 border transition-colors ${
            current
              ? `${current.color} ${current.bg} ${current.border} hover:opacity-80`
              : "text-muted-foreground bg-secondary/50 border-border hover:border-primary/30"
          }`}
        >
          {current ? current.label : "Phase"}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-1.5 bg-card border-border"
        onClick={(e) => e.stopPropagation()}
        align="start"
      >
        <div className="flex gap-1">
          {PHASES.map((p) => (
            <button
              key={p.key}
              onClick={() => handleSelect(p.key)}
              className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                current?.key === p.key
                  ? `${p.color} ${p.bg} ${p.border}`
                  : `text-muted-foreground border-border hover:${p.color} hover:${p.border}`
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default WeekPhaseBadge;
