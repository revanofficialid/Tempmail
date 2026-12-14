import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  if (!isAdminAuthenticated(req)) return NextResponse.json({ error: "Sesi admin tidak valid atau sudah berakhir. Silakan login kembali." }, { status: 401 });
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const valid = (value: string | null) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));
  if (!valid(from) || !valid(to) || from! > to!) {
    return NextResponse.json({ error: "Rentang tanggal tidak valid." }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const start = from + "T00:00:00.000Z";
  const end = to + "T23:59:59.999Z";
  const [messages, deleted] = await Promise.all([
    supabase.from("messages").select("received_at").gte("received_at", start).lte("received_at", end).order("received_at", { ascending: true }).limit(10000),
    supabase.from("deleted_messages_audit").select("deleted_at").gte("deleted_at", start).lte("deleted_at", end).order("deleted_at", { ascending: true }).limit(10000)
  ]);
  if (messages.error || deleted.error) return NextResponse.json({ error: "Gagal mengekspor laporan." }, { status: 500 });
  const rows = [["tanggal","email_diterima","email_dihapus"]];
  const cursor = new Date(start);
  const last = new Date(end);
  while (cursor <= last && rows.length <= 32) {
    const day = cursor.toISOString().slice(0, 10);
    rows.push([day,
      String((messages.data || []).filter(item => item.received_at.slice(0,10) === day).length),
      String((deleted.data || []).filter(item => item.deleted_at.slice(0,10) === day).length)
    ]);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const csv = "\uFEFF" + rows.map(row => row.join(",")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ryzanmail-report.csv"',
      "Cache-Control": "no-store"
    }
  });
}
