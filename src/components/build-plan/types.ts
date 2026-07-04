export type RaceDistance = "full" | "middle" | "t100" | "olympic" | "sprint" | "supersprint";

export interface PhaseAllocation {
  phase: string;
  weeks: number;
}

export interface Frequency {
  swim: number;
  bike: number;
  run: number;
  strength: number;
}

export interface ScheduleEntry {
  day: number; // 0=Mon, 6=Sun
  discipline: string;
  workoutType: string;
}

export interface VolumeEntry {
  phase: string;
  discipline: string;
  workoutType: string;
  distanceKm: number;
  durationMinutes: number;
}
