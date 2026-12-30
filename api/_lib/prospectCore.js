// Prospectos: reglas puras, compartidas por el servidor y el panel.
// El envío es siempre manual: el panel arma el texto y abre WhatsApp; la persona lo manda.

export const PROSPECT_PRODUCTS = {
  kioscopro: { name: 'KioscoPro', demo: '/demos/kioscopro/' },
  gestionpro: { name: 'GestiónPro', demo: '/demos/gestionpro/' },
  keelwise: { name: 'Keelwise', demo: '/keelwise' },
  rigel: { name: 'Rigel a medida', demo: '/' },
}

export const STAGES = [
  ['nuevo', 'Sin contactar'],
  ['contactado', 'Contactado'],
  ['conversando', 'Conversando'],
  ['beta', 'Con la beta'],
  ['cliente', 'Cliente'],
  ['descartado', 'No le interesa'],
  ['baja', 'Pidió que no le escriban'],
]

export const DAILY_NEW = 10
export const FOLLOW_UP_DAYS = 3
const TZ = 'America/Argentina/San_Juan'

/** Día calendario en San Juan, AAAA-MM-DD. */
export const localDay = date => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(date))

/** Celular argentino en el formato de wa.me (549 + 10 dígitos). Devuelve '' si no se entiende. */
export function normalizePhone(raw) {
  let d = String(raw ?? '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('54') && d.length >= 12) { d = d.slice(2); if (d.startsWith('9')) d = d.slice(1) }
  if (d.startsWith('0')) d = d.slice(1)
  // sin característica se asume San Juan (264)
  if (d.length === 9 && d.startsWith('15')) d = `264${d.slice(2)}`
  else if (d.length === 7) d = `264${d}`
  // característica + 15 + número
  if (d.length === 12) {
    for (const n of [2, 3, 4]) {
      if (d.slice(n, n + 2) === '15') { d = d.slice(0, n) + d.slice(n + 2); break }
    }
  }
  return /^[1-9]\d{9}$/.test(d) ? `549${d}` : ''
}

export function normalizeEmailContact(raw) {
  const e = String(raw ?? '').trim().toLowerCase()
  return e.length <= 120 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) ? e : ''
}

/** Usuario de Instagram desde "@usuario" o un link. Con bare, también acepta el usuario solo. */
export function normalizeInstagram(raw, { bare = false } = {}) {
  const s = String(raw ?? '').trim()
  const m = /instagram\.com\/([A-Za-z0-9._]{2,30})/i.exec(s) || /^@([A-Za-z0-9._]{2,30})$/.exec(s) || (bare ? /^([A-Za-z0-9._]{2,30})$/.exec(s) : null)
  return m ? m[1].toLowerCase() : ''
}

/** Líneas "Nombre del negocio, teléfono / @instagram / correo, persona, dato" (coma, punto y coma o tabulación). */
export function parseBulk(text) {
  const rows = []
  const errors = []
  String(text ?? '').split('\n').forEach((line, i) => {
    if (!line.trim()) return
    const [name = '', ...parts] = line.split(/[;,\t]/).map(s => s.trim())
    const row = { name, phone: '', email: '', instagram: '', contact_name: '', note: '' }
    const rest = []
    for (const part of parts) {
      if (!part) continue
      if (!row.instagram && normalizeInstagram(part)) row.instagram = normalizeInstagram(part)
      else if (!row.email && normalizeEmailContact(part)) row.email = normalizeEmailContact(part)
      else if (!row.phone && /^[+\d\s()-]+$/.test(part) && normalizePhone(part)) row.phone = normalizePhone(part)
      else rest.push(part)
    }
    row.contact_name = rest.shift() || ''
    row.note = rest.join(', ')
    if (!name) errors.push(`Línea ${i + 1}: falta el nombre`)
    else if (!row.phone && !row.email && !row.instagram) errors.push(`Línea ${i + 1}: falta un teléfono, @instagram o correo`)
    else rows.push(row)
  })
  return { rows, errors }
}

const hello = p => (p.contact_name ? `Hola ${p.contact_name.split(' ')[0]}, ¿cómo va?` : 'Hola, ¿cómo va?')

const TEXTS = {
  rigel: {
    primero: p => `${hello(p)} Soy Cristhian, de Rigel Studio, acá en San Juan. Vi ${p.name} y quería mostrarte una forma de tener tu catálogo y tus pedidos ordenados, sin anotar todo desde el chat. ¿Te cuento? Si no te interesa, decime y no te escribo más.`,
    seguimiento: p => `${hello(p)} Te escribí el otro día por el catálogo y los pedidos de ${p.name}. Si querés te cuento en dos minutos. Y si preferís que no te moleste, decime.`,
    demo: (p, url) => `Te paso lo que hacemos en Rigel: ${url}\nContame cómo vendés hoy y te muestro qué se puede armar para tu negocio.`,
    beta: (p, url) => `Te paso la versión de prueba para tu negocio: ${url}\nCualquier cosa que falte, escribime.`,
  },
  kioscopro: {
    primero: p => `${hello(p)} Soy Cristhian, de Rigel Studio, acá en San Juan. Tuve un kiosco y sé lo que cuesta llevar precios, stock y caja. Estoy terminando un sistema para eso y busco algunos kioscos que lo prueben. ¿Te muestro? Si no te interesa, decime y no te escribo más.`,
    seguimiento: p => `${hello(p)} Te escribí el otro día por el sistema para kioscos (${p.name}). Si querés te paso un link para probarlo desde el celular. Y si preferís que no te moleste, decime.`,
    demo: (p, url) => `Te dejo la demo para que la pruebes desde el celular, sin instalar nada: ${url}\nLos datos son de ejemplo, tocá lo que quieras. Después contame qué le falta para tu kiosco.`,
    beta: (p, url) => `Te paso la versión beta para que la uses con tus productos: ${url}\nCualquier cosa que falle o te falte, escribime.`,
  },
  gestionpro: {
    primero: p => `${hello(p)} Soy Cristhian, de Rigel Studio, acá en San Juan. Estoy terminando un sistema para llevar turnos, pacientes y cobros en un solo lugar, y busco algunos profesionales que lo prueben. ¿Te muestro? Si no te interesa, decime y no te escribo más.`,
    seguimiento: p => `${hello(p)} Te escribí el otro día por el sistema de turnos y cobros. Si querés te paso un link para probarlo desde el celular. Y si preferís que no te moleste, decime.`,
    demo: (p, url) => `Te dejo la demo para que la pruebes desde el celular, sin instalar nada: ${url}\nLos datos son de ejemplo. Después contame qué le falta para tu consultorio.`,
    beta: (p, url) => `Te paso la versión beta para que la uses con tu agenda: ${url}\nCualquier cosa que falle o te falte, escribime.`,
  },
  keelwise: {
    primero: p => `${hello(p)} Soy Cristhian, de Rigel Studio, acá en San Juan. Hice Keelwise, una app para saber cuánto podés gastar hoy y en qué se te va la plata. Estoy sumando gente al acceso anticipado. ¿Te cuento? Si no te interesa, decime y no te escribo más.`,
    seguimiento: p => `${hello(p)} Te escribí el otro día por Keelwise, la app de gastos. Si querés te paso la página para que la veas. Y si preferís que no te moleste, decime.`,
    demo: (p, url) => `Acá podés ver cómo funciona Keelwise: ${url}\nContame qué te parece.`,
    beta: (p, url) => `Te paso la beta de Keelwise para que la instales: ${url}\nCualquier cosa que falle o te falte, escribime.`,
  },
}

/** Qué mensaje corresponde ahora, o null si no hay que escribirle. */
export function nextMessage(p) {
  if (p.stage === 'nuevo') return 'primero'
  if (p.stage === 'contactado') return p.followups < 1 ? 'seguimiento' : null
  if (p.stage === 'conversando') return 'demo'
  return null
}

export function messageFor(p, kind, { origin = 'https://rigelstudio.com.ar', betaLinks = {} } = {}) {
  const product = PROSPECT_PRODUCTS[p.product_slug]
  if (!product || p.stage === 'baja' || !TEXTS[p.product_slug][kind]) return ''
  if (kind === 'beta') return betaLinks[p.product_slug] ? TEXTS[p.product_slug].beta(p, betaLinks[p.product_slug]) : ''
  if (kind === 'primero' && p.custom_message) return p.custom_message
  return TEXTS[p.product_slug][kind](p, `${origin}${product.demo}`)
}

export const whatsappUrl = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`

/** Cambios que produce cada cosa que puede pasar con un prospecto. */
export function applyEvent(p, event, now) {
  const at = now.toISOString()
  const base = { updated_at: at }
  const inDays = n => localDay(new Date(now.getTime() + n * 86_400_000))
  if (event === 'enviado') {
    if (p.stage === 'nuevo') return { ...base, stage: 'contactado', first_contact_at: at, last_contact_at: at, next_follow_up: inDays(FOLLOW_UP_DAYS) }
    if (p.stage === 'contactado') return { ...base, followups: p.followups + 1, last_contact_at: at, next_follow_up: null }
    return { ...base, last_contact_at: at }
  }
  if (event === 'respondio') return { ...base, stage: 'conversando', replied_at: p.replied_at || at, next_follow_up: null }
  if (['beta', 'cliente', 'descartado', 'baja'].includes(event)) return { ...base, stage: event, next_follow_up: null }
  return null
}

/** La tanda de hoy: seguimientos vencidos, conversaciones abiertas y los nuevos que entran en el cupo. */
export function todayQueue(list, now = new Date()) {
  const today = localDay(now)
  const sentToday = list.filter(p => p.first_contact_at && localDay(p.first_contact_at) === today).length
  const byAge = (a, b) => String(a.created_at).localeCompare(String(b.created_at))
  return {
    talking: list.filter(p => p.stage === 'conversando').sort(byAge),
    followUps: list.filter(p => p.stage === 'contactado' && p.followups < 1 && p.next_follow_up && p.next_follow_up <= today).sort(byAge),
    // primero los investigados: tienen mensaje propio
    fresh: list.filter(p => p.stage === 'nuevo').sort((a, b) => Number(!!b.custom_message) - Number(!!a.custom_message) || byAge(a, b)).slice(0, Math.max(0, DAILY_NEW - sentToday)),
    sentToday,
  }
}
