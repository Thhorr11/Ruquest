import { createHash } from "crypto";
import { calculatePaceSecondsPerKm } from "@/lib/calculations/running";
import type { ActivityType, GpsPoint, RunningActivity } from "@/types/domain";

const STRAVA_OAUTH_BASE = "https://www.strava.com/oauth";
const STRAVA_API_BASE = "https://www.strava.com/api/v3";

/** `activity:read_all` lets the sync include runs the athlete marked as private on Strava. */
export const STRAVA_SCOPE = "read,activity:read_all";
export const STRAVA_STATE_COOKIE = "runquest_strava_oauth_state";

const RUN_SPORT_TYPES = new Set(["Run", "TrailRun", "VirtualRun"]);

export interface StravaAppConfig {
  clientId: string;
  clientSecret: string;
}

export interface StravaAthleteSummary {
  id: number;
  firstname?: string | null;
  lastname?: string | null;
}

export interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  athlete?: StravaAthleteSummary;
}

export interface StravaSummaryActivity {
  id: number;
  name: string;
  type?: string;
  sport_type?: string;
  start_date: string;
  elapsed_time: number;
  moving_time: number;
  distance: number;
  total_elevation_gain?: number | null;
  has_heartrate?: boolean;
  average_heartrate?: number | null;
  workout_type?: number | null;
  manual?: boolean;
}

export interface StravaRunStreams {
  latlng: Array<[number, number]>;
  time: number[];
  altitude: number[] | null;
}

export class StravaApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "StravaApiError";
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export function getStravaConfig(): StravaAppConfig | null {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function buildStravaAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(`${STRAVA_OAUTH_BASE}/authorize`);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("approval_prompt", "auto");
  url.searchParams.set("scope", STRAVA_SCOPE);
  url.searchParams.set("state", params.state);
  return url.toString();
}

export function hasActivityReadScope(scope: string | null | undefined): boolean {
  if (!scope) return false;
  return scope
    .split(",")
    .map((s) => s.trim())
    .some((s) => s === "activity:read" || s === "activity:read_all");
}

export function formatAthleteName(athlete: StravaAthleteSummary | undefined): string | null {
  if (!athlete) return null;
  const name = [athlete.firstname, athlete.lastname].filter(Boolean).join(" ").trim();
  return name || null;
}

async function stravaFetch<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store" });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) detail = body.message;
    } catch {
      // Strava sometimes returns empty bodies on errors.
    }
    throw new StravaApiError(`Strava request failed (${res.status}): ${detail}`, res.status);
  }
  return (await res.json()) as T;
}

async function requestToken(
  config: StravaAppConfig,
  body: Record<string, string>
): Promise<StravaTokenResponse> {
  return stravaFetch<StravaTokenResponse>(`${STRAVA_OAUTH_BASE}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      ...body,
    }).toString(),
  });
}

export function exchangeStravaCode(config: StravaAppConfig, code: string) {
  return requestToken(config, { code, grant_type: "authorization_code" });
}

export function refreshStravaToken(config: StravaAppConfig, refreshToken: string) {
  return requestToken(config, { refresh_token: refreshToken, grant_type: "refresh_token" });
}

export async function deauthorizeStrava(accessToken: string): Promise<void> {
  await fetch(`${STRAVA_OAUTH_BASE}/deauthorize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
}

export function fetchStravaActivities(
  accessToken: string,
  options: { afterEpochSeconds: number; page: number; perPage: number }
): Promise<StravaSummaryActivity[]> {
  const url = new URL(`${STRAVA_API_BASE}/athlete/activities`);
  url.searchParams.set("after", String(Math.floor(options.afterEpochSeconds)));
  url.searchParams.set("page", String(options.page));
  url.searchParams.set("per_page", String(options.perPage));
  return stravaFetch<StravaSummaryActivity[]>(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export async function fetchStravaRunStreams(
  accessToken: string,
  activityId: number
): Promise<StravaRunStreams | null> {
  const url = new URL(`${STRAVA_API_BASE}/activities/${activityId}/streams`);
  url.searchParams.set("keys", "latlng,time,altitude");
  url.searchParams.set("key_by_type", "true");

  const raw = await stravaFetch<
    Partial<Record<"latlng" | "time" | "altitude", { data?: unknown[] }>>
  >(url.toString(), { headers: { Authorization: `Bearer ${accessToken}` } });

  const latlng = (raw.latlng?.data ?? []) as Array<[number, number]>;
  const time = (raw.time?.data ?? []) as number[];
  if (latlng.length < 2 || time.length !== latlng.length) return null;

  const altitude = (raw.altitude?.data as number[] | undefined) ?? null;
  return {
    latlng,
    time,
    altitude: altitude && altitude.length === latlng.length ? altitude : null,
  };
}

export function isStravaRun(activity: StravaSummaryActivity): boolean {
  const sport = activity.sport_type ?? activity.type ?? "";
  return RUN_SPORT_TYPES.has(sport) && activity.distance > 0 && activity.moving_time > 0;
}

/** Strava run workout_type: 0 default, 1 race, 2 long run, 3 workout. */
export function mapStravaActivityType(activity: StravaSummaryActivity): ActivityType {
  switch (activity.workout_type) {
    case 1:
      return "race";
    case 2:
      return "long_run";
    case 3:
      return "tempo_run";
    default:
      return "easy_run";
  }
}

/**
 * Deterministic UUID per (user, Strava activity). Re-importing the same run maps to the
 * same row and the same XP ledger key, so repeated syncs can never double-award XP.
 */
export function stravaActivityUuid(userId: string, stravaActivityId: number | string): string {
  const hex = createHash("sha1")
    .update(`runquest:strava:${userId}:${stravaActivityId}`)
    .digest("hex");
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(18, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

export function buildGpsPointsFromStreams(
  activityId: string,
  startIso: string,
  streams: StravaRunStreams,
  maxPoints = 1200
): GpsPoint[] {
  const startMs = Date.parse(startIso);
  const total = streams.latlng.length;
  const step = Math.max(1, Math.ceil(total / maxPoints));
  const points: GpsPoint[] = [];

  for (let i = 0; i < total; i += step) {
    points.push(toPoint(i));
  }
  if ((total - 1) % step !== 0) {
    points.push(toPoint(total - 1));
  }
  return points;

  function toPoint(i: number): GpsPoint {
    const [latitude, longitude] = streams.latlng[i]!;
    return {
      id: `${activityId}-pt-${i}`,
      activity_id: activityId,
      latitude,
      longitude,
      altitude: streams.altitude?.[i] ?? null,
      // Strava streams carry no per-fix accuracy; 0 marks "not reported".
      accuracy_meters: 0,
      recorded_at: new Date(startMs + (streams.time[i] ?? 0) * 1000).toISOString(),
      is_valid: true,
      rejection_reason: null,
    };
  }
}

export function mapStravaActivityToRun(
  userId: string,
  activity: StravaSummaryActivity,
  points: GpsPoint[] = []
): Omit<RunningActivity, "user_id" | "created_at"> {
  const id = stravaActivityUuid(userId, activity.id);
  const startMs = Date.parse(activity.start_date);
  const durationSeconds = Math.max(1, Math.round(activity.moving_time || activity.elapsed_time));
  const distanceMeters = Math.round(activity.distance * 100) / 100;
  const heartRate =
    activity.has_heartrate && activity.average_heartrate
      ? Math.round(activity.average_heartrate)
      : null;

  return {
    id,
    activity_type: mapStravaActivityType(activity),
    recording_method: "strava",
    started_at: new Date(startMs).toISOString(),
    ended_at: new Date(startMs + Math.max(activity.elapsed_time, durationSeconds) * 1000).toISOString(),
    duration_seconds: durationSeconds,
    distance_meters: distanceMeters,
    average_pace_seconds_per_km: calculatePaceSecondsPerKm(durationSeconds, distanceMeters),
    elevation_gain_meters:
      typeof activity.total_elevation_gain === "number" ? activity.total_elevation_gain : null,
    average_heart_rate: heartRate !== null && heartRate >= 35 && heartRate <= 240 ? heartRate : null,
    session_rpe: null,
    notes: activity.name ? `Strava: ${activity.name}` : "Imported from Strava",
    status: "completed",
    gps_interrupted: false,
    external_id: String(activity.id),
    gps_points: points.map((p) => ({ ...p, activity_id: id })),
  };
}
