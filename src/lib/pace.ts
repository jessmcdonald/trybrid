/**
 * Pace & duration utilities for triathlon training.
 */

/** Convert total minutes to hh:mm:ss string */
export function minutesToHms(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return "00:00:00";
  const h = Math.floor(totalMinutes / 60);
  const m = Math.floor(totalMinutes % 60);
  const s = Math.round((totalMinutes * 60) % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Parse hh:mm:ss (or mm:ss or just minutes) to total minutes */
export function hmsToMinutes(hms: string): number {
  if (!hms) return 0;
  const parts = hms.split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 60 + parts[1] + parts[2] / 60;
  if (parts.length === 2) return parts[0] + parts[1] / 60;
  return parts[0] || 0;
}

/** Calculate pace string based on discipline */
export function calcPace(discipline: string, distanceKm: number, durationMinutes: number): string {
  if (!distanceKm || distanceKm <= 0 || !durationMinutes || durationMinutes <= 0) return "—";

  if (discipline === "swim") {
    // time per 100m
    const totalSeconds = durationMinutes * 60;
    const distanceM = distanceKm * 1000;
    const secPer100 = totalSeconds / (distanceM / 100);
    const m = Math.floor(secPer100 / 60);
    const s = Math.round(secPer100 % 60);
    return `${m}:${String(s).padStart(2, "0")}/100m`;
  }

  if (discipline === "bike") {
    // km/h
    const hours = durationMinutes / 60;
    const kmh = distanceKm / hours;
    return `${kmh.toFixed(1)} km/h`;
  }

  // run: mm:ss/km
  const totalSeconds = durationMinutes * 60;
  const secPerKm = totalSeconds / distanceKm;
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s).padStart(2, "0")}/km`;
}

/** Format duration minutes for display as h:mm or m min */
export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return "0 min";
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return m > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  }
  return `${Math.round(minutes)} min`;
}
