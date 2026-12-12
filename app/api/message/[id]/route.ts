import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

async function getClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const address = req.nextUrl.searchParams.get("address")?.toLowerCase();

  if (!address || !/^[^@\s]+@mail\.ryzantzy\.biz\.id$/.test(address) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const supabase = await getClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });
  }

  const { data, error } = await supabase.from("messages")
    .delete()
    .eq("id", id)
    .eq("recipient", address)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Supabase message delete failed:", error);
    return NextResponse.json({ error: "Gagal menghapus pesan." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Pesan tidak ditemukan." }, { status: 404 });

  return NextResponse.json({ deleted: true });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const address = req.nextUrl.searchParams.get("address")?.toLowerCase();

  if (!address || !/^[^@\s]+@mail\.ryzantzy\.biz\.id$/.test(address)) {
    return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
  }

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "ID pesan tidak valid." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("messages")
    .select("id,sender,subject,preview,body_text,body_html,received_at")
    .eq("id", id)
    .eq("recipient", address)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (error) {
    console.error("Supabase message detail query failed:", error);
    return NextResponse.json({ error: "Gagal membaca pesan." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Pesan tidak ditemukan atau sudah kedaluwarsa." }, { status: 404 });

  return NextResponse.json({ message: data });
}
