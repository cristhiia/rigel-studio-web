-- ══════════════════════════════════════════════════════════════════════════
-- Consultas de la vendedora al administrador (/admin → Consultas): quedan
-- registradas con su respuesta. Solo las toca el servidor (service role):
-- RLS activado y sin permisos para anon / authenticated.
-- ══════════════════════════════════════════════════════════════════════════
create table if not exists public.crm_consultas (
  id            bigint generated always as identity primary key,
  author_email  text not null check (char_length(author_email) between 3 and 254),
  author_name   text not null default '' check (char_length(author_name) <= 80),
  product_slug  text check (product_slug is null or product_slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  question      text not null check (char_length(question) between 1 and 2000),
  answer        text not null default '' check (char_length(answer) <= 4000),
  status        text not null default 'abierta' check (status in ('abierta', 'respondida', 'cerrada')),
  created_at    timestamptz not null default now(),
  answered_at   timestamptz,
  closed_at     timestamptz
);
create index if not exists crm_consultas_author_idx on public.crm_consultas (author_email, created_at desc);
create index if not exists crm_consultas_status_idx on public.crm_consultas (status, created_at desc);
alter table public.crm_consultas enable row level security;
revoke all on public.crm_consultas from anon, authenticated;
