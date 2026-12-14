import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Check = { status: "online" | "warning" | "offline"; message: string; checkedAt: string };

function result(status: Check["status"], message: string): Check {
  return { status, message, checkedAt: new Date().toISOString() };
}

export async function GET(req: NextRequest) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Sesi admin tidak valid atau sudah berakhir." }, { status: 401 });
  }

  const checks: Record<string, Check> = {};
  checks.website = result("online", "Server berhasil merespons permintaan.");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    checks.supabase = result("offline", "Konfigurasi database belum lengkap.");
  } else {
    try {
      const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
      const { error } = await supabase.from("mailboxes").select("address", { head: true, count: "exact" });
      checks.supabase = error
        ? result("offline", "Database tidak dapat diakses.")
        : result("online", "Koneksi database berhasil.");
    } catch {
      checks.supabase = result("offline", "Pemeriksaan database gagal.");
    }
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    checks.resend = result("offline", "RESEND_API_KEY belum diatur.");
  } else {
    try {
      const response = await fetch("https://api.resend.com/domains?limit=1", {
        headers: { Authorization: `Bearer ${resendKey}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(8000)
      });
      checks.resend = response.ok
        ? result("online", "Resend API dapat diakses dan API key diterima.")
        : response.status === 401 || response.status === 403
          ? result("offline", "Resend menolak API key. Periksa konfigurasi di Vercel.")
          : result("warning", `Resend merespons dengan status HTTP ${response.status}.`);
    } catch {
      checks.resend = result("warning", "Resend tidak dapat dijangkau saat pemeriksaan.");
    }
  }

  const webhookReady = Boolean(process.env.RESEND_WEBHOOK_SECRET && process.env.EMAIL_DOMAIN);
  checks.webhook = webhookReady
    ? result("warning", "Secret dan domain tersedia. Pengiriman webhook belum diuji secara langsung.")
    : result("offline", "Secret webhook atau domain email belum dikonfigurasi.");

  checks.cleanup = process.env.CRON_SECRET && supabaseUrl && serviceKey
    ? result("warning", "Secret cron dan database tersedia. Jadwal cron perlu dipastikan di Vercel.")
    : result("offline", "Konfigurasi cron atau database belum lengkap.");

  return NextResponse.json({ checks, checkedAt: new Date().toISOString() }, {
    headers: { "Cache-Control": "no-store, max-age=0" }
  });
}
