export const PHASES = [
  { key: "base", label: "Base", description: "Aerobic foundation & volume building", color: "text-blue-400" },
  { key: "build", label: "Build", description: "Increasing intensity & race-specific work", color: "text-amber-400" },
  { key: "peak", label: "Peak", description: "High intensity, race simulation", color: "text-red-400" },
  { key: "taper", label: "Taper", description: "Reduce volume, stay sharp", color: "text-green-400" },
] as const;

export const WORKOUT_TYPES = {
  swim: [
    { key: "endurance-stamina", label: "Endurance/Stamina" },
    { key: "technique", label: "Technique" },
    { key: "speed-power", label: "Speed/Power" },
    { key: "open-water", label: "Open Water" },
  ],
  bike: [
    { key: "endurance", label: "Endurance" },
    { key: "recovery", label: "Recovery" },
    { key: "intervals", label: "Intervals" },
    { key: "hill-climbing", label: "Hill Climbing" },
  ],
  run: [
    { key: "long-run", label: "Long Run" },
    { key: "hill-repeats", label: "Hill Repeats" },
    { key: "intervals", label: "Intervals" },
    { key: "tempo", label: "Tempo" },
  ],
  strength: [
    { key: "upper-body", label: "Upper Body" },
    { key: "lower-body", label: "Lower Body" },
    { key: "full-body", label: "Full Body" },
    { key: "push", label: "Push" },
    { key: "pull", label: "Pull" },
    { key: "legs", label: "Legs" },
  ],
} as const;

export const STRENGTH_TYPES = WORKOUT_TYPES.strength;

export const GRIP_OPTIONS = [
  { key: "pronated_wide", label: "Pronated Wide" },
  { key: "pronated", label: "Pronated" },
  { key: "pronated_close", label: "Pronated Close" },
  { key: "supinated_wide", label: "Supinated Wide" },
  { key: "supinated", label: "Supinated" },
  { key: "supinated_close", label: "Supinated Close" },
  { key: "neutral", label: "Neutral" },
] as const;

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const DISCIPLINE_COLORS: Record<string, string> = {
  swim: "text-cyan-400",
  bike: "text-amber-400",
  run: "text-violet-400",
  strength: "text-fuchsia-400",
};

// Race distances in km per discipline
export const RACE_DISTANCES: Record<string, { swim: number; bike: number; run: number }> = {
  full: { swim: 3.8, bike: 180, run: 42.2 },
  middle: { swim: 1.9, bike: 90, run: 21.1 },
  t100: { swim: 2, bike: 80, run: 18 },
  olympic: { swim: 1.5, bike: 40, run: 10 },
  sprint: { swim: 0.75, bike: 20, run: 5 },
  supersprint: { swim: 0.4, bike: 10, run: 2.5 },
};

// Suggested weekly volume multipliers per phase (fraction of race distance per session)
// Base: moderate, Build: increasing, Peak: highest, Taper: reduced
export const PHASE_VOLUME_MULTIPLIERS: Record<string, Record<string, { distanceMult: number; durationPerKm: number }>> = {
  base: {
    swim: { distanceMult: 0.5, durationPerKm: 25 },
    bike: { distanceMult: 0.35, durationPerKm: 2.5 },
    run: { distanceMult: 0.4, durationPerKm: 6 },
  },
  build: {
    swim: { distanceMult: 0.7, durationPerKm: 23 },
    bike: { distanceMult: 0.5, durationPerKm: 2.3 },
    run: { distanceMult: 0.6, durationPerKm: 5.5 },
  },
  peak: {
    swim: { distanceMult: 0.9, durationPerKm: 22 },
    bike: { distanceMult: 0.65, durationPerKm: 2.2 },
    run: { distanceMult: 0.8, durationPerKm: 5.2 },
  },
  taper: {
    swim: { distanceMult: 0.35, durationPerKm: 24 },
    bike: { distanceMult: 0.25, durationPerKm: 2.4 },
    run: { distanceMult: 0.3, durationPerKm: 5.8 },
  },
};
