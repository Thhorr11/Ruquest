import { haversineDistanceMeters } from "@/lib/gps/haversine";
import type { GpsPoint, RunningActivity, RunningSplit } from "@/types/domain";

export function calculatePaceSecondsPerKm(
  durationSeconds: number,
  distanceMeters: number
): number | null {
  if (durationSeconds <= 0 || distanceMeters <= 0) return null;
  const km = distanceMeters / 1000;
  return Math.round((durationSeconds / km) * 100) / 100;
}

export function calculateAverageSpeedKmh(
  durationSeconds: number,
  distanceMeters: number
): number {
  if (durationSeconds <= 0 || distanceMeters <= 0) return 0;
  const km = distanceMeters / 1000;
  const hours = durationSeconds / 3600;
  return Math.round((km / hours) * 100) / 100;
}

export function formatPace(paceSecondsPerKm: number | null | undefined): string {
  if (!paceSecondsPerKm || !Number.isFinite(paceSecondsPerKm) || paceSecondsPerKm <= 0) {
    return "--:--";
  }
  const rounded = Math.round(paceSecondsPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }
  return `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}`;
}

export function formatDistanceKm(meters: number): string {
  return (Math.max(0, meters) / 1000).toFixed(2);
}

/**
 * Calculates per-kilometer splits using cumulative distance interpolation across
 * validated GPS segments, avoiding inaccurate fixed coordinate-index slicing.
 */
export function calculateSplitsFromGps(
  activityId: string,
  points: GpsPoint[],
  splitDistanceMeters = 1000
): RunningSplit[] {
  const valid = points.filter((p) => p.is_valid);
  if (valid.length < 2) return [];

  const splits: RunningSplit[] = [];
  let splitNumber = 1;
  let splitAccumDistance = 0;
  let splitAccumDuration = 0;

  for (let i = 1; i < valid.length; i += 1) {
    const prev = valid[i - 1]!;
    const curr = valid[i]!;
    let segDistance = haversineDistanceMeters(
      prev.latitude,
      prev.longitude,
      curr.latitude,
      curr.longitude
    );
    let segDuration = (Date.parse(curr.recorded_at) - Date.parse(prev.recorded_at)) / 1000;

    if (segDistance <= 0 || segDuration <= 0) continue;

    while (splitAccumDistance + segDistance >= splitDistanceMeters) {
      const neededDistance = splitDistanceMeters - splitAccumDistance;
      const ratio = neededDistance / segDistance;
      const neededDuration = segDuration * ratio;

      const totalSplitDuration = splitAccumDuration + neededDuration;
      const pace = calculatePaceSecondsPerKm(totalSplitDuration, splitDistanceMeters) ?? 0;

      splits.push({
        id: `${activityId}-split-${splitNumber}`,
        activity_id: activityId,
        split_number: splitNumber,
        distance_meters: splitDistanceMeters,
        duration_seconds: Math.round(totalSplitDuration * 100) / 100,
        pace_seconds_per_km: pace,
      });

      splitNumber += 1;
      segDistance -= neededDistance;
      segDuration -= neededDuration;
      splitAccumDistance = 0;
      splitAccumDuration = 0;
    }

    splitAccumDistance += segDistance;
    splitAccumDuration += segDuration;
  }

  // Keep a final partial split only when the runner covered at least 100m beyond the last full km.
  if (splitAccumDistance >= 100 && splitAccumDuration > 0) {
    const pace = calculatePaceSecondsPerKm(splitAccumDuration, splitAccumDistance) ?? 0;
    splits.push({
      id: `${activityId}-split-${splitNumber}`,
      activity_id: activityId,
      split_number: splitNumber,
      distance_meters: Math.round(splitAccumDistance * 100) / 100,
      duration_seconds: Math.round(splitAccumDuration * 100) / 100,
      pace_seconds_per_km: pace,
    });
  }

  return splits;
}

export interface PersonalRecordEntry {
  label: "1K" | "3K" | "5K" | "10K";
  targetMeters: number;
  bestPaceSecondsPerKm: number | null;
  estimatedTimeSeconds: number | null;
  activityId: string | null;
  recordedAt: string | null;
}

const PR_DISTANCES: Array<{ label: "1K" | "3K" | "5K" | "10K"; meters: number }> = [
  { label: "1K", meters: 1000 },
  { label: "3K", meters: 3000 },
  { label: "5K", meters: 5000 },
  { label: "10K", meters: 10000 },
];

export function isValidRunForRecords(activity: RunningActivity): boolean {
  if (activity.status !== "completed") return false;
  if (activity.distance_meters <= 0 || activity.duration_seconds <= 0) return false;
  const pace =
    activity.average_pace_seconds_per_km ??
    calculatePaceSecondsPerKm(activity.duration_seconds, activity.distance_meters);
  if (!pace) return false;
  // Reject physiologically impossible entries (< 2:20/km or > 25:00/km).
  return pace >= 140 && pace <= 1500;
}

export function calculatePersonalRecords(
  activities: RunningActivity[]
): PersonalRecordEntry[] {
  const validRuns = activities.filter(isValidRunForRecords);

  return PR_DISTANCES.map(({ label, meters }) => {
    let bestPace: number | null = null;
    let bestActivity: RunningActivity | null = null;

    for (const run of validRuns) {
      if (run.distance_meters < meters) continue;
      const pace =
        run.average_pace_seconds_per_km ??
        calculatePaceSecondsPerKm(run.duration_seconds, run.distance_meters);
      if (!pace) continue;
      if (bestPace === null || pace < bestPace) {
        bestPace = pace;
        bestActivity = run;
      }
    }

    return {
      label,
      targetMeters: meters,
      bestPaceSecondsPerKm: bestPace,
      estimatedTimeSeconds:
        bestPace !== null ? Math.round(bestPace * (meters / 1000)) : null,
      activityId: bestActivity?.id ?? null,
      recordedAt: bestActivity?.started_at ?? null,
    };
  });
}

export function calculateSessionLoad(
  durationMinutes: number,
  sessionRpe: number | null | undefined
): number {
  if (!sessionRpe || durationMinutes <= 0) return 0;
  return Math.round(durationMinutes * sessionRpe);
}
