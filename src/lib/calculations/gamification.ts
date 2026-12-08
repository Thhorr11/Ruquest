import type {
  ActivityType,
  XpSourceType,
  XpTransaction,
} from "@/types/domain";

export const ACTIVITY_XP_TABLE: Record<ActivityType, number> = {
  easy_run: 50,
  tempo_run: 70,
  interval: 80,
  long_run: 100,
  recovery_run: 50,
  race: 100,
  other: 50,
};

export const WORKOUT_XP = 60;
export const RECOVERY_XP = 20;
export const DAILY_QUEST_XP = 40;
export const WEEKLY_QUEST_XP = 150;
export const MONTHLY_CHALLENGE_XP = 500;

export const DAILY_ACTIVITY_XP_CAP = 300;
export const WEEKLY_ACTIVITY_XP_CAP = 1500;

export function xpRequiredForNextLevel(currentLevel: number): number {
  const level = Math.max(1, Math.floor(currentLevel));
  if (level === 1) return 100;
  if (level === 2) return 150;
  if (level === 3) return 200;
  if (level === 4) return 250;
  if (level === 5) return 300;
  return 100 + level * 100;
}

export function cumulativeXpForLevel(targetLevel: number): number {
  let total = 0;
  for (let lvl = 1; lvl < Math.max(1, targetLevel); lvl += 1) {
    total += xpRequiredForNextLevel(lvl);
  }
  return total;
}

export function calculateLevelProgress(totalXp: number) {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let threshold = 0;

  while (true) {
    const step = xpRequiredForNextLevel(level);
    if (safeXp >= threshold + step) {
      threshold += step;
      level += 1;
    } else {
      const xpIntoLevel = safeXp - threshold;
      const pct = Math.min(100, Math.round((xpIntoLevel / step) * 100));
      return {
        current_level: level,
        rank: getRankForLevel(level),
        level_floor_xp: threshold,
        next_level_xp: threshold + step,
        xp_into_level: xpIntoLevel,
        xp_needed_for_level: step,
        level_progress_pct: pct,
      };
    }
  }
}

export function getRankForLevel(level: number): string {
  if (level <= 5) return "Beginner Runner";
  if (level <= 10) return "Endurance Explorer";
  if (level <= 20) return "Pace Challenger";
  if (level <= 30) return "Distance Warrior";
  if (level <= 40) return "Endurance Master";
  return "Legendary Runner";
}

export interface XpAwardDecision {
  allowed: boolean;
  reason: "awarded" | "duplicate_transaction" | "daily_xp_cap_reached" | "weekly_xp_cap_reached" | "invalid_xp_amount";
}

export function evaluateXpTransactionEligibility(
  existingTransactions: XpTransaction[],
  userId: string,
  sourceType: XpSourceType,
  sourceId: string,
  xpAmount: number,
  now: Date = new Date()
): XpAwardDecision {
  if (xpAmount <= 0) {
    return { allowed: false, reason: "invalid_xp_amount" };
  }

  const duplicate = existingTransactions.some(
    (tx) =>
      tx.user_id === userId &&
      tx.source_type === sourceType &&
      tx.source_id === sourceId
  );
  if (duplicate) {
    return { allowed: false, reason: "duplicate_transaction" };
  }

  if (sourceType === "activity" || sourceType === "workout" || sourceType === "recovery") {
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);

    const weekStart = new Date(dayStart);
    const dayOfWeek = weekStart.getDay();
    const diffToMonday = (dayOfWeek + 6) % 7;
    weekStart.setDate(weekStart.getDate() - diffToMonday);

    let dailyTotal = 0;
    let weeklyTotal = 0;

    for (const tx of existingTransactions) {
      if (tx.user_id !== userId) continue;
      if (
        tx.source_type !== "activity" &&
        tx.source_type !== "workout" &&
        tx.source_type !== "recovery"
      ) {
        continue;
      }
      const created = new Date(tx.created_at);
      if (created >= dayStart) {
        dailyTotal += tx.xp_amount;
      }
      if (created >= weekStart) {
        weeklyTotal += tx.xp_amount;
      }
    }

    if (dailyTotal + xpAmount > DAILY_ACTIVITY_XP_CAP) {
      return { allowed: false, reason: "daily_xp_cap_reached" };
    }
    if (weeklyTotal + xpAmount > WEEKLY_ACTIVITY_XP_CAP) {
      return { allowed: false, reason: "weekly_xp_cap_reached" };
    }
  }

  return { allowed: true, reason: "awarded" };
}
