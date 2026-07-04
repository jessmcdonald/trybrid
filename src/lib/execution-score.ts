import { parseISO, isWithinInterval, differenceInDays } from "date-fns";

export interface PlannedWorkout {
  day: number;
  discipline: string;
  workoutType: string;
  distanceKm: number;
  durationMin: number;
  isOptional?: boolean;
}

export interface LoggedSession {
  id?: string;
  date: string;
  discipline: string;
  workout_type: string | null;
  distance_km: number;
  duration_minutes: number;
}

export interface WorkoutScore {
  planned: PlannedWorkout;
  matched: LoggedSession | null;
  completionScore: number;
  distanceScore: number;
  durationScore: number;
  typeMatch: boolean;
  disciplineMatch: boolean;
  isSubstitute: boolean; // matched but wrong discipline
  overall: number;
}

export interface ExtraSession {
  session: LoggedSession;
  bonusPoints: number;
  dayIndex: number; // 0=Mon, 6=Sun
}

export interface WeekExecutionScore {
  total: number;
  workoutScores: WorkoutScore[];
  extraSessions: ExtraSession[];
  summary: string;
  improvements: string[];
}

function ratioScore(actual: number, planned: number): number {
  if (planned <= 0) return 100;
  if (actual <= 0) return 0;
  const ratio = actual / planned;
  if (ratio >= 0.95 && ratio <= 1.3) return 100;
  if (ratio > 1.3) return Math.max(70, 100 - (ratio - 1.3) * 50);
  return Math.round(Math.max(0, ratio / 0.95 * 100));
}

function calcWorkoutOverall(p: PlannedWorkout, s: LoggedSession, disciplineMatch: boolean): { distScore: number; durScore: number; typeMatch: boolean; overall: number } {
  const typeMatch = disciplineMatch && (s.workout_type || "").toLowerCase() === p.workoutType.toLowerCase();
  const distScore = p.distanceKm > 0 ? ratioScore(Number(s.distance_km), p.distanceKm) : 100;
  const durScore = p.durationMin > 0 ? ratioScore(Number(s.duration_minutes), p.durationMin) : 100;

  const isStrength = p.discipline === "strength";
  // Weights: completion 30%, discipline 10%, type 10%, distance/duration 50%
  // If wrong discipline, cap the discipline+type portion
  const completionPts = 30;
  const disciplinePts = disciplineMatch ? 10 : 0;
  const typePts = typeMatch ? 10 : 0;

  let metricPts: number;
  if (isStrength) {
    metricPts = durScore * 0.50;
  } else if (p.distanceKm > 0 && p.durationMin > 0) {
    metricPts = distScore * 0.25 + durScore * 0.25;
  } else if (p.distanceKm > 0) {
    metricPts = distScore * 0.50;
  } else {
    metricPts = durScore * 0.50;
  }

  // Cross-discipline substitutes get penalized further (cap at 60)
  let overall = completionPts + disciplinePts + typePts + metricPts;
  if (!disciplineMatch) {
    overall = Math.min(overall, 60);
  }

  return { distScore, durScore, typeMatch, overall: Math.round(overall) };
}

export function calculateWeekScore(
  planned: PlannedWorkout[],
  sessions: LoggedSession[],
  weekStart: Date,
  weekEnd: Date,
): WeekExecutionScore {
  if (planned.length === 0) {
    return { total: 100, workoutScores: [], extraSessions: [], summary: "No workouts planned.", improvements: [] };
  }

  const weekSessions = sessions.filter((s) => {
    const d = parseISO(s.date);
    return isWithinInterval(d, { start: weekStart, end: weekEnd });
  });

  const usedSessions = new Set<number>();
  const workoutScores: WorkoutScore[] = new Array(planned.length);
  const matched = new Array<boolean>(planned.length).fill(false);

  // Pass 1: match same-discipline sessions
  for (let pi = 0; pi < planned.length; pi++) {
    const p = planned[pi];
    let bestIdx = -1;
    let bestScore = -1;

    for (let si = 0; si < weekSessions.length; si++) {
      if (usedSessions.has(si)) continue;
      const s = weekSessions[si];
      if (s.discipline !== p.discipline) continue;

      const { overall } = calcWorkoutOverall(p, s, true);
      if (overall > bestScore) {
        bestScore = overall;
        bestIdx = si;
      }
    }

    if (bestIdx >= 0) {
      usedSessions.add(bestIdx);
      matched[pi] = true;
      const s = weekSessions[bestIdx];
      const { distScore, durScore, typeMatch, overall } = calcWorkoutOverall(p, s, true);
      workoutScores[pi] = {
        planned: p, matched: s, completionScore: 100,
        distanceScore: distScore, durationScore: durScore,
        typeMatch, disciplineMatch: true, isSubstitute: false, overall,
      };
    }
  }

  // Pass 2: for unmatched planned workouts, try cross-discipline substitutes
  for (let pi = 0; pi < planned.length; pi++) {
    if (matched[pi]) continue;
    const p = planned[pi];
    let bestIdx = -1;
    let bestScore = -1;

    for (let si = 0; si < weekSessions.length; si++) {
      if (usedSessions.has(si)) continue;
      const s = weekSessions[si];
      // Any discipline counts as a substitute
      const { overall } = calcWorkoutOverall(p, s, false);
      if (overall > bestScore) {
        bestScore = overall;
        bestIdx = si;
      }
    }

    if (bestIdx >= 0 && bestScore > 10) {
      usedSessions.add(bestIdx);
      matched[pi] = true;
      const s = weekSessions[bestIdx];
      const { distScore, durScore, typeMatch, overall } = calcWorkoutOverall(p, s, false);
      workoutScores[pi] = {
        planned: p, matched: s, completionScore: 100,
        distanceScore: distScore, durationScore: durScore,
        typeMatch, disciplineMatch: false, isSubstitute: true, overall,
      };
    } else {
      workoutScores[pi] = {
        planned: p, matched: null, completionScore: 0,
        distanceScore: 0, durationScore: 0,
        typeMatch: false, disciplineMatch: false, isSubstitute: false, overall: 0,
      };
    }
  }

  // Identify extra unmatched sessions (bonus credit, doesn't hurt score)
  const extraSessions: ExtraSession[] = [];
  for (let si = 0; si < weekSessions.length; si++) {
    if (usedSessions.has(si)) continue;
    const s = weekSessions[si];
    const dur = Number(s.duration_minutes);
    const bonus = Math.min(5, Math.max(2, Math.round(dur / 15)));
    const dayIndex = Math.max(0, Math.min(6, differenceInDays(parseISO(s.date), weekStart)));
    extraSessions.push({ session: s, bonusPoints: bonus, dayIndex });
  }

  // Filter out missed optional workouts from scoring
  const scoredWorkouts = workoutScores.filter(w => !(w.planned.isOptional && !w.matched));

  // Calculate total: average of scored workout scores + bonus from extras (capped)
  const baseTotal = scoredWorkouts.length > 0
    ? scoredWorkouts.reduce((s, w) => s + w.overall, 0) / scoredWorkouts.length
    : 100;
  const extraBonus = Math.min(10, extraSessions.reduce((s, e) => s + e.bonusPoints, 0));
  const total = Math.min(100, Math.round(baseTotal + extraBonus));

  // Generate improvements
  const improvements: string[] = [];
  const missed = workoutScores.filter((w) => !w.matched);
  if (missed.length > 0) {
    const types = missed.map((m) => `${m.planned.discipline} ${m.planned.workoutType}`);
    improvements.push(`Missed ${missed.length} workout${missed.length > 1 ? "s" : ""}: ${types.join(", ")}`);
  }

  const substitutes = workoutScores.filter((w) => w.isSubstitute);
  if (substitutes.length > 0) {
    improvements.push(`${substitutes.length} workout${substitutes.length > 1 ? "s were" : " was"} substituted with a different discipline`);
  }

  const wrongType = workoutScores.filter((w) => w.matched && w.disciplineMatch && !w.typeMatch);
  if (wrongType.length > 0) {
    improvements.push(`${wrongType.length} workout${wrongType.length > 1 ? "s" : ""} logged with different type than planned`);
  }

  const shortDistance = workoutScores.filter((w) => w.matched && w.planned.distanceKm > 0 && w.distanceScore < 80);
  if (shortDistance.length > 0) {
    improvements.push(`${shortDistance.length} workout${shortDistance.length > 1 ? "s" : ""} fell short on distance`);
  }

  const shortDuration = workoutScores.filter((w) => w.matched && w.planned.durationMin > 0 && w.durationScore < 80);
  if (shortDuration.length > 0) {
    improvements.push(`${shortDuration.length} workout${shortDuration.length > 1 ? "s" : ""} fell short on duration`);
  }

  if (extraSessions.length > 0) {
    improvements.push(`${extraSessions.length} extra session${extraSessions.length > 1 ? "s" : ""} logged outside the plan (+${extraBonus} bonus)`);
  }

  let summary: string;
  if (total >= 90) summary = "Excellent week! You nailed your training plan.";
  else if (total >= 75) summary = "Great effort — close to plan with minor gaps.";
  else if (total >= 50) summary = "Decent week, but some sessions were missed or cut short.";
  else if (total >= 25) summary = "Tough week — significant plan deviations.";
  else summary = "Most planned workouts were missed this week.";

  return { total, workoutScores, extraSessions, summary, improvements };
}
