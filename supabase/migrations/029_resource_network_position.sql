alter table public.community_resources
  add column network_position integer check (network_position between 1 and 9999);
