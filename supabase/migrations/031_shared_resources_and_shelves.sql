alter table public.community_resources
  add column display_profile_ids uuid[] not null default '{}';

update public.community_resources
set editor_ids = case when owner_id is not null and not owner_id = any(editor_ids)
                      then array_append(editor_ids, owner_id) else editor_ids end,
    display_profile_ids = case when profile_id is null then '{}'::uuid[] else array[profile_id] end;

create index community_resources_display_profiles_idx on public.community_resources using gin(display_profile_ids);

create function public.get_educator_shelf_link(p_educator_id uuid default null, p_seller_id uuid default null)
returns table(educator_id uuid, seller_id uuid)
language sql stable security definer set search_path = '' as $$
  select e.id, s.public_seller_id
  from public.educator_profiles e
  join public.public_seller_profiles s on s.user_id = e.owner_id
  where e.published and e.status in ('active', 'paused')
    and ((p_educator_id is not null and p_seller_id is null and e.id = p_educator_id)
      or (p_seller_id is not null and p_educator_id is null and s.public_seller_id = p_seller_id));
$$;
revoke all on function public.get_educator_shelf_link(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_educator_shelf_link(uuid, uuid) to anon, authenticated, service_role;
