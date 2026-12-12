import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { Webhook } from "svix";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!apiKey || !webhookSecret || !supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Server integration is not configured." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const wh = new Webhook(webhookSecret);
  let event: any;

  try {
    event = wh.verify(rawBody, {
      "svix-id": req.headers.get("svix-id") || "",
      "svix-timestamp": req.headers.get("svix-timestamp") || "",
      "svix-signature": req.headers.get("svix-signature") || ""
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  if (event.type !== "email.received") {
    return NextResponse.json({ received: true, ignored: true });
  }

  const emailId = event.data?.email_id;
  const recipients = (event.data?.to || []).map((v: string) => String(v).toLowerCase());
  const domain = (process.env.EMAIL_DOMAIN || "mail.ryzantzy.biz.id").toLowerCase();
  const recipient = recipients.find((v: string) => v.endsWith(`@${domain}`));

  if (!emailId || !recipient) {
    return NextResponse.json(
      { error: "Missing email ID or valid recipient." },
      { status: 400 }
    );
  }

  const resend = new Resend(apiKey);
  const { data: email, error: fetchError } = await resend.emails.receiving.get(emailId);

  if (fetchError || !email) {
    return NextResponse.json(
      { error: "Could not retrieve received email." },
      { status: 502 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false }
  });
  const ttl = Math.max(
    5,
    Math.min(1440, Number(process.env.MAILBOX_TTL_MINUTES || 60))
  );
  const textBody = email.text || "";
  const htmlBody = email.html || "";
  const preview = (textBody || htmlBody.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .slice(0, 240);

  const { error } = await supabase.from("messages").upsert({
    resend_email_id: emailId,
    recipient,
    sender: String(email.from || event.data.from || "unknown"),
    subject: String(email.subject || event.data.subject || ""),
    preview,
    body_text: textBody.slice(0, 100000),
    body_html: htmlBody.slice(0, 100000),
    received_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + ttl * 60000).toISOString()
  }, {
    onConflict: "resend_email_id",
    ignoreDuplicates: true
  });

  if (error) {
    return NextResponse.json(
      { error: "Could not store received email." },
      { status: 500 }
    );
  }

  return NextResponse.json({ received: true });
}