import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { listRecoveryLogs, upsertRecoveryLog } from "@/lib/server/repository";
import { recoveryLogSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const recovery_logs = await listRecoveryLogs(session.userId);
  return NextResponse.json({ recovery_logs });
}

export async function POST(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = recoveryLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid recovery log" },
      { status: 400 }
    );
  }

  const result = await upsertRecoveryLog(session.userId, session.email, {
    ...parsed.data,
    pain_location: parsed.data.pain_location ?? null,
    notes: parsed.data.notes ?? null,
  });

  return NextResponse.json(result, { status: 201 });
}
