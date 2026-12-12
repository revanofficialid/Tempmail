import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    return NextResponse.json(
      { error: "Cron cleanup is not configured." },
      { status: 503 }
    );
  }

  const authorization = req.headers.get("authorization");
  if (authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false }
  });

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("messages")
    .delete()
    .lt("expires_at", now)
    .select("id");

  if (error) {
    console.error("Expired message cleanup failed:", error);
    return NextResponse.json(
      { error: "Could not clean expired messages." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    deleted: data?.length ?? 0,
    cleanedAt: now
  });
}
