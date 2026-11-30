create table public.dashboard_senior_managers (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.dashboard_senior_managers enable row level security;
revoke all on public.dashboard_senior_managers from anon, authenticated;
insert into public.dashboard_senior_managers(user_id)
select owner_id from public.educator_profiles
where id = 'ced7d0c2-df49-4e77-a1af-4aa798cca3d3' and owner_id is not null
  and public.educator_is_manager(owner_id);

create function public.can_manage_market_colors()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.educator_is_manager(auth.uid()) and exists (
    select 1 from public.dashboard_senior_managers where user_id = auth.uid()
  );
$$;
revoke all on function public.can_manage_market_colors() from public, anon;
grant execute on function public.can_manage_market_colors() to authenticated;
alter policy admins_all_colors on public.colors
  using (public.can_manage_market_colors()) with check (public.can_manage_market_colors());

create table public.dashboard_educator_activity (
  id uuid primary key default gen_random_uuid(),
  educator_id uuid not null,
  educator_name text not null,
  kind text not null check (kind in ('submitted', 'linked')),
  created_at timestamptz not null default now()
);
create index on public.dashboard_educator_activity(created_at desc);

create table public.dashboard_activity_reads (
  activity_id uuid references public.dashboard_educator_activity on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key(activity_id, user_id)
);

alter table public.dashboard_educator_activity enable row level security;
alter table public.dashboard_activity_reads enable row level security;
revoke all on public.dashboard_educator_activity, public.dashboard_activity_reads from anon, authenticated;
grant select on public.dashboard_educator_activity to authenticated;
grant select, insert on public.dashboard_activity_reads to authenticated;

create policy dashboard_activity_manager_read on public.dashboard_educator_activity
for select to authenticated using (public.educator_is_manager());
create policy dashboard_activity_receipt_read on public.dashboard_activity_reads
for select to authenticated using (user_id = (select auth.uid()) and public.educator_is_manager());
create policy dashboard_activity_receipt_insert on public.dashboard_activity_reads
for insert to authenticated with check (user_id = (select auth.uid()) and public.educator_is_manager());

create function public.record_dashboard_educator_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.review_status = 'submitted' and (tg_op = 'INSERT' or old.review_status is distinct from new.review_status) then
    insert into public.dashboard_educator_activity(educator_id, educator_name, kind)
    values (new.id, new.full_name, 'submitted');
  end if;
  if tg_op = 'UPDATE' and new.owner_id is not null and old.owner_id is distinct from new.owner_id then
    insert into public.dashboard_educator_activity(educator_id, educator_name, kind)
    values (new.id, new.full_name, 'linked');
  end if;
  return new;
end;
$$;
revoke all on function public.record_dashboard_educator_activity() from public, anon, authenticated;
create trigger dashboard_educator_activity
after insert or update of owner_id, review_status on public.educator_profiles
for each row execute function public.record_dashboard_educator_activity();

insert into public.dashboard_educator_activity(educator_id, educator_name, kind)
select id, full_name, 'submitted' from public.educator_profiles where review_status = 'submitted';
