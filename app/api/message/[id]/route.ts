import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

async function getClient() {\n  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;\n  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;\n  if (!url || !key) return null;\n  return createClient(url, key, { auth: { persistSession: false } });\n}\n\nexport async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {\n  const { id } = await context.params;\n  const address = req.nextUrl.searchParams.get("address")?.toLowerCase();\n  if (!address || !/^[^@\\s]+@mail\\.ryzantzy\\.biz\\.id$/.test(address) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {\n    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });\n  }\n  const supabase = await getClient();\n  if (!supabase) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });\n  const { data, error } = await supabase.from("messages").delete().eq("id", id).eq("recipient", address).select("id").maybeSingle();\n  if (error) { console.error("Supabase message delete failed:", error); return NextResponse.json({ error: "Gagal menghapus pesan." }, { status: 500 }); }\n  if (!data) return NextResponse.json({ error: "Pesan tidak ditemukan." }, { status: 404 });\n  return NextResponse.json({ deleted: true });\n}\n\nexport async function GET(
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
    .select("id,sender,subject,preview,body_text,received_at")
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
