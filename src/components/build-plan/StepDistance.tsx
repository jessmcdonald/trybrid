import type { RaceDistance } from "./types";

interface Props {
  selected: RaceDistance | null;
  setSelected: (d: RaceDistance) => void;
}

const DISTANCES: { key: RaceDistance; label: string; description: string; distances: string }[] = [
  { key: "full", label: "Full / Ironman", description: "The ultimate endurance challenge", distances: "3.8 km swim · 180 km bike · 42.2 km run" },
  { key: "middle", label: "Middle / 70.3", description: "Half the full, twice the fun", distances: "1.9 km swim · 90 km bike · 21.1 km run" },
  { key: "t100", label: "T100", description: "The new-format professional distance", distances: "2 km swim · 80 km bike · 18 km run" },
  { key: "olympic", label: "Olympic", description: "The classic Olympic distance", distances: "1.5 km swim · 40 km bike · 10 km run" },
  { key: "sprint", label: "Sprint", description: "Fast and furious", distances: "0.75 km swim · 20 km bike · 5 km run" },
  { key: "supersprint", label: "Super Sprint", description: "Short and sharp", distances: "0.4 km swim · 10 km bike · 2.5 km run" },
];

const StepDistance = ({ selected, setSelected }: Props) => {
  return (
    <div className="space-y-3 mt-2">
      <p className="text-sm text-muted-foreground">
        Select your race distance to get suggested training volumes.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {DISTANCES.map((d) => (
          <button
            key={d.key}
            onClick={() => setSelected(d.key)}
            className={`text-left rounded-lg border p-4 transition-all ${
              selected === d.key
                ? "border-primary bg-primary/10 ring-1 ring-primary"
                : "border-border bg-secondary/30 hover:border-primary/40"
            }`}
          >
            <p className="text-foreground font-semibold text-sm">{d.label}</p>
            <p className="text-muted-foreground text-xs mt-1">{d.description}</p>
            <p className="text-primary text-xs mt-2 font-medium">{d.distances}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

export default StepDistance;
