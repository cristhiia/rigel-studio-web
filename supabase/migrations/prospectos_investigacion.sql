-- Investigación por negocio: lo que se vio y el primer mensaje escrito para ese negocio.
alter table public.crm_prospects
  add column if not exists research text not null default '' check (char_length(research) <= 600),
  add column if not exists custom_message text not null default '' check (char_length(custom_message) <= 700);
