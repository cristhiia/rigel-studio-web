import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildQuery, toBusiness } from '../api/_lib/prospectSearch.js'
import { call, get, post, setup } from './helpers/harness.js'
import crm from '../api/admin/crm.js'
import { DAILY_NEW, applyEvent, messageFor, nextMessage, normalizePhone, parseBulk, todayQueue } from '../api/_lib/prospectCore.js'

const ADMIN = { authorization: 'Bearer tok-admin' }
const VEND = { authorization: 'Bearer tok-vendedora' }
const NOW = new Date('2027-01-04T12:00:00Z')

describe('teléfonos', () => {
  it('entiende las formas habituales', () => {
    for (const raw of ['264 4123456', '0264 15 412-3456', '+54 9 264 412 3456', '+54 264 4123456', '2644123456', '154123456', '4123456']) {
      expect(normalizePhone(raw), raw).toBe('5492644123456')
    }
    expect(normalizePhone('011 15 2345-6789')).toBe('5491123456789')
    expect(normalizePhone('123')).toBe('')
  })
  it('carga de a líneas y marca las que están mal', () => {
    const r = parseBulk('Kiosco A, 264 4123456, Marta, abre 24 h\n\nSin teléfono\n;2644000000')
    expect(r.rows).toEqual([{ name: 'Kiosco A', phone: '5492644123456', email: '', instagram: '', contact_name: 'Marta', note: 'abre 24 h' }])
    expect(r.errors).toHaveLength(2)
  })
})

describe('embudo', () => {
  const p = { id: 1, product_slug: 'kioscopro', name: 'A', contact_name: '', stage: 'nuevo', followups: 0, created_at: '2027-01-01' }
  it('primer mensaje, un solo seguimiento y después nada', () => {
    const sent = { ...p, ...applyEvent(p, 'enviado', NOW) }
    expect(sent).toMatchObject({ stage: 'contactado', next_follow_up: '2027-01-07' })
    expect(todayQueue([sent], NOW).followUps).toHaveLength(0)
    expect(todayQueue([sent], new Date('2027-01-07T12:00:00Z')).followUps).toHaveLength(1)
    const again = { ...sent, ...applyEvent(sent, 'enviado', NOW) }
    expect(nextMessage(again)).toBeNull()
    expect(todayQueue([again], new Date('2027-02-01T12:00:00Z')).followUps).toHaveLength(0)
  })
  it('respeta el cupo diario', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ ...p, id: i }))
    many[0] = { ...many[0], stage: 'contactado', first_contact_at: NOW.toISOString() }
    expect(todayQueue(many, NOW).fresh).toHaveLength(DAILY_NEW - 1)
  })
  it('la demo va con su link público, la beta solo si hay link y a la baja nada', () => {
    expect(messageFor({ ...p, stage: 'conversando' }, 'demo')).toContain('https://rigelstudio.com.ar/demos/kioscopro/')
    expect(messageFor({ ...p, stage: 'conversando' }, 'beta')).toBe('')
    expect(messageFor({ ...p, stage: 'conversando' }, 'beta', { betaLinks: { kioscopro: 'https://x.test/b' } })).toContain('https://x.test/b')
    expect(messageFor({ ...p, stage: 'baja' }, 'primero')).toBe('')
  })
})

let t
beforeEach(() => { t = setup(); process.env.VENDEDORA_EMAILS = 'vera@rigel.com' })
afterEach(() => { delete process.env.VENDEDORA_EMAILS; t.cleanup() })

const act = (body, headers = ADMIN) => call(crm, post(body, headers))

describe('servidor', () => {
  it('la vendedora y los anónimos no ven ni tocan prospectos', async () => {
    for (const headers of [VEND, {}]) {
      expect((await call(crm, get({ view: 'prospectos' }, headers))).statusCode).toBe(404)
      expect((await act({ action: 'prospect_add', product: 'kioscopro', text: 'A,2644123456' }, headers)).statusCode).toBe(404)
    }
  })
  it('carga sin repetir teléfonos', async () => {
    const res = await act({ action: 'prospect_add', product: 'kioscopro', text: 'A, 2644123456\nB, 0264 15 4123456' })
    expect(res.body).toMatchObject({ added: 1, repeated: 1 })
  })
  it('quien pide la baja no vuelve ni se borra', async () => {
    await act({ action: 'prospect_add', product: 'kioscopro', text: 'A, 2644123456' })
    await act({ action: 'prospect_event', id: 1, event: 'baja' })
    expect((await act({ action: 'prospect_event', id: 1, event: 'respondio' })).statusCode).toBe(400)
    expect((await act({ action: 'prospect_delete', id: 1 })).statusCode).toBe(400)
    expect((await act({ action: 'prospect_add', product: 'keelwise', text: 'A, 2644123456' })).body).toMatchObject({ added: 0 })
  })
  it('solo acepta betas con https', async () => {
    expect((await act({ action: 'prospect_beta_link', product: 'kioscopro', url: 'javascript:alert(1)' })).statusCode).toBe(400)
    await act({ action: 'prospect_beta_link', product: 'kioscopro', url: 'https://rigelstudio.com.ar/kioscopro-app/' })
    expect((await call(crm, get({ view: 'prospectos' }, ADMIN))).body.betaLinks.kioscopro).toContain('kioscopro-app')
  })
})

describe('búsqueda', () => {
  const elements = [
    { tags: { name: 'Tienda Luna', 'contact:instagram': 'https://www.instagram.com/TiendaLuna/', 'addr:street': 'Mitre' } },
    { tags: { name: 'Sin datos' } },
  ]
  afterEach(() => vi.unstubAllGlobals())
  it('arma la consulta y devuelve los contactos', () => {
    expect(buildQuery('ropa', 'provincia')).toContain('AR-J')
    expect(toBusiness(elements[0])).toMatchObject({ instagram: 'tiendaluna', phone: '', note: 'Mitre' })
  })
  it('busca, importa solo los que tienen contacto y no repite', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ elements }) }))
    const found = (await act({ action: 'prospect_search', rubro: 'ropa', zona: 'gran' })).body.results
    expect(found).toHaveLength(2)
    expect((await act({ action: 'prospect_import', product: 'rigel', rows: found })).body).toMatchObject({ added: 1 })
    expect((await act({ action: 'prospect_import', product: 'rigel', rows: found })).body).toMatchObject({ added: 0, repeated: 1 })
  })
  it('avisa si el mapa falla', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 504 }))
    expect((await act({ action: 'prospect_search', rubro: 'ropa', zona: 'gran' })).statusCode).toBe(502)
  })
})

describe('mensaje investigado', () => {
  const base = { product_slug: 'rigel', name: 'Tienda', stage: 'nuevo', followups: 0 }
  it('usa el mensaje propio como primero y lo pone adelante en la cola', () => {
    const own = { ...base, id: 2, created_at: '2026-12-02', custom_message: 'Hola, vi tu vidriera' }
    expect(messageFor(own, 'primero')).toBe('Hola, vi tu vidriera')
    expect(todayQueue([{ ...base, id: 1, created_at: '2026-12-01' }, own]).fresh[0].id).toBe(2)
  })
})
