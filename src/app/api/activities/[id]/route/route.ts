import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { getActivityById } from "@/lib/server/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const activity = await getActivityById(session.userId, id);
  if (!activity) {
    return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  }

  const validPoints = (activity.gps_points ?? []).filter((p) => p.is_valid);
  return NextResponse.json({
    activity_id: activity.id,
    coordinates: validPoints.map((p) => [p.longitude, p.latitude]),
    splits: activity.splits ?? [],
  });
}
