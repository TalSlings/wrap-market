create table public.educator_experiences (
  id uuid primary key,
  educator_id uuid not null references public.educator_profiles on delete cascade,
  author_id uuid references auth.users on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  status text not null default 'pending' check (status in ('pending', 'published', 'declined')),
  created_at timestamptz not null default now()
);

create table public.educator_private_feedback (
  id uuid primary key,
  educator_id uuid references public.educator_profiles on delete set null,
  educator_name text,
  recipient_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  phone text,
  created_at timestamptz not null default now()
);

create table public.educator_feedback_attempts (
  id uuid primary key,
  kind text not null check (kind in ('experience', 'private')),
  sender_key text,
  content_key text,
  flags text[] not null default '{}',
  started_signed_out boolean not null,
  authenticated_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create index on public.educator_experiences (educator_id, status, created_at desc);
create index on public.educator_private_feedback (recipient_id, created_at desc);
create index on public.educator_feedback_attempts (created_at);
create index on public.educator_feedback_attempts (kind, sender_key, created_at desc);
create index on public.educator_feedback_attempts (kind, content_key, created_at desc);

alter table public.educator_experiences enable row level security;
alter table public.educator_private_feedback enable row level security;
alter table public.educator_feedback_attempts enable row level security;

revoke all on public.educator_experiences, public.educator_private_feedback,
  public.educator_feedback_attempts from anon, authenticated;
grant select, insert, update on public.educator_experiences, public.educator_private_feedback to service_role;
grant select, insert, update, delete on public.educator_feedback_attempts to service_role;

create function public.record_educator_feedback_attempt(
  p_id uuid, p_kind text, p_sender_key text, p_content_key text, p_flags text[],
  p_authenticated boolean
) returns boolean language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_sender_key, 0));
  delete from public.educator_feedback_attempts where created_at < now() - interval '30 days';
  if exists (select 1 from public.educator_feedback_attempts
    where id = p_id and kind = p_kind and (sender_key = p_sender_key or (p_kind = 'experience' and p_authenticated))) then
    if p_authenticated then
      update public.educator_feedback_attempts set authenticated_at = coalesce(authenticated_at, now())
      where id = p_id;
    end if;
    return true;
  end if;
  if (select count(*) from public.educator_feedback_attempts
    where kind = p_kind and sender_key = p_sender_key and created_at > now() - interval '1 hour') >= 12 then
    return false;
  end if;

  insert into public.educator_feedback_attempts (id, kind, sender_key, content_key, flags, started_signed_out, authenticated_at)
  values (p_id, p_kind, p_sender_key, p_content_key,
    case when p_content_key is not null and exists (
      select 1 from public.educator_feedback_attempts
      where kind = p_kind and content_key = p_content_key
    ) then array_append(p_flags, 'repeat') else p_flags end,
    not p_authenticated,
    case when p_authenticated then now() end)
  on conflict (id) do nothing;
  return found;
end;
$$;

revoke all on function public.record_educator_feedback_attempt(uuid, text, text, text, text[], boolean)
  from public, anon, authenticated;
grant execute on function public.record_educator_feedback_attempt(uuid, text, text, text, text[], boolean)
  to service_role;

create function public.educator_experience_attempt_summary()
returns table (attempts bigint, resumed bigint, submitted bigint, links bigint, promotions bigint, repeats bigint)
language sql set search_path = '' as $$
  select count(*),
    count(*) filter (where authenticated_at is not null),
    count(*) filter (where submitted_at is not null),
    count(*) filter (where 'link' = any(flags)),
    count(*) filter (where 'promotion' = any(flags)),
    count(*) filter (where 'repeat' = any(flags))
  from public.educator_feedback_attempts
  where kind = 'experience' and started_signed_out
    and created_at >= now() - interval '30 days';
$$;

revoke all on function public.educator_experience_attempt_summary() from public, anon, authenticated;
grant execute on function public.educator_experience_attempt_summary() to service_role;
