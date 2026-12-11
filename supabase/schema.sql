create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  resend_email_id text unique,
  recipient text not null, sender text not null, subject text, preview text,
  body_text text, body_html text,
  received_at timestamptz not null default now(), expires_at timestamptz not null
);

alter table public.messages add column if not exists resend_email_id text;
alter table public.messages add column if not exists body_html text;
create unique index if not exists messages_resend_email_id_unique
  on public.messages (resend_email_id) where resend_email_id is not null;
create index if not exists messages_recipient_received_idx on public.messages (recipient, received_at desc);
create index if not exists messages_expiry_idx on public.messages (expires_at);
alter table public.messages enable row level security;
-- Do not add public SELECT/INSERT policies. The server uses the service-role key.
-- Schedule cleanup: delete from public.messages where expires_at < now();
