create or replace function public.allow_community_guest_open(p_client_key text)
returns boolean language plpgsql set search_path = '' as $$
declare permitted integer;
begin
  delete from public.community_guest_open_limits where window_start < now() - interval '2 hours';
  insert into public.community_guest_open_limits as limits (client_key, window_start, opens)
  values (p_client_key, now(), 1)
  on conflict (client_key) do update
    set window_start = excluded.window_start, opens = 1
    where limits.window_start <= excluded.window_start - interval '1 hour'
  returning opens into permitted;
  return permitted is not null;
end;
$$;
