import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid email" },
      { status: 400 }
    );
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/login`;
    const { error } = (await supabase?.auth.resetPasswordForEmail(
      parsed.data.email,
      { redirectTo }
    )) ?? { error: null };

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({
      message: "If that email is registered, a password reset link has been sent.",
    });
  }

  return NextResponse.json({
    message:
      "Password reset emails require Supabase Auth configuration in .env.local. In local development mode, create a new local account or sign in directly.",
  });
}
