import {
  buildGpsPointsFromStreams,
  fetchStravaActivities,
  fetchStravaRunStreams,
  getStravaConfig,
  isStravaRun,
  mapStravaActivityToRun,
  refreshStravaToken,
  StravaApiError,
  stravaActivityUuid,
} from "@/lib/integrations/strava";
import {
  createActivityAndEvaluate,
  getStravaConnection,
  listActivities,
  upsertStravaConnection,
} from "@/lib/server/repository";
import type { GpsPoint, StravaConnectionRecord, StravaSyncResult } from "@/types/domain";

const FIRST_SYNC_LOOKBACK_SECONDS = 90 * 24 * 60 * 60;
const RESYNC_OVERLAP_SECONDS = 24 * 60 * 60;
const ACTIVITIES_PER_PAGE = 30;
const MAX_STREAM_FETCHES_PER_SYNC = 10;

async function ensureFreshAccessToken(
  connection: StravaConnectionRecord
): Promise<StravaConnectionRecord> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (connection.expires_at > nowSec + 120) {
    return connection;
  }

  const config = getStravaConfig();
  if (!config) {
    throw new StravaApiError("Strava credentials are not configured on the server.", 503);
  }

  const refreshed = await refreshStravaToken(config, connection.refresh_token);
  return upsertStravaConnection({
    user_id: connection.user_id,
    athlete_id: connection.athlete_id,
    athlete_name: connection.athlete_name,
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token,
    expires_at: refreshed.expires_at,
    scope: connection.scope,
    last_synced_at: connection.last_synced_at,
    created_at: connection.created_at,
  });
}

export async function syncStravaRunsForUser(
  userId: string,
  email: string
): Promise<StravaSyncResult> {
  const config = getStravaConfig();
  if (!config) {
    throw new StravaApiError("Strava integration is not configured on this server.", 503);
  }

  const stored = await getStravaConnection(userId);
  if (!stored) {
    throw new StravaApiError("Connect your Strava account before syncing runs.", 400);
  }

  const activeConn = await ensureFreshAccessToken(stored);

  const nowSec = Math.floor(Date.now() / 1000);
  const afterEpochSeconds = activeConn.last_synced_at
    ? Math.max(0, Math.floor(Date.parse(activeConn.last_synced_at) / 1000) - RESYNC_OVERLAP_SECONDS)
    : nowSec - FIRST_SYNC_LOOKBACK_SECONDS;

  const rawActivities = await fetchStravaActivities(activeConn.access_token, {
    afterEpochSeconds,
    page: 1,
    perPage: ACTIVITIES_PER_PAGE,
  });

  const stravaRuns = rawActivities.filter(isStravaRun);
  const existingActivities = await listActivities(userId);
  const existingIds = new Set<string>();
  const existingExternalIds = new Set<string>();

  for (const act of existingActivities) {
    existingIds.add(act.id);
    if (act.external_id) existingExternalIds.add(act.external_id);
  }

  let imported = 0;
  let skippedExisting = 0;
  let totalXpAwarded = 0;
  let streamFetches = 0;
  const importedRuns: StravaSyncResult["runs"] = [];

  for (const raw of stravaRuns) {
    const deterministicId = stravaActivityUuid(userId, raw.id);
    if (existingIds.has(deterministicId) || existingExternalIds.has(String(raw.id))) {
      skippedExisting += 1;
      continue;
    }

    let points: GpsPoint[] = [];
    if (!raw.manual && streamFetches < MAX_STREAM_FETCHES_PER_SYNC) {
      streamFetches += 1;
      try {
        const streams = await fetchStravaRunStreams(activeConn.access_token, raw.id);
        if (streams) {
          points = buildGpsPointsFromStreams(deterministicId, raw.start_date, streams);
        }
      } catch (err) {
        if (err instanceof StravaApiError && err.isRateLimited) {
          break;
        }
        // Manual/indoor runs or runs without GPS streams still import cleanly without map points.
      }
    }

    const mapped = mapStravaActivityToRun(userId, raw, points);
    const saved = await createActivityAndEvaluate(userId, email, mapped);

    imported += 1;
    totalXpAwarded += saved.xp_awarded;
    importedRuns.push({
      id: saved.activity.id,
      name: raw.name || "Strava Run",
      distance_meters: saved.activity.distance_meters,
      started_at: saved.activity.started_at,
      xp_awarded: saved.xp_awarded,
    });
  }

  const syncedAt = new Date().toISOString();
  await upsertStravaConnection({
    user_id: activeConn.user_id,
    athlete_id: activeConn.athlete_id,
    athlete_name: activeConn.athlete_name,
    access_token: activeConn.access_token,
    refresh_token: activeConn.refresh_token,
    expires_at: activeConn.expires_at,
    scope: activeConn.scope,
    last_synced_at: syncedAt,
    created_at: activeConn.created_at,
  });

  return {
    imported,
    skipped_existing: skippedExisting,
    xp_awarded: totalXpAwarded,
    has_more: rawActivities.length >= ACTIVITIES_PER_PAGE,
    last_synced_at: syncedAt,
    runs: importedRuns,
  };
}
