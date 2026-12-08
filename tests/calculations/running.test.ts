import { describe, expect, it } from "vitest";
import {
  calculateAverageSpeedKmh,
  calculatePaceSecondsPerKm,
  calculatePersonalRecords,
  calculateSessionLoad,
  calculateSplitsFromGps,
  formatPace,
} from "@/lib/calculations/running";
import {
  haversineDistanceMeters,
  processGpsTrack,
} from "@/lib/gps/haversine";
import type { RunningActivity } from "@/types/domain";

describe("Running calculations & GPS validation", () => {
  it("computes pace and speed accurately for a 30-minute 5K", () => {
    const pace = calculatePaceSecondsPerKm(1800, 5000);
    expect(pace).toBe(360);
    expect(formatPace(pace)).toBe("6:00");
    expect(calculateAverageSpeedKmh(1800, 5000)).toBe(10);
  });

  it("computes session training load as duration * RPE", () => {
    expect(calculateSessionLoad(30, 6)).toBe(180);
    expect(calculateSessionLoad(45, null)).toBe(0);
  });

  it("filters out inaccurate, duplicate, out-of-order, and implausible GPS points while keeping raw records", () => {
    const t0 = Date.parse("2026-12-08T06:00:00Z");
    const samples = [
      { latitude: -6.2, longitude: 106.8, accuracy_meters: 10, recorded_at: new Date(t0).toISOString() },
      // Poor accuracy (> 35m)
      { latitude: -6.2005, longitude: 106.8, accuracy_meters: 60, recorded_at: new Date(t0 + 10000).toISOString() },
      // Valid ~111m north in 30s (~3.7 m/s)
      { latitude: -6.199, longitude: 106.8, accuracy_meters: 8, recorded_at: new Date(t0 + 30000).toISOString() },
      // Duplicate coordinates
      { latitude: -6.199, longitude: 106.8, accuracy_meters: 8, recorded_at: new Date(t0 + 35000).toISOString() },
      // Out of order timestamp
      { latitude: -6.198, longitude: 106.8, accuracy_meters: 8, recorded_at: new Date(t0 + 20000).toISOString() },
      // Implausible jump (~11 km in 5s)
      { latitude: -6.1, longitude: 106.8, accuracy_meters: 8, recorded_at: new Date(t0 + 35000).toISOString() },
    ];

    const result = processGpsTrack("act-1", samples);
    expect(result.points).toHaveLength(6);
    expect(result.validPoints).toHaveLength(2);
    expect(result.rejectedCount).toBe(4);
    expect(result.totalDistanceMeters).toBeGreaterThan(100);
    expect(result.totalDistanceMeters).toBeLessThan(120);
  });

  it("interpolates kilometer splits from cumulative distance", () => {
    // 0.009 degrees latitude is ~1000.75 meters. Create 22 steps of 0.001 deg (~111m each = ~2.44 km total) at 40s per step.
    const t0 = Date.parse("2026-12-08T06:00:00Z");
    const samples = Array.from({ length: 23 }, (_, i) => ({
      latitude: -6.2 + i * 0.001,
      longitude: 106.8,
      accuracy_meters: 6,
      recorded_at: new Date(t0 + i * 40_000).toISOString(),
    }));
    const processed = processGpsTrack("act-splits", samples);
    const splits = calculateSplitsFromGps("act-splits", processed.points);

    expect(splits.length).toBeGreaterThanOrEqual(2);
    expect(splits[0]?.distance_meters).toBe(1000);
    expect(splits[1]?.distance_meters).toBe(1000);
    expect(haversineDistanceMeters(-6.2, 106.8, -6.191, 106.8)).toBeGreaterThan(990);
  });

  it("qualifies only valid completed runs for personal records", () => {
    const runs: RunningActivity[] = [
      {
        id: "r1",
        user_id: "u1",
        activity_type: "easy_run",
        recording_method: "manual",
        started_at: "2026-12-01T06:00:00Z",
        ended_at: "2026-12-01T06:30:00Z",
        duration_seconds: 1800,
        distance_meters: 5000,
        average_pace_seconds_per_km: 360,
        elevation_gain_meters: null,
        average_heart_rate: null,
        session_rpe: 5,
        notes: null,
        status: "completed",
        gps_interrupted: false,
        created_at: "2026-12-01T06:30:00Z",
      },
      // Invalid implausible pace (10s/km) must be excluded from PRs
      {
        id: "r2",
        user_id: "u1",
        activity_type: "race",
        recording_method: "manual",
        started_at: "2026-12-02T06:00:00Z",
        ended_at: "2026-12-02T06:01:00Z",
        duration_seconds: 50,
        distance_meters: 5000,
        average_pace_seconds_per_km: 10,
        elevation_gain_meters: null,
        average_heart_rate: null,
        session_rpe: 10,
        notes: null,
        status: "completed",
        gps_interrupted: false,
        created_at: "2026-12-02T06:01:00Z",
      },
    ];

    const prs = calculatePersonalRecords(runs);
    const pr5k = prs.find((p) => p.label === "5K");
    const pr10k = prs.find((p) => p.label === "10K");
    expect(pr5k?.bestPaceSecondsPerKm).toBe(360);
    expect(pr5k?.activityId).toBe("r1");
    expect(pr10k?.bestPaceSecondsPerKm).toBeNull();
  });
});
