-- ══════════════════════════════════════════════════════════════════════════
-- La Oficina de Rigel Studio (/oficina y /admin → Oficina): una oficina por
-- proyecto, con su personaje, su estado, tareas y bitácora. Solo la toca el
-- servidor (service role): RLS activado y sin permisos para anon / authenticated.
-- ══════════════════════════════════════════════════════════════════════════
create table if not exists public.crm_oficinas (
  slug            text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name            text not null check (char_length(name) between 1 and 60),
  wing            text not null default 'idea' check (wing in ('producto', 'cliente', 'interno', 'idea')),
  char_name       text not null default '' check (char_length(char_name) <= 40),
  char_role       text not null default '' check (char_length(char_role) <= 80),
  emblem          text not null default 'estrella' check (emblem ~ '^[a-z]{2,20}$'),
  state           text not null default 'idea' check (state in ('idea', 'desarrollo', 'trabado', 'pausa', 'lanzado', 'archivado')),
  pinned          boolean not null default false,
  next_step       text not null default '' check (char_length(next_step) <= 300),
  notes           text not null default '' check (char_length(notes) <= 4000),
  repo            text check (repo is null or repo ~ '^[A-Za-z0-9_.-]{1,39}/[A-Za-z0-9_.-]{1,100}$'),
  vercel_project  text check (vercel_project is null or vercel_project ~ '^[a-z0-9][a-z0-9-]{0,99}$'),
  product_slug    text check (product_slug is null or product_slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  links           text not null default '' check (char_length(links) <= 2000),
  agent_role      text not null default '' check (char_length(agent_role) <= 300),
  sort_order      int not null default 100,
  state_since     timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.crm_oficina_tasks (
  id            bigint generated always as identity primary key,
  oficina_slug  text not null references public.crm_oficinas (slug) on delete cascade on update cascade,
  text          text not null check (char_length(text) between 1 and 300),
  assignee      text not null default 'yo' check (assignee in ('yo', 'juli', 'agente')),
  blocked       boolean not null default false,
  done          boolean not null default false,
  created_at    timestamptz not null default now(),
  done_at       timestamptz
);
create index if not exists crm_oficina_tasks_idx on public.crm_oficina_tasks (oficina_slug, done, created_at desc);

create table if not exists public.crm_oficina_log (
  id            bigint generated always as identity primary key,
  oficina_slug  text not null references public.crm_oficinas (slug) on delete cascade on update cascade,
  kind          text not null default 'nota' check (kind in ('nota', 'estado', 'tarea')),
  text          text not null check (char_length(text) between 1 and 600),
  at            timestamptz not null default now()
);
create index if not exists crm_oficina_log_idx on public.crm_oficina_log (oficina_slug, at desc);

alter table public.crm_oficinas enable row level security;
alter table public.crm_oficina_tasks enable row level security;
alter table public.crm_oficina_log enable row level security;
revoke all on public.crm_oficinas, public.crm_oficina_tasks, public.crm_oficina_log from anon, authenticated;

-- Oficinas iniciales (no pisa lo que ya exista).
insert into public.crm_oficinas (slug, name, wing, char_name, char_role, emblem, state, next_step, repo, product_slug, links, sort_order) values
 ('keelwise', 'Keelwise', 'producto', 'La Capitana', 'Navega las finanzas de cada usuario', 'ancla', 'desarrollo', 'Compilar el APK con la sincronización en la nube y probarlo en el celular y la compu', 'cristhiia/keelwise', 'keelwise', 'Landing | https://rigelstudio.com.ar/keelwise', 10),
 ('kioscopro', 'KioscoPro', 'producto', 'El Kiosquero', 'Atiende las 24 horas y no pierde un peso', 'caja', 'lanzado', 'Definir el precio y conseguir el primer kiosco con Juli', null, 'kioscopro', 'Demo | https://rigelstudio.com.ar/demos/kioscopro/', 20),
 ('gestionpro', 'GestiónPro', 'producto', 'La Secretaria', 'Agenda turnos y cobra sin olvidarse', 'cuaderno', 'lanzado', 'Definir el precio (mensual o pago único) y cerrar el primer profesional', null, 'gestionpro', 'Demo | https://rigelstudio.com.ar/demos/gestionpro/', 30),
 ('trama', 'Trama', 'producto', 'La Investigadora', 'Encuentra patrones en las entrevistas', 'lupa', 'lanzado', 'Juntar lo que opina Sol Romero de la versión web', null, null, '', 40),
 ('forza', 'Forza', 'cliente', 'El Medias', 'Cuenta pares, pedidos y caja', 'media', 'idea', 'Mostrarle la propuesta al dueño y cerrar el precio', null, 'forza', '', 50),
 ('arakneas', 'ARAKNEAS', 'cliente', 'La Tejedora', 'Teje la tienda pieza por pieza', 'arana', 'desarrollo', 'Tienda en Next.js con el maniquí 3D y los admins de Trinidad y su hermana', 'cristhiia/arakneas-web', null, '', 60),
 ('motion', 'Motion', 'cliente', 'La Kinesióloga', 'Ordena turnos sin parecer una carta de bar', 'reloj', 'desarrollo', 'Reserva por día, después servicio y profesional; super admin para agendar', null, null, '', 70),
 ('capritas', 'Fútbol Planner', 'cliente', 'La DT', 'Arma la táctica de Capritas FC', 'pelota', 'pausa', 'Retomar la demo con Capritas FC', null, null, '', 80),
 ('campos-labb', 'Chatbot Campos Labb', 'cliente', 'El Revelador', 'Contesta el WhatsApp del laboratorio', 'camara', 'pausa', 'Presentarle los costos al jefe', null, null, '', 90),
 ('panel', 'Panel Rigel', 'interno', 'El Contador', 'Lleva cobros, suscriptores y consultas', 'engranaje', 'lanzado', 'Avisar por mail cuando Juli deja una consulta', 'cristhiia/rigel-studio-web', null, 'Panel | https://rigelstudio.com.ar/admin', 100),
 ('web-rigel', 'Web Rigel Studio', 'interno', 'El Arquitecto', 'Diseña la casa del estudio', 'compas', 'desarrollo', 'Resolver la sección "Regla cero" del rediseño', null, null, 'Web | https://rigelstudio.com.ar', 110),
 ('prospeccion', 'Prospección', 'interno', 'Juli', 'Sale a buscar clientes en frío', 'megafono', 'desarrollo', 'Primeras prácticas y primeros mensajes a kioscos', null, null, '', 120),
 ('la-consola', 'La Consola', 'interno', 'La Editora', 'Genera contenido; vos elegís', 'pantalla', 'pausa', 'Decidir si se suma al generador de publicidad del panel', null, null, '', 130),
 ('paperclip', 'Paperclip', 'interno', 'Orión', 'Coordina las seis constelaciones', 'orbita', 'pausa', 'Decidir qué agentes se mudan a esta oficina', null, null, '', 140),
 ('observatorio', 'El Observatorio', 'interno', 'La Navegante', 'Guarda lo que sobrevive al debate', 'telescopio', 'lanzado', 'Volcar la identidad y el avance de cada producto', null, null, '', 150),
 ('process-zero', 'Process Zero', 'idea', 'El Virus', 'Corre, muere y vuelve como fantasma', 'virus', 'pausa', 'Recibir los diseños 3D del artista', 'cristhiia/process-zero', null, '', 160),
 ('fractal', 'Fractal', 'idea', 'La Productora', 'Abre un portal por cada noche', 'prisma', 'idea', 'Cerrar la estética y definir qué entra en la V1', null, null, '', 170),
 ('me-lo-contaron', 'Me lo contaron', 'idea', 'El Narrador', 'Cuenta historias de un minuto', 'microfono', 'desarrollo', 'Terminar el video largo de "La carta sin remitente"', null, null, '', 180),
 ('clipops', 'ClipOps', 'idea', 'El Clipper', 'Corta lo mejor de cada stream', 'tijera', 'pausa', 'Correr el prompt de ClipOps en Claude Code', null, null, '', 190),
 ('videos-ia', 'Videos IA de saludos', 'idea', 'La Saludadora', 'Hace el video de cumpleaños con tu cara', 'claqueta', 'idea', 'Armar las primeras plantillas con tu mamá', null, null, '', 200),
 ('creadoras', 'Monetización creadoras', 'idea', 'La Socia', 'Cobra en dólares y cuida la privacidad', 'candado', 'idea', 'Definir la estructura de cobros', null, null, '', 210)
on conflict (slug) do nothing;

insert into public.crm_oficina_log (oficina_slug, kind, text)
select slug, 'nota', 'Se abrió la oficina' from public.crm_oficinas
where not exists (select 1 from public.crm_oficina_log l where l.oficina_slug = crm_oficinas.slug);

-- ── Agentes (migración oficina_agentes) ──
-- Tareas asignadas a "agente": el agente de la compu de Cristhian las toma, trabaja en una rama
-- y deja el resultado para revisar. Nunca sube nada solo.
alter table public.crm_oficina_tasks
  add column if not exists agent_status text not null default '' check (agent_status in ('', 'trabajando', 'revisar', 'fallo')),
  add column if not exists agent_output text not null default '' check (char_length(agent_output) <= 6000),
  add column if not exists agent_branch text not null default '' check (char_length(agent_branch) <= 120),
  add column if not exists agent_cost_usd numeric(8,4),
  add column if not exists agent_at timestamptz;
create index if not exists crm_oficina_tasks_agent_idx on public.crm_oficina_tasks (assignee, agent_status) where not done;
alter table public.crm_oficina_log drop constraint if exists crm_oficina_log_kind_check;
alter table public.crm_oficina_log add constraint crm_oficina_log_kind_check check (kind in ('nota', 'estado', 'tarea', 'agente'));

-- ── Notas de Obsidian (migración oficina_notas) ──
-- Copia de las notas del vault, una carpeta por proyecto (Proyectos/<oficina>/...). La sube el
-- sincronizador de la compu de Cristhian con la clave de la oficina; la lee solo el admin.
create table if not exists public.crm_oficina_notes (
  id            bigint generated always as identity primary key,
  oficina_slug  text not null references public.crm_oficinas (slug) on delete cascade on update cascade,
  path          text not null unique check (char_length(path) between 1 and 400),
  title         text not null check (char_length(title) between 1 and 200),
  content       text not null default '' check (char_length(content) <= 200000),
  hash          text not null check (hash ~ '^[a-f0-9]{16,64}$'),
  vault         text not null default '' check (char_length(vault) <= 100),
  mtime         timestamptz,
  synced_at     timestamptz not null default now()
);
create index if not exists crm_oficina_notes_slug_idx on public.crm_oficina_notes (oficina_slug, title);
alter table public.crm_oficina_notes enable row level security;
revoke all on public.crm_oficina_notes from anon, authenticated;
