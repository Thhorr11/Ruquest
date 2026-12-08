import { describe, expect, it } from "vitest";
import {
  buildGpsPointsFromStreams,
  hasActivityReadScope,
  isStravaRun,
  mapStravaActivityToRun,
  mapStravaActivityType,
  stravaActivityUuid,
  type StravaSummaryActivity,
} from "@/lib/integrations/strava";

const sampleStravaRun: StravaSummaryActivity = {
  id: 123456789,
  name: "Morning Easy Loop",
  sport_type: "Run",
  start_date: "2026-12-08T06:00:00Z",
  elapsed_time: 1850,
  moving_time: 1800,
  distance: 5000,
  total_elevation_gain: 42,
  has_heartrate: false,
  workout_type: 0,
};

describe("Strava integration helpers", () => {
  it("generates deterministic UUIDs per user and Strava activity", () => {
    const a = stravaActivityUuid("user-1", 123456789);
    const b = stravaActivityUuid("user-1", "123456789");
    const otherUser = stravaActivityUuid("user-2", 123456789);

    expect(a).toBe(b);
    expect(a).not.toBe(otherUser);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("filters only valid running sport types with positive distance and time", () => {
    expect(isStravaRun(sampleStravaRun)).toBe(true);
    expect(isStravaRun({ ...sampleStravaRun, sport_type: "TrailRun" })).toBe(true);
    expect(isStravaRun({ ...sampleStravaRun, sport_type: "Ride" })).toBe(false);
    expect(isStravaRun({ ...sampleStravaRun, distance: 0 })).toBe(false);
  });

  it("maps Strava workout_type values to RUNQUEST activity types", () => {
    expect(mapStravaActivityType({ ...sampleStravaRun, workout_type: 1 })).toBe("race");
    expect(mapStravaActivityType({ ...sampleStravaRun, workout_type: 2 })).toBe("long_run");
    expect(mapStravaActivityType({ ...sampleStravaRun, workout_type: 3 })).toBe("tempo_run");
    expect(mapStravaActivityType({ ...sampleStravaRun, workout_type: 0 })).toBe("easy_run");
  });

  it("maps Strava activity and GPS streams cleanly into a RUNQUEST run payload", () => {
    const id = stravaActivityUuid("user-1", sampleStravaRun.id);
    const points = buildGpsPointsFromStreams(
      id,
      sampleStravaRun.start_date,
      {
        latlng: [
          [-6.2, 106.8],
          [-6.201, 106.801],
          [-6.202, 106.802],
        ],
        time: [0, 60, 120],
        altitude: [15, 16, 17],
      },
      10
    );

    const mapped = mapStravaActivityToRun("user-1", sampleStravaRun, points);
    expect(mapped.recording_method).toBe("strava");
    expect(mapped.external_id).toBe("123456789");
    expect(mapped.average_pace_seconds_per_km).toBe(360);
    expect(mapped.notes).toBe("Strava: Morning Easy Loop");
    expect(mapped.gps_points).toHaveLength(3);
  });

  it("validates required Strava activity read scopes", () => {
    expect(hasActivityReadScope("read,activity:read_all")).toBe(true);
    expect(hasActivityReadScope("read,activity:read")).toBe(true);
    expect(hasActivityReadScope("read")).toBe(false);
    expect(hasActivityReadScope(null)).toBe(false);
  });
});
