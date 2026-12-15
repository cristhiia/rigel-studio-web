// La Oficina de Rigel Studio — lógica pura compartida por el servidor y la página.
// Sin red ni base: se testea con vitest (tests/oficina.test.js).

export const STATES = [
  { id: 'idea', label: 'Idea', hint: 'Dibujada en el plano, sin construir' },
  { id: 'desarrollo', label: 'En desarrollo', hint: 'Luz prendida, alguien trabajando' },
  { id: 'trabado', label: 'Trabado', hint: 'Algo bloquea el avance' },
  { id: 'pausa', label: 'En pausa', hint: 'Luz baja, el personaje duerme' },
  { id: 'lanzado', label: 'Lanzado', hint: 'Puerta abierta, en la calle' },
  { id: 'archivado', label: 'Archivado', hint: 'Cajas cerradas' },
]
export const STATE_IDS = new Set(STATES.map(s => s.id))
export const stateLabel = id => (STATES.find(s => s.id === id) || STATES[0]).label

export const WINGS = [
  { id: 'producto', label: 'Productos' },
  { id: 'cliente', label: 'Clientes' },
  { id: 'interno', label: 'Taller interno' },
  { id: 'idea', label: 'Proyectos propios' },
]
export const WING_IDS = new Set(WINGS.map(w => w.id))

// Emblemas que sabe dibujar la página (el personaje lleva uno).
export const EMBLEMS = [
  'ancla', 'caja', 'cuaderno', 'lupa', 'media', 'arana', 'reloj', 'pelota', 'camara', 'engranaje', 'compas',
  'megafono', 'pantalla', 'orbita', 'telescopio', 'virus', 'prisma', 'microfono', 'tijera', 'claqueta', 'candado', 'estrella',
]
export const EMBLEM_IDS = new Set(EMBLEMS)
export const ASSIGNEES = new Set(['yo', 'juli', 'agente'])

const DAY = 86_400_000
// Sin movimiento en este tiempo, una oficina en desarrollo se duerme.
export const SLEEP_DAYS = 21
// Con trabajo real (commit o tarea hecha) en este tiempo, una oficina en pausa o idea se despierta.
export const WAKE_DAYS = 3

const ts = iso => {
  const t = iso ? new Date(iso).getTime() : NaN
  return Number.isFinite(t) ? t : 0
}
export const daysSince = (iso, now) => (ts(iso) ? Math.floor((now.getTime() - ts(iso)) / DAY) : null)

/**
 * Último movimiento de una oficina: commits, deploys, tareas, bitácora y el último cambio de estado.
 * `work` es solo trabajo real (commits, deploys y tareas terminadas): lo que despierta a una oficina dormida.
 */
export function lastMovement({ oficina, tasks = [], log = [], activity = null }) {
  const work = [
    ...(activity?.commits || []).map(c => c.date),
    ...(activity?.deploys || []).map(d => d.date),
    ...tasks.filter(t => t.done).map(t => t.done_at),
  ].reduce((m, iso) => Math.max(m, ts(iso)), 0)
  const any = [
    oficina.state_since,
    ...tasks.map(t => t.created_at),
    ...log.map(l => l.at),
  ].reduce((m, iso) => Math.max(m, ts(iso)), work)
  return { work: work ? new Date(work).toISOString() : null, any: any ? new Date(any).toISOString() : null }
}

/**
 * Estado que se ve en la oficina. Parte del estado que eligió Cristhian y lo ajusta con datos reales,
 * salvo que lo haya fijado (pinned) o esté archivado.
 * Devuelve { state, auto, reason }: auto = true si se apartó del estado elegido.
 */
export function effectiveState({ oficina, tasks = [], log = [], activity = null, now = new Date() }) {
  const base = STATE_IDS.has(oficina.state) ? oficina.state : 'idea'
  if (oficina.pinned || base === 'archivado') return { state: base, auto: false, reason: oficina.pinned ? 'Estado fijado a mano' : '' }

  const blocked = tasks.filter(t => !t.done && t.blocked).length
  if (blocked > 0 && base !== 'trabado') {
    return { state: 'trabado', auto: true, reason: blocked === 1 ? 'Hay una tarea bloqueada' : `Hay ${blocked} tareas bloqueadas` }
  }

  const mv = lastMovement({ oficina, tasks, log, activity })
  const workDays = daysSince(mv.work, now)
  if ((base === 'pausa' || base === 'idea') && workDays !== null && workDays <= WAKE_DAYS) {
    return { state: 'desarrollo', auto: true, reason: workDays === 0 ? 'Hubo trabajo hoy' : `Hubo trabajo hace ${workDays} ${workDays === 1 ? 'día' : 'días'}` }
  }
  const anyDays = daysSince(mv.any, now)
  if (base === 'desarrollo' && anyDays !== null && anyDays > SLEEP_DAYS) {
    return { state: 'pausa', auto: true, reason: `Sin movimiento hace ${anyDays} días` }
  }
  return { state: base, auto: false, reason: '' }
}

/** Resumen para la portada: cuántas oficinas hay en cada estado (ya ajustado). */
export function countByState(list) {
  const out = Object.fromEntries(STATES.map(s => [s.id, 0]))
  for (const s of list) out[s] = (out[s] || 0) + 1
  return out
}

/** "Etiqueta | https://…" por línea → [{ label, url }]. */
export function parseLinks(text) {
  return String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const i = line.lastIndexOf('|')
    const url = (i === -1 ? line : line.slice(i + 1)).trim()
    let label = i === -1 ? '' : line.slice(0, i).trim()
    if (!label) { try { label = new URL(url).hostname.replace(/^www\./, '') } catch { label = url } }
    return { label, url }
  }).filter(l => /^https?:\/\//.test(l.url))
}

export const AGENT_STATUS = {
  '': 'Esperando al agente',
  trabajando: 'El agente está trabajando',
  revisar: 'Para revisar',
  fallo: 'El agente no pudo',
}

/**
 * Reglas comunes del agente: las usan el prompt para copiar en Claude Code y el agente automático.
 * Trabaja en una rama, no sube nada y no borra nada.
 */
export const AGENT_RULES = [
  'Trabajá solo dentro de la carpeta de este proyecto.',
  'No subas nada (sin git push), no borres archivos y no instales paquetes nuevos.',
  'Si el proyecto tiene CLAUDE.md o skills propias, seguilas: mandan sobre estas reglas.',
  'Si la tarea pide algo que el proyecto marca como "pedir permiso antes", no lo hagas: dejalo escrito como pendiente.',
  'Al final contá en pocas líneas qué cambiaste, en qué archivos, y qué tiene que revisar Cristhian.',
]

/** Prompt completo de una tarea, para pegar en Claude Code o para el agente automático. */
export function buildAgentPrompt(oficina, task) {
  const lines = [
    `Sos el agente de la oficina "${oficina.name}" de Rigel Studio${oficina.char_name ? ` (${oficina.char_name}${oficina.char_role ? `: ${oficina.char_role}` : ''})` : ''}.`,
  ]
  if (oficina.agent_role) lines.push('', 'Tu rol:', oficina.agent_role)
  lines.push('', 'Tarea:', task.text)
  if (oficina.next_step) lines.push('', `Contexto, próximo paso del proyecto: ${oficina.next_step}`)
  if (oficina.notes) lines.push('', 'Notas del proyecto:', oficina.notes)
  lines.push('', 'Reglas:', ...AGENT_RULES.map(r => `- ${r}`))
  return lines.join('\n')
}

/** ¿Hay un agente trabajando en esta oficina ahora? */
export const agentWorking = tasks => tasks.some(t => !t.done && t.assignee === 'agente' && t.agent_status === 'trabajando')

// ── Notas de Obsidian ──
// Cada proyecto es una carpeta: Proyectos/<nombre de la oficina>/… La carpeta se reconoce por el
// identificador de la oficina o por su nombre, sin importar mayúsculas, tildes ni espacios.
export const NOTES_ROOT = 'Proyectos'
export const keyOf = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export function oficinaForFolder(folder, oficinas) {
  const k = keyOf(folder)
  if (!k) return null
  return oficinas.find(o => o.slug === k || keyOf(o.name) === k) || null
}

/** "Proyectos/Keelwise/Ideas/precio.md" → { folder: 'Keelwise', title: 'precio' }; null si no es una nota de proyecto. */
export function parseNotePath(path) {
  if (typeof path !== 'string' || path.length > 400 || !path.endsWith('.md')) return null
  const parts = path.split('/')
  if (parts.length < 3 || parts[0] !== NOTES_ROOT) return null
  if (parts.some(p => !p || p === '.' || p === '..' || p.startsWith('.') || /[\\\u0000-\u001f]/.test(p))) return null
  return { folder: parts[1], title: parts[parts.length - 1].slice(0, -3) }
}

/** Link para abrir la nota en Obsidian (escritorio o celular con Obsidian instalado). */
export const obsidianLink = (vault, path) => `obsidian://open?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(path.replace(/\.md$/, ''))}`
