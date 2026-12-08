import { describe, expect, it } from "vitest";
import {
  calculateLevelProgress,
  cumulativeXpForLevel,
  evaluateXpTransactionEligibility,
  getRankForLevel,
} from "@/lib/calculations/gamification";
import type { XpTransaction } from "@/types/domain";

describe("RPG Gamification Engine Rules", () => {
  it("matches exact PRD level XP thresholds", () => {
    expect(cumulativeXpForLevel(1)).toBe(0);
    expect(cumulativeXpForLevel(2)).toBe(100);
    expect(cumulativeXpForLevel(3)).toBe(250);
    expect(cumulativeXpForLevel(4)).toBe(450);
    expect(cumulativeXpForLevel(5)).toBe(700);
    expect(cumulativeXpForLevel(6)).toBe(1000);
    // Level 6 -> 7 requires 100 + (6 * 100) = 700 more XP => 1700 total
    expect(cumulativeXpForLevel(7)).toBe(1700);

    expect(calculateLevelProgress(0).current_level).toBe(1);
    expect(calculateLevelProgress(100).current_level).toBe(2);
    expect(calculateLevelProgress(999).current_level).toBe(5);
    expect(calculateLevelProgress(1000).current_level).toBe(6);
    expect(calculateLevelProgress(1700).current_level).toBe(7);
  });

  it("maps runner levels to exact PRD ranks", () => {
    expect(getRankForLevel(1)).toBe("Beginner Runner");
    expect(getRankForLevel(5)).toBe("Beginner Runner");
    expect(getRankForLevel(6)).toBe("Endurance Explorer");
    expect(getRankForLevel(15)).toBe("Pace Challenger");
    expect(getRankForLevel(25)).toBe("Distance Warrior");
    expect(getRankForLevel(35)).toBe("Endurance Master");
    expect(getRankForLevel(41)).toBe("Legendary Runner");
  });

  it("prevents duplicate XP transactions for the same activity", () => {
    const existing: XpTransaction[] = [
      {
        id: "tx-1",
        user_id: "u1",
        source_type: "activity",
        source_id: "act-123",
        xp_amount: 50,
        created_at: "2026-12-08T06:00:00Z",
      },
    ];

    const dup = evaluateXpTransactionEligibility(
      existing,
      "u1",
      "activity",
      "act-123",
      50,
      new Date("2026-12-08T07:00:00Z")
    );
    expect(dup.allowed).toBe(false);
    expect(dup.reason).toBe("duplicate_transaction");
  });

  it("enforces daily activity XP cap so excessive volume is not rewarded", () => {
    const now = new Date("2026-12-08T10:00:00");
    const existing: XpTransaction[] = [
      {
        id: "t1",
        user_id: "u1",
        source_type: "activity",
        source_id: "a1",
        xp_amount: 100,
        created_at: now.toISOString(),
      },
      {
        id: "t2",
        user_id: "u1",
        source_type: "activity",
        source_id: "a2",
        xp_amount: 100,
        created_at: now.toISOString(),
      },
      {
        id: "t3",
        user_id: "u1",
        source_type: "workout",
        source_id: "w1",
        xp_amount: 60,
        created_at: now.toISOString(),
      },
    ];

    const blocked = evaluateXpTransactionEligibility(
      existing,
      "u1",
      "activity",
      "a3",
      100,
      now
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("daily_xp_cap_reached");
  });
});
