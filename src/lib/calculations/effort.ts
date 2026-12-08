import {
  calculatePaceSecondsPerKm,
  formatDistanceKm,
  formatPace,
  isValidRunForRecords,
} from "@/lib/calculations/running";
import type { ActivityType, RunningActivity, UserProfile } from "@/types/domain";

export type EffortZoneKey = "recovery" | "easy" | "tempo" | "interval";

export interface EffortBaseline {
  referenceFiveKPaceSec: number;
  sourceLabel: string;
}

export interface EffortZoneGuide {
  key: EffortZoneKey;
  name: string;
  hrEquivalent: string;
  rpeRange: string;
  suggestedRpe: number;
  talkTest: string;
  breathingCue: string;
  fastPaceSec: number | null;
  slowPaceSec: number | null;
  paceRangeLabel: string;
}

export interface LivePaceEvaluation {
  status: "on_target" | "too_fast" | "relaxed";
  label: string;
  shortLabel: string;
}

interface EffortZoneDefinition {
  key: EffortZoneKey;
  name: string;
  hrEquivalent: string;
  rpeRange: string;
  suggestedRpe: number;
  talkTest: string;
  breathingCue: string;
  fastMultiplier: number;
  slowMultiplier: number;
}

const ZONE_DEFINITIONS: EffortZoneDefinition[] = [
  {
    key: "recovery",
    name: "Recovery",
    hrEquivalent: "Eq. Zone 1",
    rpeRange: "RPE 2 to 3",
    suggestedRpe: 3,
    talkTest: "Effortless full conversation",
    breathingCue: "Nose-friendly breathing; feels almost too slow.",
    fastMultiplier: 1.24,
    slowMultiplier: 1.35,
  },
  {
    key: "easy",
    name: "Easy / Aerobic",
    hrEquivalent: "Eq. Zone 2",
    rpeRange: "RPE 3 to 4",
    suggestedRpe: 4,
    talkTest: "Speak full sentences comfortably",
    breathingCue: "Steady rhythm without gasping; builds aerobic base safely.",
    fastMultiplier: 1.14,
    slowMultiplier: 1.25,
  },
  {
    key: "tempo",
    name: "Tempo / Threshold",
    hrEquivalent: "Eq. Zone 3 to 4",
    rpeRange: "RPE 6 to 7",
    suggestedRpe: 7,
    talkTest: "Short phrases only (3 to 5 words)",
    breathingCue: "Comfortably hard; sustainable for 20 to 40 minutes.",
    fastMultiplier: 1.04,
    slowMultiplier: 1.1,
  },
  {
    key: "interval",
    name: "Interval / Speed",
    hrEquivalent: "Eq. Zone 5",
    rpeRange: "RPE 8 to 9",
    suggestedRpe: 8,
    talkTest: "1 to 2 words max per breath",
    breathingCue: "Strong controlled surges paired with full walk/jog recovery.",
    fastMultiplier: 0.95,
    slowMultiplier: 1.01,
  },
];

/**
 * Estimates a runner's 5K-equivalent reference pace using Riegel's scaling exponent (1.06)
 * from valid recorded runs (>= 1 km), or falls back to onboarding profile pace.
 */
export function deriveEffortBaseline(
  activities: RunningActivity[],
  profile?: Pick<UserProfile, "current_pace_seconds_per_km"> | null
): EffortBaseline | null {
  const valid = activities.filter(
    (act) => isValidRunForRecords(act) && act.distance_meters >= 1000
  );

  let bestFiveKPace: number | null = null;
  let bestSource = "";

  for (const run of valid) {
    const pace =
      run.average_pace_seconds_per_km ??
      calculatePaceSecondsPerKm(run.duration_seconds, run.distance_meters);
    if (!pace) continue;

    const km = run.distance_meters / 1000;
    // Riegel normalization: T2 = T1 * (D2/D1)^1.06 => pace2 = pace1 * (5/km)^0.06
    const normalizedFiveK = Math.round(pace * Math.pow(5 / km, 0.06));
    if (normalizedFiveK < 150 || normalizedFiveK > 900) continue;

    if (bestFiveKPace === null || normalizedFiveK < bestFiveKPace) {
      bestFiveKPace = normalizedFiveK;
      bestSource =
        km >= 4.8 && km <= 5.5
          ? `Based on your best ${formatDistanceKm(run.distance_meters)} km run (${formatPace(pace)} /km)`
          : `Estimated from your best ${formatDistanceKm(run.distance_meters)} km run (${formatPace(pace)} /km)`;
    }
  }

  if (bestFiveKPace !== null) {
    return {
      referenceFiveKPaceSec: bestFiveKPace,
      sourceLabel: bestSource,
    };
  }

  const profilePace = profile?.current_pace_seconds_per_km;
  if (profilePace && profilePace >= 180 && profilePace <= 900) {
    // Treat self-reported comfortable running pace as Easy (~1.18x 5K pace).
    return {
      referenceFiveKPaceSec: Math.round(profilePace / 1.18),
      sourceLabel: `Estimated from your profile pace (${formatPace(profilePace)} /km)`,
    };
  }

  return null;
}

export function buildEffortZones(baseline: EffortBaseline | null): EffortZoneGuide[] {
  return ZONE_DEFINITIONS.map((def) => {
    if (!baseline) {
      return {
        key: def.key,
        name: def.name,
        hrEquivalent: def.hrEquivalent,
        rpeRange: def.rpeRange,
        suggestedRpe: def.suggestedRpe,
        talkTest: def.talkTest,
        breathingCue: def.breathingCue,
        fastPaceSec: null,
        slowPaceSec: null,
        paceRangeLabel: "Use Talk Test",
      };
    }

    const fastPaceSec = Math.round(baseline.referenceFiveKPaceSec * def.fastMultiplier);
    const slowPaceSec = Math.round(baseline.referenceFiveKPaceSec * def.slowMultiplier);

    return {
      key: def.key,
      name: def.name,
      hrEquivalent: def.hrEquivalent,
      rpeRange: def.rpeRange,
      suggestedRpe: def.suggestedRpe,
      talkTest: def.talkTest,
      breathingCue: def.breathingCue,
      fastPaceSec,
      slowPaceSec,
      paceRangeLabel: `${formatPace(fastPaceSec)} to ${formatPace(slowPaceSec)} /km`,
    };
  });
}

export function mapActivityTypeToEffortZone(activityType: ActivityType): EffortZoneKey {
  switch (activityType) {
    case "recovery_run":
      return "recovery";
    case "tempo_run":
    case "race":
      return "tempo";
    case "interval":
      return "interval";
    case "easy_run":
    case "long_run":
    case "other":
    default:
      return "easy";
  }
}

export function getEffortGuideForActivity(
  activityType: ActivityType,
  baseline: EffortBaseline | null
): EffortZoneGuide {
  const targetKey = mapActivityTypeToEffortZone(activityType);
  const zones = buildEffortZones(baseline);
  return zones.find((z) => z.key === targetKey) ?? zones[1]!;
}

export function evaluateLivePaceStatus(
  currentPaceSec: number | null,
  activityType: ActivityType,
  baseline: EffortBaseline | null
): LivePaceEvaluation | null {
  if (!currentPaceSec || !baseline || currentPaceSec <= 0) return null;
  const zone = getEffortGuideForActivity(activityType, baseline);
  if (!zone.fastPaceSec || !zone.slowPaceSec) return null;

  if (currentPaceSec < zone.fastPaceSec - 5) {
    return {
      status: "too_fast",
      shortLabel: "Faster than target",
      label: `Faster than ${zone.name} target (${zone.paceRangeLabel}). Ease back so breathing stays controlled.`,
    };
  }
  if (currentPaceSec > zone.slowPaceSec + 10) {
    return {
      status: "relaxed",
      shortLabel: "Relaxed pace",
      label: `Slightly slower than ${zone.name} window (${zone.paceRangeLabel}). Totally fine if legs feel heavy.`,
    };
  }
  return {
    status: "on_target",
    shortLabel: "In target zone",
    label: `Right inside your ${zone.name} window (${zone.paceRangeLabel}).`,
  };
}
