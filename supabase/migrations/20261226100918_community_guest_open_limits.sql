create table public.community_guest_open_limits (
  client_key text primary key,
  window_start timestamptz not null,
  opens integer not null
);
alter table public.community_guest_open_limits enable row level security;
revoke all on public.community_guest_open_limits from public, anon, authenticated;
grant select, insert, update, delete on public.community_guest_open_limits to service_role;

create function public.allow_community_guest_open(p_client_key text)
returns boolean language plpgsql set search_path = '' as $$
declare permitted integer;
begin
  delete from public.community_guest_open_limits where window_start < now() - interval '2 hours';
  insert into public.community_guest_open_limits as limits (client_key, window_start, opens)
  values (p_client_key, date_trunc('hour', now()), 1)
  on conflict (client_key) do update
    set window_start = excluded.window_start,
        opens = case when limits.window_start < excluded.window_start then 1 else limits.opens + 1 end
    where limits.window_start < excluded.window_start or limits.opens < 12
  returning opens into permitted;
  return permitted is not null;
end;
$$;
revoke all on function public.allow_community_guest_open(text) from public, anon, authenticated;
grant execute on function public.allow_community_guest_open(text) to service_role;
