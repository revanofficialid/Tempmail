import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_SESSION_MAX_AGE, createAdminSession, verifyAdminCredentials } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!username || !password || !secret || secret.length < 32) {
    return NextResponse.json({ error: "Login admin belum dikonfigurasi di Vercel." }, { status: 503 });
  }
  let body: { username?: string; password?: string };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Data login tidak valid." }, { status: 400 });
  }
  if (!verifyAdminCredentials(String(body.username || ""), String(body.password || ""))) {
    return NextResponse.json({ error: "Username atau password salah." }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, createAdminSession(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
    path: "/", maxAge: ADMIN_SESSION_MAX_AGE
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
    path: "/", maxAge: 0
  });
  return response;
}
