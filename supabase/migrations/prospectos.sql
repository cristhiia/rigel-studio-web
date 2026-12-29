-- Prospectos del panel /admin. Solo el servidor (service role) lee y escribe.
create table if not exists public.crm_prospects (
  id                bigint generated always as identity primary key,
  product_slug      text not null check (product_slug in ('kioscopro', 'gestionpro', 'keelwise', 'rigel')),
  name              text not null check (char_length(name) between 1 and 80),
  contact_name      text not null default '' check (char_length(contact_name) <= 60),
  phone             text unique check (phone ~ '^549[1-9][0-9]{9}$'),
  email             text unique check (char_length(email) <= 120),
  instagram         text unique check (instagram ~ '^[a-z0-9._]{2,30}$'),
  note              text not null default '' check (char_length(note) <= 300),
  stage             text not null default 'nuevo'
                    check (stage in ('nuevo', 'contactado', 'conversando', 'beta', 'cliente', 'descartado', 'baja')),
  followups         integer not null default 0 check (followups between 0 and 20),
  first_contact_at  timestamptz,
  last_contact_at   timestamptz,
  replied_at        timestamptz,
  next_follow_up    date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (coalesce(phone, email, instagram) is not null)
);
alter table public.crm_prospects enable row level security;
revoke all on public.crm_prospects from anon, authenticated;

create table if not exists public.crm_beta_links (
  product_slug  text primary key check (product_slug in ('kioscopro', 'gestionpro', 'keelwise', 'rigel')),
  url           text not null default '' check (char_length(url) <= 310)
);
alter table public.crm_beta_links enable row level security;
revoke all on public.crm_beta_links from anon, authenticated;
