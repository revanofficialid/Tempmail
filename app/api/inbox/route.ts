import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.toLowerCase();
  if (!address || !address.endsWith("@mail.ryzantzy.biz.id") || /[\\s]/.test(address)) {
    return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("messages").delete().eq("recipient", address).select("id");
  if (error) {
    console.error("Supabase inbox clear failed:", error);
    return NextResponse.json({ error: "Gagal menghapus semua pesan." }, { status: 500 });
  }
  return NextResponse.json({ deleted: data?.length ?? 0 });
}
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.toLowerCase();
  if (!address || !/^[^@\s]+@mail\.ryzantzy\.biz\.id$/.test(address)) {
    return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("messages")
    .select("id,sender,subject,preview,received_at,expires_at")
    .eq("recipient", address)
    .gt("expires_at", new Date().toISOString())
    .order("received_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("Supabase inbox query failed:", error);
    return NextResponse.json({ error: "Gagal membaca inbox." }, { status: 500 });
  }
  return NextResponse.json({ messages: data ?? [] });
}
