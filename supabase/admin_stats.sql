-- RyzanMail admin deletion audit
-- Run once in Supabase SQL Editor.
create table if not exists public.deleted_messages_audit (
  id bigint generated always as identity primary key,
  message_id uuid not null,
  deleted_at timestamptz not null default now()
);

create index if not exists deleted_messages_audit_deleted_at_idx
  on public.deleted_messages_audit (deleted_at desc);

alter table public.deleted_messages_audit enable row level security;

create or replace function public.audit_deleted_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.deleted_messages_audit (message_id, deleted_at)
  values (old.id, now());
  return old;
end;
$$;

drop trigger if exists messages_delete_audit on public.messages;
create trigger messages_delete_audit
after delete on public.messages
for each row execute function public.audit_deleted_message();
