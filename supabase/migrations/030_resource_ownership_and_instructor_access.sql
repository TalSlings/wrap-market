create function public.resource_educator_accounts()
returns table (owner_id uuid, full_name text)
language sql stable security definer set search_path = '' as $$
  select u.id, coalesce(nullif(p.full_name, ''), nullif(up.display_name, ''), 'מדריכה ללא כרטיס · ' || left(u.id::text, 8))
  from auth.users u
  left join public.educator_profiles p on p.owner_id = u.id
  left join public.user_profiles up on up.user_id = u.id
  where p.review_status = 'approved'
    or public.educator_is_manager(u.id)
    or exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = u.id and r.key = 'instructor'
    );
$$;

create function public.grant_cardless_instructor(p_manager uuid, p_account text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not public.educator_is_manager(p_manager) then return false; end if;
  select id into target from auth.users
  where id::text = lower(trim(p_account)) or lower(email) = lower(trim(p_account));
  if target is null then return false; end if;

  insert into public.user_roles(user_id, role_id, granted_by)
  select target, r.id, p_manager from public.roles r where r.key = 'instructor'
  on conflict do nothing;

  return exists (
    select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
    where ur.user_id = target and r.key = 'instructor'
  );
end;
$$;

revoke all on function public.resource_educator_accounts() from public, anon, authenticated;
revoke all on function public.grant_cardless_instructor(uuid, text) from public, anon, authenticated;
grant execute on function public.resource_educator_accounts() to service_role;
grant execute on function public.grant_cardless_instructor(uuid, text) to service_role;
