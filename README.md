# RyzanMail — TempMail Premium inbound starter

Domain: `mail.ryzantzy.biz.id`

Includes a Next.js UI, Supabase inbox storage, Resend `email.received` webhook signature verification, and retrieval of inbound body via the Resend Receiving API.

## Deploy
1. Import the repository into Vercel.
2. Add variables from `.env.example` in Vercel. Keep all secrets server-only.
3. Run `supabase/schema.sql` in Supabase SQL Editor.
4. Add `mail.ryzantzy.biz.id` to the Vercel project Domains.
5. Set `NEXT_PUBLIC_APP_URL` to `https://mail.ryzantzy.biz.id` and `EMAIL_DOMAIN` / `NEXT_PUBLIC_EMAIL_DOMAIN` to `mail.ryzantzy.biz.id`.

## Resend webhook
1. Resend Dashboard → Webhooks → Add Webhook.
2. Endpoint: `https://mail.ryzantzy.biz.id/api/inbound`
3. Select `email.received` only.
4. Create the webhook and copy its Signing Secret (`whsec_...`) into Vercel as `RESEND_WEBHOOK_SECRET`.
5. Add the Resend API key as `RESEND_API_KEY`.
6. Redeploy Vercel after adding/changing environment variables.
7. Send a test email and inspect Resend webhook delivery logs and Supabase `messages`.

Webhook payloads contain metadata only. This route verifies the Svix signature and retrieves the full message using `resend.emails.receiving.get(email_id)`.

## Production hardening
Before public launch, add mailbox access tokens or equivalent access control, rate limiting, abuse controls, automated expiry cleanup, admin authentication, attachment handling/limits, and safe HTML rendering in a sandboxed viewer. Never inject raw email HTML into the page.
