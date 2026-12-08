import type { GpsConfig, GpsPoint } from "@/types/domain";

const EARTH_RADIUS_METERS = 6_371_000;

export const DEFAULT_GPS_CONFIG: GpsConfig = {
  enableHighAccuracy: true,
  maxAccuracyMeters: 35,
  positionTimeoutMs: 15_000,
  minMovementMeters: 3,
  distanceSmoothingThresholdMeters: 4,
  maxSpeedMps: 11.5,
};

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export interface RawGpsSample {
  id?: string;
  latitude: number;
  longitude: number;
  altitude?: number | null;
  accuracy_meters: number;
  recorded_at: string;
}

export interface ProcessedGpsResult {
  points: GpsPoint[];
  validPoints: GpsPoint[];
  totalDistanceMeters: number;
  rejectedCount: number;
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Validates consecutive GPS samples while retaining raw points for auditability.
 * Only validated points contribute to cumulative running distance.
 */
export function processGpsTrack(
  activityId: string,
  samples: RawGpsSample[],
  config: GpsConfig = DEFAULT_GPS_CONFIG
): ProcessedGpsResult {
  const processed: GpsPoint[] = [];
  const validPoints: GpsPoint[] = [];
  let totalDistanceMeters = 0;
  let rejectedCount = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (!sample) continue;

    const id = sample.id ?? `pt-${i}-${Date.parse(sample.recorded_at) || i}`;
    const timestampMs = Date.parse(sample.recorded_at);
    let isValid = true;
    let rejectionReason: string | null = null;

    if (!isValidCoordinate(sample.latitude, sample.longitude)) {
      isValid = false;
      rejectionReason = "invalid_coordinates";
    } else if (!Number.isFinite(timestampMs)) {
      isValid = false;
      rejectionReason = "invalid_timestamp";
    } else if (
      !Number.isFinite(sample.accuracy_meters) ||
      sample.accuracy_meters < 0 ||
      sample.accuracy_meters > config.maxAccuracyMeters
    ) {
      isValid = false;
      rejectionReason = "poor_accuracy";
    } else if (validPoints.length > 0) {
      const prev = validPoints[validPoints.length - 1]!;
      const prevMs = Date.parse(prev.recorded_at);
      const deltaSec = (timestampMs - prevMs) / 1000;

      if (deltaSec <= 0) {
        isValid = false;
        rejectionReason = deltaSec === 0 ? "duplicate_timestamp" : "out_of_order_timestamp";
      } else {
        const stepMeters = haversineDistanceMeters(
          prev.latitude,
          prev.longitude,
          sample.latitude,
          sample.longitude
        );

        if (
          sample.latitude === prev.latitude &&
          sample.longitude === prev.longitude
        ) {
          isValid = false;
          rejectionReason = "duplicate_point";
        } else if (
          stepMeters < Math.max(config.minMovementMeters, config.distanceSmoothingThresholdMeters)
        ) {
          isValid = false;
          rejectionReason = "below_movement_threshold";
        } else {
          const speedMps = stepMeters / deltaSec;
          if (speedMps > config.maxSpeedMps) {
            isValid = false;
            rejectionReason = "implausible_jump";
          } else {
            totalDistanceMeters += stepMeters;
          }
        }
      }
    }

    const point: GpsPoint = {
      id,
      activity_id: activityId,
      latitude: sample.latitude,
      longitude: sample.longitude,
      altitude: sample.altitude ?? null,
      accuracy_meters: sample.accuracy_meters,
      recorded_at: sample.recorded_at,
      is_valid: isValid,
      rejection_reason: rejectionReason,
    };

    processed.push(point);
    if (isValid) {
      validPoints.push(point);
    } else {
      rejectedCount += 1;
    }
  }

  return {
    points: processed,
    validPoints,
    totalDistanceMeters: Math.round(totalDistanceMeters * 100) / 100,
    rejectedCount,
  };
}
