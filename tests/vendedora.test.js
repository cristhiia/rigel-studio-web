// Rol "vendedora" (VENDEDORA_EMAILS): entra al panel, ve apps y publicidad, nunca cobros ni ingresos.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { call, freshIp, get, setup } from './helpers/harness.js'
import crm from '../api/admin/crm.js'
import summary from '../api/admin/summary.js'
import subscribers from '../api/admin/subscribers.js'
import manage from '../api/admin/manage.js'

const ADMIN = { authorization: 'Bearer tok-admin' }
const VEND = { authorization: 'Bearer tok-vendedora' }
const act = (body, headers) => ({ method: 'POST', body, query: {}, headers: { 'x-forwarded-for': freshIp(), ...headers } })
const PRODUCT = { action: 'product_save', slug: 'kioscopro', name: 'KioscoPro', pricing: '$9.000 por mes', manual_users: 7, manual_mrr_ars: 63000 }

let t
beforeEach(() => { t = setup(); process.env.VENDEDORA_EMAILS = 'vera@rigel.com' })
afterEach(() => { delete process.env.VENDEDORA_EMAILS; t.cleanup() })

describe('vendedora', () => {
  it('sin estar en VENDEDORA_EMAILS no entra', async () => {
    delete process.env.VENDEDORA_EMAILS
    expect((await call(summary, get({}, VEND))).statusCode).toBe(404)
    expect((await call(crm, get({}, VEND))).statusCode).toBe(404)
  })
  it('el resumen no trae ningún número de cobros', async () => {
    const res = await call(summary, get({}, VEND))
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ role: 'vendedora' })
  })
  it('el admin sigue viendo su resumen completo', async () => {
    const res = await call(summary, get({}, ADMIN))
    expect(res.statusCode).toBe(200)
    expect(res.body.role).toBe('admin')
    expect(res.body.totals).toBeDefined()
  })
  it('suscriptores y gestión siguen siendo solo del admin', async () => {
    expect((await call(subscribers, get({}, VEND))).statusCode).toBe(404)
    expect((await call(manage, act({ action: 'grant' }, VEND))).statusCode).toBe(404)
  })
  it('el CRM llega sin cobro ni ingresos', async () => {
    await call(crm, act(PRODUCT, ADMIN))
    const res = await call(crm, get({}, VEND))
    expect(res.statusCode).toBe(200)
    expect(res.body.role).toBe('vendedora')
    const p = res.body.products[0]
    expect(p.name).toBe('KioscoPro')
    for (const k of ['pricing', 'billing_slug', 'manual_users', 'manual_mrr_ars']) expect(p).not.toHaveProperty(k)
    expect(res.body.log).toEqual([])
  })
  it('solo puede proponer ideas nuevas', async () => {
    await call(crm, act(PRODUCT, ADMIN))
    const idea = { action: 'creative_save', product: 'kioscopro', title: 'Idea de reel', status: 'publicado', reach: 999, spend_ars: 5000, verdict: 'funciono' }
    expect((await call(crm, act(idea, VEND))).statusCode).toBe(200)
    const saved = [...t.store.db.crmCreatives.values()][0]
    expect(saved.status).toBe('idea')
    expect(saved.reach).toBeNull()
    expect(saved.spend_ars).toBeNull()
    expect(saved.verdict).toBeNull()
    // no edita, no borra, no toca productos ni bitácora
    expect((await call(crm, act({ ...idea, id: saved.id }, VEND))).statusCode).toBe(404)
    expect((await call(crm, act({ action: 'creative_delete', id: saved.id }, VEND))).statusCode).toBe(404)
    expect((await call(crm, act(PRODUCT, VEND))).statusCode).toBe(404)
    expect((await call(crm, act({ action: 'log_add', product: 'kioscopro', text: 'x' }, VEND))).statusCode).toBe(404)
  })
})

describe('consultas de la vendedora', () => {
  const ask = (q, h = VEND) => call(crm, act({ action: 'consulta_ask', question: q }, h))
  it('la vendedora pregunta, el admin responde y ella cierra', async () => {
    const r = await ask('¿Qué le digo si pide descuento?')
    expect(r.statusCode).toBe(200)
    const id = r.body.id
    let mine = await call(crm, get({}, VEND))
    expect(mine.body.consultas).toHaveLength(1)
    expect(mine.body.consultas[0].status).toBe('abierta')
    const ans = await call(crm, act({ action: 'consulta_answer', id, answer: 'No des descuentos, pasame el contacto.' }, ADMIN))
    expect(ans.statusCode).toBe(200)
    mine = await call(crm, get({}, VEND))
    expect(mine.body.consultas[0].status).toBe('respondida')
    expect(mine.body.consultas[0].answer).toContain('descuentos')
    expect((await call(crm, act({ action: 'consulta_close', id }, VEND))).statusCode).toBe(200)
    const all = await call(crm, get({}, ADMIN))
    expect(all.body.consultas[0].status).toBe('cerrada')
  })
  it('la vendedora no puede responder consultas', async () => {
    const { body } = await ask('Una duda')
    expect((await call(crm, act({ action: 'consulta_answer', id: body.id, answer: 'x' }, VEND))).statusCode).toBe(404)
  })
  it('la vendedora no cierra consultas ajenas y el admin las ve todas', async () => {
    const { body } = await ask('Pregunta de otra', ADMIN)
    expect((await call(crm, act({ action: 'consulta_close', id: body.id }, VEND))).statusCode).toBe(404)
    const mine = await call(crm, get({}, VEND))
    expect(mine.body.consultas).toHaveLength(0)
  })
  it('rechaza consultas vacías', async () => {
    expect((await ask('   ')).statusCode).toBe(400)
  })
  it('la vendedora sigue sin poder editar productos', async () => {
    expect((await call(crm, act(PRODUCT, VEND))).statusCode).toBe(404)
  })
})
