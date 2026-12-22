-- Olympus backend. Use it only in Olympus's own Supabase project.
-- Every table is private, with Row Level Security and no policy: nobody can touch a table directly.
-- The app goes through the functions below, which check a token derived from the passphrase.
-- The server stores only encrypted text.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.settings (key text primary key, value jsonb not null);
create table private.spaces (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{10}$'),
  salt text not null check (length(salt) between 22 and 64),
  auth_hash bytea not null,
  created_at timestamptz not null default now()
);
create table private.messages (
  seq bigint generated always as identity,
  space_id uuid not null references private.spaces on delete cascade,
  id uuid not null,
  body text not null check (length(body) <= 262144),
  primary key (space_id, id)
);
create index messages_pull on private.messages (space_id, seq);
create table private.push_subs (
  space_id uuid not null references private.spaces on delete cascade,
  device_id uuid not null,
  endpoint text not null check (length(endpoint) <= 2048 and endpoint like 'https://%'),
  p256dh text not null check (length(p256dh) <= 128),
  auth text not null check (length(auth) <= 64),
  primary key (space_id, device_id)
);
create table private.push_queue (
  space_id uuid not null references private.spaces on delete cascade,
  id uuid not null,
  send_at timestamptz not null,
  body text not null check (length(body) <= 2500),
  attempts int not null default 0,
  retry_at timestamptz,
  sent_at timestamptz,
  primary key (space_id, id)
);
create index push_due on private.push_queue (send_at) where sent_at is null;

alter table private.settings enable row level security;
alter table private.spaces enable row level security;
alter table private.messages enable row level security;
alter table private.push_subs enable row level security;
alter table private.push_queue enable row level security;

insert into private.settings values
  ('max_spaces', '5'),
  ('cron_secret', to_jsonb(gen_random_uuid()::text || gen_random_uuid()::text));

-- ---------- helpers ----------
create function private.check_space(p_space uuid, p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.spaces s where s.id = p_space
                 and s.auth_hash = sha256(convert_to(p_token, 'UTF8'))) then
    raise exception 'wrong_passphrase' using errcode = '28000';
  end if;
end $$;

-- ---------- called by the app ----------
create function public.create_space(p_code text, p_salt text, p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('olympus_create_space'));
  if (select count(*) from private.spaces)
     >= (select (value #>> '{}')::int from private.settings where key = 'max_spaces') then
    raise exception 'spaces_full' using errcode = '53400';
  end if;
  insert into private.spaces (code, salt, auth_hash)
  values (p_code, p_salt, sha256(convert_to(p_token, 'UTF8'))) returning id into new_id;
  return new_id;
end $$;

create function public.find_space(p_code text) returns table (id uuid, salt text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.salt from private.spaces s where s.code = p_code
$$;

-- The lock makes seq order equal commit order, so a device can never skip a message while pulling.
create function public.push_messages(p_space uuid, p_token text, p_items jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.check_space(p_space, p_token);
  if jsonb_array_length(p_items) > 500 then raise exception 'too_many_items' using errcode = '54000'; end if;
  perform pg_advisory_xact_lock(hashtext(p_space::text));
  insert into private.messages (space_id, id, body)
  select p_space, (i ->> 'id')::uuid, i ->> 'body' from jsonb_array_elements(p_items) i
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.pull_messages(p_space uuid, p_token text, p_after bigint)
returns table (seq bigint, id uuid, body text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_space(p_space, p_token);
  return query select m.seq, m.id, m.body from private.messages m
    where m.space_id = p_space and m.seq > p_after order by m.seq limit 500;
end $$;

create function public.save_push_sub(p_space uuid, p_token text, p_device uuid, p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_space(p_space, p_token);
  insert into private.push_subs values (p_space, p_device, p_endpoint, p_p256dh, p_auth)
  on conflict (space_id, device_id) do update
    set endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create function public.delete_push_sub(p_space uuid, p_token text, p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_space(p_space, p_token);
  delete from private.push_subs s where s.space_id = p_space and s.device_id = p_device;
end $$;

-- Replaces everything not sent yet: this is how useless notifications are cancelled.
create function public.replace_queue(p_space uuid, p_token text, p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_space(p_space, p_token);
  if jsonb_array_length(p_items) > 40 then raise exception 'too_many_items' using errcode = '54000'; end if;
  perform pg_advisory_xact_lock(hashtext(p_space::text));
  delete from private.push_queue q where q.space_id = p_space and q.sent_at is null;
  insert into private.push_queue (space_id, id, send_at, body)
  select p_space, (i ->> 'id')::uuid, (i ->> 'send_at')::timestamptz, i ->> 'body'
  from jsonb_array_elements(p_items) i on conflict do nothing;
end $$;

create function public.vapid_public_key() returns text
language sql stable security definer set search_path = '' as $$
  select value ->> 'publicKey' from private.settings where key = 'vapid'
$$;

create function public.delete_space(p_space uuid, p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_space(p_space, p_token);
  delete from private.spaces s where s.id = p_space;
end $$;

-- ---------- called only by the push sender ----------
create function public.srv_check_cron(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.settings where key = 'cron_secret' and value #>> '{}' = p_secret)
$$;

create function public.srv_push_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'vapid', (select value from private.settings where key = 'vapid'),
    'subject', (select value from private.settings where key = 'app_url'))
$$;

create function public.srv_init_vapid(p_vapid jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into private.settings values ('vapid', p_vapid) on conflict do nothing
$$;

-- More than 30 minutes late = already useless, so it is never sent.
create function public.srv_claim_due() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  with due as (
    select q.space_id, q.id from private.push_queue q
    where q.sent_at is null and q.attempts < 4
      and q.send_at <= now() and q.send_at > now() - interval '30 minutes'
      and (q.retry_at is null or q.retry_at <= now())
    order by q.send_at limit 50 for update skip locked
  ), claimed as (
    update private.push_queue q set attempts = q.attempts + 1, retry_at = now() + interval '3 minutes'
    from due where q.space_id = due.space_id and q.id = due.id
    returning q.space_id, q.id, q.body
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'space_id', c.space_id, 'body', c.body,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('device_id', s.device_id, 'endpoint', s.endpoint,
             'p256dh', s.p256dh, 'auth', s.auth))
           from private.push_subs s where s.space_id = c.space_id), '[]'::jsonb))), '[]'::jsonb)
  into result from claimed c;
  return result;
end $$;

create function public.srv_mark_sent(p_space uuid, p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update private.push_queue set sent_at = now() where space_id = p_space and id = p_id
$$;

create function public.srv_drop_sub(p_space uuid, p_device uuid, p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from private.push_subs where space_id = p_space and device_id = p_device and endpoint = p_endpoint
$$;

-- ---------- who may call what ----------
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.create_space, public.find_space, public.push_messages, public.pull_messages, public.save_push_sub,
  public.delete_push_sub, public.replace_queue, public.vapid_public_key, public.delete_space,
  public.srv_check_cron, public.srv_push_config, public.srv_init_vapid, public.srv_claim_due,
  public.srv_mark_sent, public.srv_drop_sub
from public, anon, authenticated;
grant execute on function
  public.create_space, public.find_space, public.push_messages, public.pull_messages, public.save_push_sub,
  public.delete_push_sub, public.replace_queue, public.vapid_public_key, public.delete_space
to anon;
grant execute on function
  public.srv_check_cron, public.srv_push_config, public.srv_init_vapid, public.srv_claim_due,
  public.srv_mark_sent, public.srv_drop_sub
to service_role;

-- ---------- every minute ----------
-- Does nothing until the settings function_url and app_url exist (added once at installation).
select cron.schedule('olympus-push', '* * * * *', $job$
  select net.http_post(
    url := (select value #>> '{}' from private.settings where key = 'function_url'),
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-olympus-cron', (select value #>> '{}' from private.settings where key = 'cron_secret')),
    body := '{}'::jsonb)
  where exists (select 1 from private.settings where key = 'function_url')
    and exists (select 1 from private.settings where key = 'app_url')
$job$);
select cron.schedule('olympus-clean', '17 3 * * *', $job$
  delete from private.push_queue where send_at < now() - interval '7 days'
$job$);
