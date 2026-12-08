import { describe, expect, it } from "vitest";
import {
  buildEffortZones,
  deriveEffortBaseline,
  evaluateLivePaceStatus,
  getEffortGuideForActivity,
} from "@/lib/calculations/effort";
import {
  formatSplitAnnouncement,
  formatSpokenPace,
} from "@/lib/running/audio-coach";
import type { RunningActivity } from "@/types/domain";

function makeRun(overrides: Partial<RunningActivity> = {}): RunningActivity {
  return {
    id: "run-1",
    user_id: "user-1",
    activity_type: "easy_run",
    recording_method: "manual",
    started_at: "2026-12-08T06:00:00.000Z",
    ended_at: "2026-12-08T06:30:00.000Z",
    duration_seconds: 1800,
    distance_meters: 5000,
    average_pace_seconds_per_km: 360,
    elevation_gain_meters: null,
    average_heart_rate: null,
    session_rpe: 5,
    notes: null,
    status: "completed",
    gps_interrupted: false,
    created_at: "2026-12-08T06:30:00.000Z",
    ...overrides,
  };
}

describe("No-watch Effort Guide & Audio Coach", () => {
  it("derives personalized 5K pace baseline from recorded runs", () => {
    const baseline = deriveEffortBaseline([makeRun()]);
    expect(baseline).not.toBeNull();
    expect(baseline?.referenceFiveKPaceSec).toBe(360);
    expect(baseline?.sourceLabel).toContain("5.00 km");
  });

  it("falls back to honest Talk Test mode when no runs or profile pace exist", () => {
    const baseline = deriveEffortBaseline([], null);
    expect(baseline).toBeNull();
    const zones = buildEffortZones(baseline);
    expect(zones).toHaveLength(4);
    expect(zones[1]?.paceRangeLabel).toBe("Use Talk Test");
    expect(zones[1]?.talkTest).toContain("full sentences");
  });

  it("evaluates live pace against Easy Run zone accurately", () => {
    const baseline = deriveEffortBaseline([makeRun()]);
    const easyGuide = getEffortGuideForActivity("easy_run", baseline);
    // 360s * 1.14 = 410s (6:50/km) to 360s * 1.25 = 450s (7:30/km)
    expect(easyGuide.fastPaceSec).toBe(410);
    expect(easyGuide.slowPaceSec).toBe(450);

    expect(evaluateLivePaceStatus(430, "easy_run", baseline)?.status).toBe("on_target");
    expect(evaluateLivePaceStatus(375, "easy_run", baseline)?.status).toBe("too_fast");
    expect(evaluateLivePaceStatus(490, "easy_run", baseline)?.status).toBe("relaxed");
  });

  it("formats spoken split announcements in Bahasa Indonesia and English", () => {
    expect(formatSpokenPace(375, "id")).toBe("6 menit 15 detik per kilometer");
    expect(formatSpokenPace(360, "en")).toBe("6 minutes per kilometer");

    const idCue = formatSplitAnnouncement({
      distanceMeters: 2000,
      elapsedSeconds: 750,
      paceSecondsPerKm: 375,
      language: "id",
      zoneStatus: "on_target",
    });
    expect(idCue).toContain("Jarak 2 kilometer selesai.");
    expect(idCue).toContain("6 menit 15 detik per kilometer");
    expect(idCue).toContain("Zona usaha pas");

    const enCue = formatSplitAnnouncement({
      distanceMeters: 1000,
      elapsedSeconds: 340,
      paceSecondsPerKm: 340,
      language: "en",
      zoneStatus: "too_fast",
    });
    expect(enCue).toContain("1 kilometers complete.");
    expect(enCue).toContain("ease back");
  });
});
