import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import {
  createActivityAndEvaluate,
  getActivityById,
} from "@/lib/server/repository";

export async function POST(
  _request: Request,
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

  const result = await createActivityAndEvaluate(session.userId, session.email, {
    ...existing,
    status: "completed",
    ended_at: existing.ended_at || new Date().toISOString(),
    id: existing.id,
  });
  return NextResponse.json(result);
}
