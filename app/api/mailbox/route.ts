import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const DOMAIN = (process.env.EMAIL_DOMAIN || "mail.ryzantzy.biz.id").toLowerCase();
const ALLOWED_TTL = new Set([5, 10, 15, 30, 60, 120, 360, 720, 1440]);

export async function POST(req: NextRequest) {
  let body: { address?: unknown; ttlMinutes?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Data permintaan tidak valid." }, { status: 400 });
  }

  const address = typeof body.address === "string" ? body.address.trim().toLowerCase() : "";
  const ttlMinutes = Number(body.ttlMinutes);
  const escapedDomain = DOMAIN.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`^[a-z0-9]{10}@${escapedDomain}$`).test(address) ||
      !Number.isInteger(ttlMinutes) || !ALLOWED_TTL.has(ttlMinutes)) {
    return NextResponse.json({ error: "Alamat atau durasi email tidak valid." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Database belum dikonfigurasi." }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await supabase.from("mailboxes").upsert({
    address,
    ttl_minutes: ttlMinutes,
    updated_at: new Date().toISOString()
  }, { onConflict: "address" });

  if (error) {
    console.error("Supabase mailbox registration failed:", error);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan alamat." }, { status: 500 });
  }
  return NextResponse.json({ registered: true, address, ttlMinutes });
}
