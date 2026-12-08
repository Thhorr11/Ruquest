import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  EarnedAchievement,
  PlannedWorkout,
  RecoveryLog,
  RunningActivity,
  StravaConnectionRecord,
  StrengthWorkout,
  UserGoal,
  UserProfile,
  XpTransaction,
} from "@/types/domain";

export interface LocalAccountRecord {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface LocalDatabaseFile {
  accounts: LocalAccountRecord[];
  sessions: Record<string, { user_id: string; created_at: string }>;
  profiles: Record<string, UserProfile>;
  goals: UserGoal[];
  activities: RunningActivity[];
  workouts: StrengthWorkout[];
  planned_workouts: PlannedWorkout[];
  recovery_logs: RecoveryLog[];
  xp_transactions: XpTransaction[];
  earned_achievements: Array<{ user_id: string } & EarnedAchievement>;
  strava_connections: Record<string, StravaConnectionRecord>;
}

const DATA_FILE_PATH = path.join(process.cwd(), ".runquest-local-data.json");

function emptyDb(): LocalDatabaseFile {
  return {
    accounts: [],
    sessions: {},
    profiles: {},
    goals: [],
    activities: [],
    workouts: [],
    planned_workouts: [],
    recovery_logs: [],
    xp_transactions: [],
    earned_achievements: [],
    strava_connections: {},
  };
}

export function readLocalDb(): LocalDatabaseFile {
  try {
    if (!fs.existsSync(DATA_FILE_PATH)) {
      return emptyDb();
    }
    const raw = fs.readFileSync(DATA_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseFile>;
    return {
      ...emptyDb(),
      ...parsed,
    };
  } catch {
    return emptyDb();
  }
}

export function writeLocalDb(db: LocalDatabaseFile): void {
  fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(db, null, 2), "utf-8");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
