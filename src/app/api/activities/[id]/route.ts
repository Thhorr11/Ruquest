import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import {
  createActivityAndEvaluate,
  deleteActivity,
  getActivityById,
} from "@/lib/server/repository";
import { z } from "zod";

const patchActivitySchema = z.object({
  activity_type: z
    .enum(["easy_run", "long_run", "tempo_run", "interval", "recovery_run", "race", "other"])
    .optional(),
  session_rpe: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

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
  return NextResponse.json({ activity });
}

export async function PATCH(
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
  const parsed = patchActivitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  // Idempotent XP ledger ensures editing an activity never grants duplicate XP.
  const updated = await createActivityAndEvaluate(session.userId, session.email, {
    ...existing,
    ...parsed.data,
    id: existing.id,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const ok = await deleteActivity(session.userId, id);
  if (!ok) {
    return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
