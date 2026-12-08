import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { createGoal, listGoals } from "@/lib/server/repository";
import { goalCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const goals = await listGoals(session.userId);
  return NextResponse.json({ goals });
}

export async function POST(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = goalCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid goal payload" },
      { status: 400 }
    );
  }

  const goal = await createGoal(session.userId, {
    ...parsed.data,
    target_date: parsed.data.target_date ?? null,
  });
  return NextResponse.json({ goal }, { status: 201 });
}
