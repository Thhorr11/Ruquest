import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  GpsPoint,
  PlannedWorkout,
  RecoveryLog,
  RunningActivity,
  StrengthWorkout,
  UserGoal,
  UserProfile,
  XpTransaction,
} from "@/types/domain";

export interface ActiveGpsSessionDraft {
  id: string;
  activity_type: RunningActivity["activity_type"];
  started_at: string;
  elapsed_seconds: number;
  paused: boolean;
  gps_interrupted: boolean;
  last_gps_at: string | null;
  points: GpsPoint[];
  updated_at: string;
}

export interface PendingSyncItem {
  id: string;
  endpoint: string;
  method: "POST" | "PATCH" | "DELETE";
  payload: unknown;
  created_at: string;
  retry_count: number;
  last_error: string | null;
}

export interface LocalWorkspaceState {
  profile: UserProfile | null;
  goals: UserGoal[];
  activities: RunningActivity[];
  workouts: StrengthWorkout[];
  planned_workouts: PlannedWorkout[];
  recovery_logs: RecoveryLog[];
  xp_transactions: XpTransaction[];
  earned_achievements: Array<{ achievement_id: string; earned_at: string }>;
}

interface RunquestDbSchema extends DBSchema {
  gps_drafts: {
    key: string;
    value: ActiveGpsSessionDraft;
  };
  sync_queue: {
    key: string;
    value: PendingSyncItem;
  };
  workspace_cache: {
    key: string;
    value: {
      key: string;
      data: LocalWorkspaceState;
      updated_at: string;
    };
  };
}

const DB_NAME = "runquest-local-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<RunquestDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<RunquestDbSchema>> | null {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<RunquestDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("gps_drafts")) {
          db.createObjectStore("gps_drafts", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("sync_queue")) {
          db.createObjectStore("sync_queue", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("workspace_cache")) {
          db.createObjectStore("workspace_cache", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveActiveGpsDraft(draft: ActiveGpsSessionDraft): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put("gps_drafts", draft);
}

export async function getActiveGpsDraft(): Promise<ActiveGpsSessionDraft | null> {
  const db = await getDb();
  if (!db) return null;
  const all = await db.getAll("gps_drafts");
  if (all.length === 0) return null;
  return all.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0] ?? null;
}

export async function clearActiveGpsDraft(id?: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  if (id) {
    await db.delete("gps_drafts", id);
  } else {
    await db.clear("gps_drafts");
  }
}

export async function enqueueSyncItem(item: PendingSyncItem): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put("sync_queue", item);
}

export async function listSyncQueue(): Promise<PendingSyncItem[]> {
  const db = await getDb();
  if (!db) return [];
  const all = await db.getAll("sync_queue");
  return all.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

export async function removeSyncItem(id: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete("sync_queue", id);
}

export async function saveWorkspaceCache(
  userId: string,
  data: LocalWorkspaceState
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put("workspace_cache", {
    key: `workspace:${userId}`,
    data,
    updated_at: new Date().toISOString(),
  });
}

export async function loadWorkspaceCache(
  userId: string
): Promise<LocalWorkspaceState | null> {
  const db = await getDb();
  if (!db) return null;
  const entry = await db.get("workspace_cache", `workspace:${userId}`);
  return entry?.data ?? null;
}

export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  const queue = await listSyncQueue();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0 };
  }

  let synced = 0;
  for (const item of queue) {
    try {
      const response = await fetch(item.endpoint, {
        method: item.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (response.ok) {
        await removeSyncItem(item.id);
        synced += 1;
      } else if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) {
        // Non-retryable payload error is recorded without spinning forever.
        await enqueueSyncItem({
          ...item,
          retry_count: item.retry_count + 1,
          last_error: `HTTP ${response.status}`,
        });
      }
    } catch (error) {
      await enqueueSyncItem({
        ...item,
        retry_count: item.retry_count + 1,
        last_error: error instanceof Error ? error.message : "Network unavailable",
      });
    }
  }

  const remaining = (await listSyncQueue()).length;
  return { synced, remaining };
}
