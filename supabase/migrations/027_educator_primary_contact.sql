alter table public.educator_profiles
  add column primary_contact text not null default 'whatsapp'
    check (primary_contact in ('whatsapp', 'website', 'instagram', 'facebook', 'tiktok', 'other')),
  add column tiktok_url text;
