alter table public.community_resources
  add column deleted_at timestamptz,
  add column created_by uuid references auth.users on delete set null;

update public.community_resources r
set created_by = coalesce(
  (select u.id from public.community_resource_history h
   join auth.users u on u.id::text = h.snapshot->>'owner_id'
   where h.source = 'community_resources' and h.snapshot->>'id' = r.id::text
   order by h.id limit 1),
  r.owner_id
);
