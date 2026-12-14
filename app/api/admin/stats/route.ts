import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const expected = process.env.ADMIN_STATS_TOKEN;
  const supplied = req.headers.get("x-admin-token");
  if (!expected) return NextResponse.json({ error: "Admin dashboard belum dikonfigurasi." }, { status: 503 });
  if (!supplied || supplied !== expected) return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [mailboxes, storedMessages, expiredMessages, deletedMessages, recentMessages] = await Promise.all([
    supabase.from("mailboxes").select("*", { count: "exact", head: true }),
    supabase.from("messages").select("*", { count: "exact", head: true }),
    supabase.from("messages").select("*", { count: "exact", head: true }).lte("expires_at", now.toISOString()),
    supabase.from("deleted_messages_audit").select("*", { count: "exact", head: true }),
    supabase.from("messages").select("received_at").gte("received_at", sevenDaysAgo).order("received_at", { ascending: true }).limit(5000)
  ]);

  const failed = [mailboxes, storedMessages, expiredMessages, deletedMessages, recentMessages].find(result => result.error);
  if (failed?.error) {
    console.error("Admin stats query failed:", failed.error);
    return NextResponse.json({ error: "Gagal mengambil statistik. Pastikan SQL audit sudah dijalankan." }, { status: 500 });
  }

  const daily = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(now.getDate() - (6 - index));
    const key = day.toISOString().slice(0, 10);
    return { date: key, received: (recentMessages.data || []).filter(item => item.received_at.slice(0, 10) === key).length };
  });

  return NextResponse.json({
    mailboxes: mailboxes.count ?? 0,
    storedMessages: storedMessages.count ?? 0,
    expiredPending: expiredMessages.count ?? 0,
    deletedMessages: deletedMessages.count ?? 0,
    receivedLast7Days: recentMessages.data?.length ?? 0,
    daily
  });
}
