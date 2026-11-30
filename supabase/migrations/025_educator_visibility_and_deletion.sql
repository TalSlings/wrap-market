-- Manager-only directory moderation. Requires migration 021.
begin;

create or replace function public.admin_set_educator_visibility(p_educator_id uuid,p_visible boolean)
returns void language plpgsql security definer set search_path=''
as $$
declare v_profile public.educator_profiles%rowtype;
begin
  if not public.educator_is_manager(auth.uid()) then raise exception 'אין הרשאת ניהול'; end if;
  if p_visible is null then raise exception 'צריך לבחור מצב תצוגה'; end if;
  select * into v_profile from public.educator_profiles where id=p_educator_id for update;
  if not found then raise exception 'כרטיס המדריכה לא נמצא'; end if;
  if p_visible and v_profile.review_status<>'approved' then
    raise exception 'אפשר להציג במאגר רק כרטיס שאושר';
  end if;

  -- Preserve active/paused when toggling visibility. Older cards marked
  -- "hidden" had no separate availability state and reopen as active.
  update public.educator_profiles set published=p_visible,
    status=case when p_visible and status='hidden' then 'active' else status end,
    updated_at=now() where id=p_educator_id;
end
$$;
revoke all on function public.admin_set_educator_visibility(uuid,boolean) from public,anon;
grant execute on function public.admin_set_educator_visibility(uuid,boolean) to authenticated;

create or replace function public.admin_delete_educator_profile(p_educator_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if not public.educator_is_manager(auth.uid()) then raise exception 'אין הרשאת ניהול'; end if;
  -- Dependent directory records (areas, gallery rows and claim code) cascade.
  -- The linked account, marketplace records and media files are not deleted.
  delete from public.educator_profiles where id=p_educator_id;
  if not found then raise exception 'כרטיס המדריכה לא נמצא'; end if;
end
$$;
revoke all on function public.admin_delete_educator_profile(uuid) from public,anon;
grant execute on function public.admin_delete_educator_profile(uuid) to authenticated;

commit;

select to_regprocedure('public.admin_set_educator_visibility(uuid,boolean)') is not null as visibility_ready,
       to_regprocedure('public.admin_delete_educator_profile(uuid)') is not null as deletion_ready;
