// La Oficina de Rigel Studio: una oficina por proyecto, con personaje, estado, tareas y bitácora.
// Solo el admin (ADMIN_EMAILS). Entra por /api/admin/crm:
//   GET  ?view=oficina    → oficinas, tareas y bitácora
//   GET  ?view=actividad  → commits (GitHub), deploys (Vercel) y suscriptores, por oficina
//   POST { action: 'oficina_*' | 'tarea_*', ... }
import crypto from 'node:crypto'
import { BillingError, deps } from './billing.js'
import { limiters } from './billingAdmin.js'
import { clientIp, logSafe, send } from './http.js'
import { cleanLinks, cleanText } from './crmAdmin.js'
import { ASSIGNEES, EMBLEM_IDS, STATE_IDS, WING_IDS, oficinaForFolder, parseNotePath, stateLabel } from './oficinaCore.js'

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
    // Volver a la cola del agente (después de revisar o de un fallo).
    if (body.agent_status === '') Object.assign(patch, { agent_status: '', agent_output: '', agent_branch: '', agent_cost_usd: null, agent_at: null })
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

// ── Agente de la compu de Cristhian ──
// Se autentica con OFICINA_AGENT_KEY (cabecera x-oficina-agent), nunca con la sesión del panel.
// Solo ve tareas asignadas a "agente" y solo puede tomarlas y reportar: no edita oficinas ni borra nada.
export const AGENT_HEADER = 'x-oficina-agent'
const AGENT_STATUS_REPORT = new Set(['revisar', 'fallo'])
const BRANCH_RE = /^[A-Za-z0-9._/-]{1,120}$/

function agentKeyOk(req, env) {
  const expected = env.OFICINA_AGENT_KEY || ''
  const raw = req.headers && req.headers[AGENT_HEADER]
  const given = typeof raw === 'string' ? raw : ''
  if (expected.length < 32 || !given) return false
  const a = crypto.createHash('sha256').update(given).digest()
  const b = crypto.createHash('sha256').update(expected).digest()
  return crypto.timingSafeEqual(a, b)
}

export const isAgentRequest = req => Boolean(req.headers && req.headers[AGENT_HEADER])

export async function handleAgent(req, res) {
  const env = process.env
  const limiter = req.method === 'GET' ? limiters.read : limiters.write
  if (!limiter(clientIp(req))) return send(res, 429, { error: 'Demasiadas consultas, esperá un minuto' })
  if (!agentKeyOk(req, env) || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return send(res, 404, { error: 'No encontrado' })
  try {
    const store = await deps.createStore(env)
    const now = deps.now().toISOString()
    if (req.method === 'GET') {
      const { oficinas, tasks } = await store.oficinaList()
      const queue = tasks
        .filter(t => !t.done && t.assignee === 'agente' && t.agent_status === '')
        .reverse() // la más vieja primero
        .map(t => {
          const o = oficinas.find(x => x.slug === t.oficina_slug) || {}
          return {
            id: t.id, text: t.text,
            oficina: { slug: o.slug, name: o.name, char_name: o.char_name, char_role: o.char_role, agent_role: o.agent_role, next_step: o.next_step, notes: o.notes, repo: o.repo },
          }
        })
      return send(res, 200, { tasks: queue })
    }
    if (req.method !== 'POST') return send(res, 404, { error: 'No encontrado' })
    const body = req.body
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail('Pedido inválido')
    if (body.action === 'notas_lista' || body.action === 'notas_subir') return send(res, 200, await syncNotes(store, body, now))
    const t = await store.oficinaGetTask(idOf(body.id))
    if (!t || t.done || t.assignee !== 'agente') fail('Tarea inexistente o no es del agente')

    if (body.action === 'agente_tomar') {
      if (t.agent_status !== '') return send(res, 409, { error: 'La tarea ya la tomó otro agente' })
      const branch = body.branch === undefined || body.branch === '' ? '' : (typeof body.branch === 'string' && BRANCH_RE.test(body.branch) ? body.branch : fail('Rama inválida'))
      await store.oficinaUpdateTask(t.id, { agent_status: 'trabajando', agent_branch: branch, agent_at: now, agent_output: '' })
      await store.oficinaInsertLog({ oficina_slug: t.oficina_slug, kind: 'agente', text: `El agente empezó: ${t.text}`.slice(0, 600) })
      return send(res, 200, { ok: true })
    }
    if (body.action === 'agente_reporte') {
      if (t.agent_status !== 'trabajando') return send(res, 409, { error: 'La tarea no estaba en curso' })
      const status = typeof body.status === 'string' && AGENT_STATUS_REPORT.has(body.status) ? body.status : fail('Estado inválido')
      const cost = body.cost_usd === undefined || body.cost_usd === null ? null : Number(body.cost_usd)
      if (cost !== null && !(Number.isFinite(cost) && cost >= 0 && cost < 10000)) fail('Costo inválido')
      await store.oficinaUpdateTask(t.id, {
        agent_status: status,
        agent_output: cleanText(body.output, 6000, 'El resultado', { multiline: true }),
        agent_cost_usd: cost === null ? null : Math.round(cost * 10000) / 10000,
        agent_at: now,
      })
      await store.oficinaInsertLog({
        oficina_slug: t.oficina_slug, kind: 'agente',
        text: `${status === 'revisar' ? 'El agente terminó (para revisar)' : 'El agente no pudo'}: ${t.text}`.slice(0, 600),
      })
      return send(res, 200, { ok: true })
    }
    fail('Acción inválida')
  } catch (error) {
    if (error instanceof BillingError) return send(res, error.status, { error: error.message })
    deps.log.error('[oficina-agente] error:', logSafe(error.message, 200))
    return send(res, 502, { error: 'No se pudo completar' })
  }
}

// ── Notas de Obsidian: el sincronizador de la compu manda la lista y después solo lo que cambió ──
const HASH_RE = /^[a-f0-9]{16,64}$/
const MAX_LIST = 5000
const MAX_BATCH = 40

async function syncNotes(store, body, now) {
  const vault = cleanText(body.vault, 100, 'El nombre del vault', { required: true })
  if (!Array.isArray(body.notes)) fail('Faltan las notas')
  if (body.action === 'notas_lista') {
    if (body.notes.length > MAX_LIST) fail(`Máximo ${MAX_LIST} notas`)
    const incoming = new Map()
    for (const n of body.notes) {
      if (!n || !parseNotePath(n.path) || typeof n.hash !== 'string' || !HASH_RE.test(n.hash)) fail('Nota inválida en la lista')
      incoming.set(n.path, n.hash)
    }
    const current = await store.oficinaNoteHashes()
    // Una lista vacía borraría todo: solo se acepta si el sincronizador lo pide explícitamente.
    if (incoming.size === 0 && current.length > 0 && body.vaciar !== true) fail('La lista llegó vacía: no borro nada')
    const gone = current.filter(c => !incoming.has(c.path)).map(c => c.path)
    if (gone.length) await store.oficinaNotesDelete(gone)
    const known = new Map(current.map(c => [c.path, c.hash]))
    const need = [...incoming].filter(([p, h]) => known.get(p) !== h).map(([p]) => p)
    return { ok: true, need, deleted: gone.length }
  }
  if (body.notes.length > MAX_BATCH) fail(`Máximo ${MAX_BATCH} notas por envío`)
  const { oficinas } = await store.oficinaList()
  const rows = []
  const sinOficina = new Set()
  for (const n of body.notes) {
    const parsed = n && parseNotePath(n.path)
    if (!parsed || typeof n.hash !== 'string' || !HASH_RE.test(n.hash)) fail('Nota inválida')
    const o = oficinaForFolder(parsed.folder, oficinas)
    if (!o) { sinOficina.add(parsed.folder); continue }
    const content = typeof n.content === 'string' ? n.content : ''
    if (content.length > 200000) fail(`La nota ${n.path} es demasiado larga`)
    const mtime = typeof n.mtime === 'string' && !Number.isNaN(Date.parse(n.mtime)) ? new Date(n.mtime).toISOString() : null
    rows.push({ oficina_slug: o.slug, path: n.path, title: parsed.title.slice(0, 200) || 'Sin título', content, hash: n.hash, vault, mtime, synced_at: now })
  }
  if (rows.length) await store.oficinaNotesUpsert(rows)
  return { ok: true, saved: rows.length, sin_oficina: [...sinOficina] }
}
