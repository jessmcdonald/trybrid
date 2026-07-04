/**
 * Generates workout suggestions based on race target times and workout type.
 * Uses target race paces to derive appropriate training intensities.
 */

import { RACE_DISTANCES } from "@/components/build-plan/constants";

interface RaceTargetTimes {
  swim_seconds: number;
  bike_seconds: number;
  run_seconds: number;
}

export interface WorkoutSuggestion {
  title: string;
  description: string;
  intervals?: { name: string; detail: string }[];
  totalDistance?: string;
  totalDuration?: string;
}

// Pace helpers
function formatPacePerKm(secPerKm: number): string {
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s).padStart(2, "0")}/km`;
}

function formatPacePer100m(secPer100: number): string {
  const m = Math.floor(secPer100 / 60);
  const s = Math.round(secPer100 % 60);
  return `${m}:${String(s).padStart(2, "0")}/100m`;
}

function formatKmh(kmh: number): string {
  return `${kmh.toFixed(1)} km/h`;
}

export function generateWorkoutSuggestion(
  discipline: string,
  workoutType: string,
  raceTargets: RaceTargetTimes | null,
  raceDistance: string | null,
): WorkoutSuggestion | null {
  if (!raceTargets || !raceDistance) return null;

  const dist = RACE_DISTANCES[raceDistance];
  if (!dist) return null;

  if (discipline === "run") {
    return generateRunSuggestion(workoutType, raceTargets.run_seconds, dist.run);
  }
  if (discipline === "swim") {
    return generateSwimSuggestion(workoutType, raceTargets.swim_seconds, dist.swim);
  }
  if (discipline === "bike") {
    return generateBikeSuggestion(workoutType, raceTargets.bike_seconds, dist.bike);
  }

  return null;
}

function generateRunSuggestion(
  workoutType: string,
  targetSeconds: number,
  distanceKm: number,
): WorkoutSuggestion | null {
  if (!targetSeconds || !distanceKm) return null;

  const raceSecPerKm = targetSeconds / distanceKm;
  const racePace = formatPacePerKm(raceSecPerKm);

  const type = workoutType.toLowerCase();

  if (type.includes("interval")) {
    const intervalPace = raceSecPerKm * 0.9; // ~10% faster than race pace
    const recoveryPace = raceSecPerKm * 1.3;
    return {
      title: "Interval Run",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `10 min easy jog at ${formatPacePerKm(raceSecPerKm * 1.3)}` },
        { name: "5 × 1km repeats", detail: `at ${formatPacePerKm(intervalPace)} with 90s recovery jog` },
        { name: "Cool-down", detail: `10 min easy jog at ${formatPacePerKm(recoveryPace)}` },
      ],
      totalDistance: "~9 km",
      totalDuration: "~45 min",
    };
  }

  if (type.includes("tempo")) {
    const tempoPace = raceSecPerKm * 1.05; // slightly slower than race pace
    return {
      title: "Tempo Run",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `10 min easy at ${formatPacePerKm(raceSecPerKm * 1.25)}` },
        { name: "Tempo block", detail: `20-30 min at ${formatPacePerKm(tempoPace)}` },
        { name: "Cool-down", detail: `10 min easy jog` },
      ],
      totalDistance: "~8-10 km",
      totalDuration: "~40-50 min",
    };
  }

  if (type.includes("long")) {
    const longPace = raceSecPerKm * 1.15; // 15% slower than race pace
    return {
      title: "Long Run",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Steady effort", detail: `Entire run at ${formatPacePerKm(longPace)}` },
        { name: "Last 3 km", detail: `Optional progression to ${formatPacePerKm(raceSecPerKm * 1.05)}` },
      ],
      totalDuration: "~60-90 min",
    };
  }

  if (type.includes("hill")) {
    const hillPace = raceSecPerKm * 0.95;
    return {
      title: "Hill Repeats",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `15 min easy jog` },
        { name: "6-8 × 60s hill sprints", detail: `Hard effort (~${formatPacePerKm(hillPace)} effort), jog down recovery` },
        { name: "Cool-down", detail: `10 min easy jog` },
      ],
      totalDuration: "~40-50 min",
    };
  }

  return null;
}

function generateSwimSuggestion(
  workoutType: string,
  targetSeconds: number,
  distanceKm: number,
): WorkoutSuggestion | null {
  if (!targetSeconds || !distanceKm) return null;

  const raceSecPer100 = targetSeconds / (distanceKm * 10);
  const racePace = formatPacePer100m(raceSecPer100);

  const type = workoutType.toLowerCase();

  if (type.includes("endurance") || type.includes("stamina")) {
    const endurancePace = raceSecPer100 * 1.1;
    return {
      title: "Endurance Swim",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `200m easy mixed stroke` },
        { name: "Main set", detail: `4 × 400m at ${formatPacePer100m(endurancePace)} with 20s rest` },
        { name: "Cool-down", detail: `200m easy` },
      ],
      totalDistance: "~2000m",
      totalDuration: "~40-45 min",
    };
  }

  if (type.includes("technique")) {
    return {
      title: "Technique Swim",
      description: `Focus on form at target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `300m easy` },
        { name: "Drill set", detail: `4 × 50m catch-up drill, 4 × 50m fingertip drag` },
        { name: "Form set", detail: `6 × 100m at ${formatPacePer100m(raceSecPer100 * 1.05)} focusing on stroke count` },
        { name: "Cool-down", detail: `200m easy` },
      ],
      totalDistance: "~1500m",
      totalDuration: "~35-40 min",
    };
  }

  if (type.includes("speed") || type.includes("power")) {
    const speedPace = raceSecPer100 * 0.85;
    return {
      title: "Speed/Power Swim",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `300m easy` },
        { name: "Speed set", detail: `8 × 50m at ${formatPacePer100m(speedPace)} with 30s rest` },
        { name: "Power set", detail: `4 × 100m at ${formatPacePer100m(raceSecPer100 * 0.9)} with 20s rest` },
        { name: "Cool-down", detail: `200m easy` },
      ],
      totalDistance: "~1500m",
      totalDuration: "~35-40 min",
    };
  }

  if (type.includes("open water")) {
    return {
      title: "Open Water Swim",
      description: `Based on your target race pace of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `5 min easy swim` },
        { name: "Main set", detail: `Continuous swim at ${formatPacePer100m(raceSecPer100 * 1.05)} with sighting every 8 strokes` },
        { name: "Practice", detail: `3 × race-start bursts: 30s hard then settle to race pace` },
      ],
      totalDuration: "~30-45 min",
    };
  }

  return null;
}

function generateBikeSuggestion(
  workoutType: string,
  targetSeconds: number,
  distanceKm: number,
): WorkoutSuggestion | null {
  if (!targetSeconds || !distanceKm) return null;

  const raceHours = targetSeconds / 3600;
  const raceKmh = distanceKm / raceHours;
  const racePace = formatKmh(raceKmh);

  const type = workoutType.toLowerCase();

  if (type.includes("endurance")) {
    const enduranceKmh = raceKmh * 0.8;
    return {
      title: "Endurance Ride",
      description: `Based on your target race speed of ${racePace}`,
      intervals: [
        { name: "Steady ride", detail: `Maintain ${formatKmh(enduranceKmh)} - ${formatKmh(raceKmh * 0.85)}` },
        { name: "Cadence", detail: `Keep 80-90 RPM, stay in aerobic zone` },
      ],
      totalDuration: "~90-120 min",
    };
  }

  if (type.includes("recovery")) {
    const recoveryKmh = raceKmh * 0.65;
    return {
      title: "Recovery Ride",
      description: `Easy spin well below race pace of ${racePace}`,
      intervals: [
        { name: "Easy spin", detail: `${formatKmh(recoveryKmh)} - ${formatKmh(raceKmh * 0.7)}, high cadence 90+ RPM` },
      ],
      totalDuration: "~45-60 min",
    };
  }

  if (type.includes("interval")) {
    const intervalKmh = raceKmh * 1.1;
    return {
      title: "Bike Intervals",
      description: `Based on your target race speed of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `15 min easy spin` },
        { name: "5 × 4 min efforts", detail: `at ${formatKmh(intervalKmh)} with 3 min recovery` },
        { name: "Cool-down", detail: `10 min easy spin` },
      ],
      totalDuration: "~60 min",
    };
  }

  if (type.includes("hill")) {
    return {
      title: "Hill Climbing",
      description: `Based on your target race speed of ${racePace}`,
      intervals: [
        { name: "Warm-up", detail: `15 min easy on flat` },
        { name: "4-6 × 3-5 min climbs", detail: `Seated, 60-70 RPM, hard effort. Recover on descent.` },
        { name: "Cool-down", detail: `15 min easy spin` },
      ],
      totalDuration: "~60-75 min",
    };
  }

  return null;
}
