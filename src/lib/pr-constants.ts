/**
 * Personal Record event definitions and matching utilities.
 */

export interface PREvent {
  name: string;
  distanceKm: number;
}

export const PR_EVENTS: Record<string, PREvent[]> = {
  run: [
    { name: "1km", distanceKm: 1 },
    { name: "1 mile", distanceKm: 1.609 },
    { name: "5k", distanceKm: 5 },
    { name: "10k", distanceKm: 10 },
    { name: "Half Marathon", distanceKm: 21.1 },
    { name: "Marathon", distanceKm: 42.2 },
  ],
  swim: [
    { name: "100m", distanceKm: 0.1 },
    { name: "200m", distanceKm: 0.2 },
    { name: "400m", distanceKm: 0.4 },
    { name: "1000m", distanceKm: 1 },
    { name: "1.9km", distanceKm: 1.9 },
    { name: "3.8km", distanceKm: 3.8 },
  ],
  bike: [
    { name: "5k", distanceKm: 5 },
    { name: "10k", distanceKm: 10 },
    { name: "20k", distanceKm: 20 },
    { name: "30k", distanceKm: 30 },
    { name: "40k", distanceKm: 40 },
    { name: "50k", distanceKm: 50 },
    { name: "90k", distanceKm: 90 },
    { name: "100k", distanceKm: 100 },
  ],
};

const TOLERANCE = 0.02; // ±2%

/**
 * Find matching PR event for a given discipline and distance.
 */
export function matchPREvent(discipline: string, distanceKm: number): PREvent | null {
  const events = PR_EVENTS[discipline];
  if (!events) return null;
  for (const ev of events) {
    const diff = Math.abs(distanceKm - ev.distanceKm) / ev.distanceKm;
    if (diff <= TOLERANCE) return ev;
  }
  return null;
}

/**
 * Estimate 1RM using Epley formula.
 */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/**
 * Format a time PR value (in seconds) for display.
 */
export function formatPRTime(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Format a weight PR value for display.
 */
export function formatPRWeight(kg: number): string {
  if (!kg || kg <= 0) return "—";
  return `${Number(kg.toFixed(1))} kg`;
}
