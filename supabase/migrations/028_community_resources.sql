create table public.community_resources (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('whatsapp', 'second-hand')),
  title text not null check (length(title) between 1 and 120),
  description text not null check (length(description) <= 2500),
  destination text not null,
  image_url text,
  network text,
  owner_id uuid references auth.users on delete set null,
  profile_id uuid references public.educator_profiles on delete set null,
  editor_ids uuid[] not null default '{}',
  community boolean not null default false check (not community or kind = 'second-hand'),
  hidden boolean not null default false,
  pending boolean not null default true,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  editor_id uuid references auth.users on delete set null
);

create table public.community_resource_notes (
  key text primary key check (key in ('second-hand', 'announcement')),
  body text not null check (length(body) <= 6000),
  pending boolean not null default false,
  version integer not null default 1,
  editor_id uuid references auth.users on delete set null
);

create table public.community_resource_history (
  id bigint generated always as identity primary key,
  source text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create table public.community_resource_open_limits (
  user_id uuid primary key references auth.users on delete cascade,
  window_start timestamptz not null,
  opens integer not null
);

alter table public.community_resources enable row level security;
alter table public.community_resource_notes enable row level security;
alter table public.community_resource_history enable row level security;
alter table public.community_resource_open_limits enable row level security;
revoke all on public.community_resources, public.community_resource_notes,
  public.community_resource_history, public.community_resource_open_limits from anon, authenticated;
grant select, insert, update on public.community_resources, public.community_resource_notes to service_role;
grant select, insert on public.community_resource_history to service_role;
grant select, insert, update, delete on public.community_resource_open_limits to service_role;

create function public.record_community_resource_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.version <> old.version then
    insert into public.community_resource_history(source, snapshot) values (tg_table_name, to_jsonb(old));
  end if;
  return new;
end;
$$;
revoke all on function public.record_community_resource_edit() from public, anon, authenticated;
create trigger community_resources_history before update on public.community_resources
  for each row execute function public.record_community_resource_edit();
create trigger community_resource_notes_history before update on public.community_resource_notes
  for each row execute function public.record_community_resource_edit();

create function public.allow_community_resource_open(p_user_id uuid)
returns boolean language plpgsql set search_path = '' as $$
declare permitted integer;
begin
  insert into public.community_resource_open_limits as limits (user_id, window_start, opens)
  values (p_user_id, date_trunc('hour', now()), 1)
  on conflict (user_id) do update
    set window_start = excluded.window_start,
        opens = case when limits.window_start < excluded.window_start then 1 else limits.opens + 1 end
    where limits.window_start < excluded.window_start or limits.opens < 30
  returning opens into permitted;
  return permitted is not null;
end;
$$;
revoke all on function public.allow_community_resource_open(uuid) from public, anon, authenticated;
grant execute on function public.allow_community_resource_open(uuid) to service_role;

insert into public.community_resource_notes(key, body) values
  ('second-hand', 'במרקטפלייס של פייסבוק כדאי לחפש גם לפי שם הדגם וגם לפי סוג המנשא. שווה לחפש גם באתרי יד שנייה כלליים כמו יד2, ולנסות כמה איותים של שם המותג.'),
  ('announcement', 'חדש בקשרים: אפשר להוסיף קבוצות וואטסאפ ומשאבים לקניית מנשאים יד שנייה בלשונית קבוצות ומשאבים.');
