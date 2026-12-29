// Acciones del servidor para Prospectos (solo admin; ver crmAdmin.js).
import { BillingError } from './billing.js'
import { PROSPECT_PRODUCTS, applyEvent, normalizeEmailContact, normalizeInstagram, normalizePhone, parseBulk } from './prospectCore.js'
import { RUBROS, ZONAS, searchBusinesses } from './prospectSearch.js'

const fail = message => { throw new BillingError(400, message) }
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const idOf = raw => (Number.isSafeInteger(raw) && raw > 0 ? raw : fail('Identificador inválido'))

async function find(store, body) {
  const p = await store.prospectGet(idOf(body.id))
  if (!p) fail('Ese contacto no existe')
  return p
}

const KEYS = ['phone', 'email', 'instagram']
const contacts = body => ({
  phone: normalizePhone(body.phone), email: normalizeEmailContact(body.email), instagram: normalizeInstagram(body.instagram, { bare: true }),
})

// Guarda los que tienen algún contacto y no estaban; el resto se cuenta como repetido.
async function addRows(store, slug, rows) {
  const list = await store.prospectList()
  const known = new Set(list.flatMap(p => KEYS.filter(k => p[k]).map(k => `${k}:${p[k]}`)))
  const fresh = []
  let repeated = 0
  for (const r of rows) {
    const c = contacts(r)
    const ids = KEYS.filter(k => c[k]).map(k => `${k}:${c[k]}`)
    const name = clean(r.name, 80)
    if (!name || !ids.length) continue
    if (ids.some(i => known.has(i))) { repeated += 1; continue }
    ids.forEach(i => known.add(i))
    fresh.push({
      product_slug: slug, name, phone: c.phone || null, email: c.email || null, instagram: c.instagram || null,
      contact_name: clean(r.contact_name, 60), note: clean(r.note, 300),
    })
  }
  if (fresh.length) await store.prospectInsert(fresh)
  return { added: fresh.length, repeated }
}

const product = body => {
  const slug = String(body.product ?? '')
  return Object.hasOwn(PROSPECT_PRODUCTS, slug) ? slug : fail('Elegí un producto')
}

export const PROSPECT_ACTIONS = {
  // Carga a mano: una línea por negocio.
  async prospect_add(ctx, body) {
    const slug = product(body)
    if (typeof body.text !== 'string' || body.text.length > 40_000) fail('Pegá la lista (hasta 200 líneas)')
    const { rows, errors } = parseBulk(body.text)
    if (rows.length > 200) fail('Hasta 200 líneas por vez')
    return { ok: true, ...(await addRows(ctx.store, slug, rows)), errors }
  },
  async prospect_search(ctx, body) {
    const rubro = String(body.rubro ?? '')
    const zona = String(body.zona ?? '')
    if (!Object.hasOwn(RUBROS, rubro) || !Object.hasOwn(ZONAS, zona)) fail('Elegí rubro y zona')
    try {
      return { ok: true, results: await searchBusinesses(rubro, zona) }
    } catch {
      throw new BillingError(502, 'El mapa no respondió. Probá de nuevo en un minuto.')
    }
  },
  // Lo que devolvió la búsqueda; se vuelve a validar todo.
  async prospect_import(ctx, body) {
    const slug = product(body)
    if (!Array.isArray(body.rows) || body.rows.length > 300) fail('Lista inválida')
    return { ok: true, ...(await addRows(ctx.store, slug, body.rows.filter(r => r && typeof r === 'object'))) }
  },
  async prospect_event(ctx, body) {
    const p = await find(ctx.store, body)
    // Quien pidió que no le escriban no vuelve a la cola.
    if (p.stage === 'baja') fail('Pidió que no le escriban')
    const patch = applyEvent(p, String(body.event ?? ''), ctx.now)
    if (!patch) fail('Acción inválida')
    await ctx.store.prospectUpdate(p.id, patch)
    return { ok: true }
  },
  // Se borra salvo que haya pedido la baja: ese número queda para no volver a cargarlo.
  async prospect_delete(ctx, body) {
    const p = await find(ctx.store, body)
    if (p.stage === 'baja') fail('Se guarda para no volver a escribirle')
    await ctx.store.prospectDelete(p.id)
    return { ok: true }
  },
  async prospect_beta_link(ctx, body) {
    const slug = String(body.product ?? '')
    if (!Object.hasOwn(PROSPECT_PRODUCTS, slug)) fail('Producto inválido')
    const url = String(body.url ?? '').trim()
    if (url && !/^https:\/\/[^\s]{4,300}$/.test(url)) fail('El link tiene que empezar con https://')
    await ctx.store.prospectSetBeta(slug, url)
    return { ok: true }
  },
}
