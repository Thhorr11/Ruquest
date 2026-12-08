import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import {
  createActivityAndEvaluate,
  getActivityById,
} from "@/lib/server/repository";
import { processGpsTrack } from "@/lib/gps/haversine";
import { z } from "zod";

const gpsBatchSchema = z.object({
  points: z
    .array(
      z.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        altitude: z.number().nullable().optional(),
        accuracy_meters: z.number().nonnegative(),
        recorded_at: z.string(),
      })
    )
    .min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const existing = await getActivityById(session.userId, id);
  if (!existing) {
    return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = gpsBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid GPS batch" }, { status: 400 });
  }

  const combined = [...(existing.gps_points ?? []), ...parsed.data.points];
  const processed = processGpsTrack(existing.id, combined);

  const result = await createActivityAndEvaluate(session.userId, session.email, {
    ...existing,
    distance_meters: processed.totalDistanceMeters,
    gps_points: processed.points,
    id: existing.id,
  });

  return NextResponse.json({
    activity: result.activity,
    rejected_points: processed.rejectedCount,
  });
}
