import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getRange(req: NextRequest) {
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const valid = (value: string | null) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));
  if (!valid(from) || !valid(to) || from! > to!) return null;
  return { from: from! + "T00:00:00.000Z", to: to! + "T23:59:59.999Z" };
}

export async function GET(req: NextRequest) {
  const expected = process.env.ADMIN_STATS_TOKEN;
  const supplied = req.headers.get("x-admin-token");
  if (!expected) return NextResponse.json({ error: "Admin dashboard belum dikonfigurasi." }, { status: 503 });
  if (!supplied || supplied !== expected) return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });

  const range = getRange(req);
  if (!range) return NextResponse.json({ error: "Rentang tanggal tidak valid." }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const now = new Date().toISOString();
  const [mailboxes, storedMessages, expiredMessages, deletedMessages, recentMessages] = await Promise.all([
    supabase.from("mailboxes").select("*", { count: "exact", head: true }),
    supabase.from("messages").select("*", { count: "exact", head: true }),
    supabase.from("messages").select("*", { count: "exact", head: true }).lte("expires_at", now),
    supabase.from("deleted_messages_audit").select("*", { count: "exact", head: true }).gte("deleted_at", range.from).lte("deleted_at", range.to),
    supabase.from("messages").select("received_at").gte("received_at", range.from).lte("received_at", range.to).order("received_at", { ascending: true }).limit(10000)
  ]);

  const failed = [mailboxes, storedMessages, expiredMessages, deletedMessages, recentMessages].find(result => result.error);
  if (failed?.error) {
    console.error("Admin stats query failed:", failed.error);
    return NextResponse.json({ error: "Gagal mengambil statistik." }, { status: 500 });
  }

  const start = new Date(range.from);
  const end = new Date(range.to);
  const days = Math.min(31, Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1));
  const daily = Array.from({ length: days }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    const date = day.toISOString().slice(0, 10);
    return { date, received: (recentMessages.data || []).filter(item => item.received_at.slice(0, 10) === date).length };
  });

  return NextResponse.json({
    mailboxes: mailboxes.count ?? 0,
    storedMessages: storedMessages.count ?? 0,
    expiredPending: expiredMessages.count ?? 0,
    deletedMessages: deletedMessages.count ?? 0,
    receivedInRange: recentMessages.data?.length ?? 0,
    daily,
    range: { from: range.from.slice(0, 10), to: range.to.slice(0, 10) }
  });
}
