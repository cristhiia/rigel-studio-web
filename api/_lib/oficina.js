// La Oficina de Rigel Studio: una oficina por proyecto, con personaje, estado, tareas y bitácora.
// Solo el admin (ADMIN_EMAILS). Entra por /api/admin/crm:
//   GET  ?view=oficina    → oficinas, tareas y bitácora
//   GET  ?view=actividad  → commits (GitHub), deploys (Vercel) y suscriptores, por oficina
//   POST { action: 'oficina_*' | 'tarea_*', ... }
import { BillingError } from './billing.js'
import { cleanLinks, cleanText } from './crmAdmin.js'
import { ASSIGNEES, EMBLEM_IDS, STATE_IDS, WING_IDS, stateLabel } from './oficinaCore.js'

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,39}$/
const REPO_RE = /^[A-Za-z0-9_.-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/
const VERCEL_RE = /^[a-z0-9][a-z0-9-]{0,99}$/
const fail = message => { throw new BillingError(400, message) }

function slugOf(raw, label = 'Oficina') {
  if (typeof raw !== 'string' || !SLUG_RE.test(raw)) fail(`${label} inválida`)
  return raw
}
function idOf(raw) {
  const n = typeof raw === 'string' && /^\d{1,12}$/.test(raw) ? Number(raw) : raw
  if (!Number.isSafeInteger(n) || n < 1) fail('Identificador inválido')
  return n
}
function pick(raw, set, label, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback
  if (typeof raw !== 'string' || !set.has(raw)) fail(`${label} inválido`)
  return raw
}
function optional(raw, re, label) {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw !== 'string' || !re.test(raw.trim())) fail(`${label} inválido`)
  return raw.trim()
}
const bool = v => v === true

export function parseOficina(body) {
  const sort = body.sort_order === undefined || body.sort_order === null || body.sort_order === '' ? 100 : Number(body.sort_order)
  if (!Number.isInteger(sort) || sort < 0 || sort > 10000) fail('Orden inválido')
  return {
    slug: slugOf(body.slug, 'El identificador'),
    name: cleanText(body.name, 60, 'Nombre', { required: true }),
    wing: pick(body.wing, WING_IDS, 'Ala', 'idea'),
    char_name: cleanText(body.char_name, 40, 'Nombre del personaje'),
    char_role: cleanText(body.char_role, 80, 'Qué hace el personaje'),
    emblem: pick(body.emblem, EMBLEM_IDS, 'Emblema', 'estrella'),
    state: pick(body.state, STATE_IDS, 'Estado', 'idea'),
    pinned: bool(body.pinned),
    next_step: cleanText(body.next_step, 300, 'Próximo paso'),
    notes: cleanText(body.notes, 4000, 'Notas', { multiline: true }),
    repo: optional(body.repo, REPO_RE, 'Repositorio (usuario/repo)'),
    vercel_project: optional(body.vercel_project, VERCEL_RE, 'Proyecto de Vercel'),
    product_slug: optional(body.product_slug, SLUG_RE, 'Producto del CRM'),
    links: cleanLinks(body.links),
    agent_role: cleanText(body.agent_role, 300, 'Rol del agente', { multiline: true }),
    sort_order: sort,
  }
}

async function requireOficina(store, slug) {
  const o = await store.oficinaGet(slug)
  if (!o) fail('Esa oficina no existe')
  return o
}

export const OFICINA_ACTIONS = {
  // Crea o edita una oficina. Si cambia el estado queda en la bitácora.
  async oficina_save(ctx, body) {
    const row = parseOficina(body)
    const prev = await ctx.store.oficinaGet(row.slug)
    const now = ctx.now.toISOString()
    const stateChanged = !prev || prev.state !== row.state
    await ctx.store.oficinaUpsert({ ...row, updated_at: now, ...(stateChanged ? { state_since: now } : {}) })
    if (!prev) await ctx.store.oficinaInsertLog({ oficina_slug: row.slug, kind: 'nota', text: 'Se abrió la oficina' })
    else if (stateChanged) {
      await ctx.store.oficinaInsertLog({ oficina_slug: row.slug, kind: 'estado', text: `${stateLabel(prev.state)} → ${stateLabel(row.state)}` })
    }
    return { ok: true }
  },
  // Cambio rápido de estado (y fijarlo o no) desde la ficha.
  async oficina_state(ctx, body) {
    const o = await requireOficina(ctx.store, slugOf(body.slug))
    const state = pick(body.state, STATE_IDS, 'Estado', o.state)
    const pinned = body.pinned === undefined ? o.pinned : bool(body.pinned)
    const now = ctx.now.toISOString()
    await ctx.store.oficinaUpdate(o.slug, { state, pinned, updated_at: now, ...(state !== o.state ? { state_since: now } : {}) })
    if (state !== o.state) {
      await ctx.store.oficinaInsertLog({ oficina_slug: o.slug, kind: 'estado', text: `${stateLabel(o.state)} → ${stateLabel(state)}` })
    }
    return { ok: true }
  },
  async oficina_note(ctx, body) {
    const o = await requireOficina(ctx.store, slugOf(body.slug))
    await ctx.store.oficinaInsertLog({ oficina_slug: o.slug, kind: 'nota', text: cleanText(body.text, 600, 'La nota', { required: true }) })
    return { ok: true }
  },
  async oficina_log_delete(ctx, body) {
    await ctx.store.oficinaDeleteLog(idOf(body.id))
    return { ok: true }
  },
  async tarea_add(ctx, body) {
    const o = await requireOficina(ctx.store, slugOf(body.slug))
    const id = await ctx.store.oficinaInsertTask({
      oficina_slug: o.slug,
      text: cleanText(body.text, 300, 'La tarea', { required: true }),
      assignee: pick(body.assignee, ASSIGNEES, 'Responsable', 'yo'),
      blocked: bool(body.blocked),
    })
    return { ok: true, id }
  },
  // Marca hecha, bloqueada o cambia de responsable. Terminar una tarea queda en la bitácora.
  async tarea_update(ctx, body) {
    const t = await ctx.store.oficinaGetTask(idOf(body.id))
    if (!t) fail('Tarea inexistente')
    const patch = {}
    if (body.done !== undefined) {
      patch.done = bool(body.done)
      patch.done_at = patch.done ? ctx.now.toISOString() : null
      if (patch.done) patch.blocked = false
    }
    if (body.blocked !== undefined && !patch.done) patch.blocked = bool(body.blocked)
    if (body.assignee !== undefined) patch.assignee = pick(body.assignee, ASSIGNEES, 'Responsable', t.assignee)
    if (body.text !== undefined) patch.text = cleanText(body.text, 300, 'La tarea', { required: true })
    await ctx.store.oficinaUpdateTask(t.id, patch)
    if (patch.done && !t.done) {
      await ctx.store.oficinaInsertLog({ oficina_slug: t.oficina_slug, kind: 'tarea', text: `Hecho: ${t.text}`.slice(0, 600) })
    }
    return { ok: true }
  },
  async tarea_delete(ctx, body) {
    await ctx.store.oficinaDeleteTask(idOf(body.id))
    return { ok: true }
  },
}

// ── Actividad real ──
// Cada fuente es opcional: sin GITHUB_TOKEN solo se leen repos públicos; sin VERCEL_TOKEN no hay deploys.
const FETCH_TIMEOUT_MS = 4000
const CACHE_MS = 5 * 60_000
let cache = null

export function resetActivityCache() { cache = null }

async function getJson(url, headers) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

async function githubCommits(repo, env) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'rigel-studio-oficina' }
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`
  const list = await getJson(`https://api.github.com/repos/${repo}/commits?per_page=5`, headers)
  if (!Array.isArray(list)) return []
  return list.slice(0, 5).map(c => ({
    sha: String(c.sha || '').slice(0, 7),
    message: String(c.commit?.message || '').split('\n')[0].slice(0, 140),
    date: c.commit?.committer?.date || c.commit?.author?.date || null,
    url: typeof c.html_url === 'string' && c.html_url.startsWith('https://github.com/') ? c.html_url : null,
  }))
}

async function vercelDeploys(project, env) {
  const qs = new URLSearchParams({ app: project, limit: '3' })
  if (env.VERCEL_TEAM_ID) qs.set('teamId', env.VERCEL_TEAM_ID)
  const data = await getJson(`https://api.vercel.com/v6/deployments?${qs}`, { Authorization: `Bearer ${env.VERCEL_TOKEN}` })
  return (Array.isArray(data?.deployments) ? data.deployments : []).slice(0, 3).map(d => ({
    state: String(d.state || d.readyState || '').toLowerCase().slice(0, 20),
    target: d.target === 'production' ? 'producción' : 'prueba',
    date: Number.isFinite(d.created) ? new Date(d.created).toISOString() : null,
  }))
}

export async function loadActivity(ctx) {
  const now = ctx.now.getTime()
  if (cache && now - cache.at < CACHE_MS) return cache.data
  const { env, store } = ctx
  const [oficinas, products, counts] = await Promise.all([
    store.oficinaList().then(d => d.oficinas),
    store.crmList().then(d => d.products).catch(() => []),
    store.entitlementCounts().catch(() => ({})),
  ])
  const billingOf = Object.fromEntries(products.map(p => [p.slug, p.billing_slug]))
  const activity = {}
  await Promise.all(oficinas.map(async o => {
    const a = { commits: [], deploys: [], subs: null, missing: [] }
    const jobs = []
    if (o.repo) jobs.push(githubCommits(o.repo, env).then(c => { a.commits = c }).catch(() => {
      a.missing.push(env.GITHUB_TOKEN ? 'GitHub no respondió' : 'Repo privado: falta GITHUB_TOKEN')
    }))
    if (o.vercel_project) {
      if (env.VERCEL_TOKEN) jobs.push(vercelDeploys(o.vercel_project, env).then(d => { a.deploys = d }).catch(() => { a.missing.push('Vercel no respondió') }))
      else a.missing.push('Deploys: falta VERCEL_TOKEN')
    }
    await Promise.all(jobs)
    const billing = o.product_slug ? billingOf[o.product_slug] : null
    if (billing) a.subs = counts[billing] || { active: 0, trial: 0, past_due: 0 }
    activity[o.slug] = a
  }))
  const data = { activity, sources: { github: Boolean(env.GITHUB_TOKEN), vercel: Boolean(env.VERCEL_TOKEN) }, at: ctx.now.toISOString() }
  cache = { at: now, data }
  return data
}
