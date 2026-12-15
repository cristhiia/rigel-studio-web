// La Oficina: reglas de estado (puras) y acciones del servidor (solo admin).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { call, get, json, post, setup } from './helpers/harness.js'
import crm from '../api/admin/crm.js'
import { resetActivityCache } from '../api/_lib/oficina.js'
import { effectiveState, lastMovement, parseLinks } from '../api/_lib/oficinaCore.js'

const ADMIN = { authorization: 'Bearer tok-admin' }
const VEND = { authorization: 'Bearer tok-vendedora' }
const NOW = new Date('2026-12-15T12:00:00Z')
const ago = d => new Date(NOW.getTime() - d * 86_400_000).toISOString()
const OF = { slug: 'keelwise', name: 'Keelwise', wing: 'producto', state: 'desarrollo', pinned: false, state_since: ago(30) }

describe('effectiveState', () => {
  it('sin cambios devuelve el estado elegido', () => {
    expect(effectiveState({ oficina: { ...OF, state_since: ago(2) }, now: NOW })).toEqual({ state: 'desarrollo', auto: false, reason: '' })
  })
  it('en desarrollo sin movimiento más de 21 días se duerme', () => {
    const r = effectiveState({ oficina: OF, now: NOW })
    expect(r.state).toBe('pausa')
    expect(r.auto).toBe(true)
  })
  it('un commit reciente la mantiene despierta y despierta a una en pausa', () => {
    const activity = { commits: [{ date: ago(1) }] }
    expect(effectiveState({ oficina: OF, activity, now: NOW }).state).toBe('desarrollo')
    expect(effectiveState({ oficina: { ...OF, state: 'pausa' }, activity, now: NOW }).state).toBe('desarrollo')
  })
  it('una nota no despierta a una oficina en pausa (solo trabajo real)', () => {
    expect(effectiveState({ oficina: { ...OF, state: 'pausa' }, log: [{ at: ago(0) }], now: NOW }).state).toBe('pausa')
  })
  it('una tarea bloqueada la traba', () => {
    const r = effectiveState({ oficina: { ...OF, state: 'lanzado' }, tasks: [{ done: false, blocked: true }], now: NOW })
    expect(r).toMatchObject({ state: 'trabado', auto: true })
  })
  it('fijado o archivado no se toca', () => {
    expect(effectiveState({ oficina: { ...OF, pinned: true }, now: NOW }).state).toBe('desarrollo')
    expect(effectiveState({ oficina: { ...OF, state: 'archivado' }, tasks: [{ done: false, blocked: true }], now: NOW }).state).toBe('archivado')
  })
  it('lanzado no se duerme por falta de commits', () => {
    expect(effectiveState({ oficina: { ...OF, state: 'lanzado' }, now: NOW }).state).toBe('lanzado')
  })
  it('lastMovement separa trabajo real del resto', () => {
    const m = lastMovement({ oficina: OF, tasks: [{ done: true, done_at: ago(5), created_at: ago(9) }], log: [{ at: ago(1) }] })
    expect(m.work).toBe(ago(5))
    expect(m.any).toBe(ago(1))
  })
})

describe('parseLinks', () => {
  it('lee etiqueta | url y descarta lo que no es http', () => {
    expect(parseLinks('Demo | https://a.com/x\nhttps://www.b.com\njavascript:alert(1)')).toEqual([
      { label: 'Demo', url: 'https://a.com/x' },
      { label: 'b.com', url: 'https://www.b.com' },
    ])
  })
})

let t
beforeEach(() => { t = setup(); process.env.VENDEDORA_EMAILS = 'vera@rigel.com'; resetActivityCache() })
afterEach(() => { delete process.env.VENDEDORA_EMAILS; delete process.env.GITHUB_TOKEN; t.cleanup() })

const save = (over = {}) => call(crm, post({ action: 'oficina_save', ...OF, char_name: 'La Capitana', emblem: 'ancla', repo: 'cristhiia/keelwise', ...over }, ADMIN))

describe('oficina en el servidor', () => {
  it('la vendedora no ve ni toca la oficina', async () => {
    expect((await call(crm, get({ view: 'oficina' }, VEND))).statusCode).toBe(404)
    expect((await call(crm, get({ view: 'actividad' }, VEND))).statusCode).toBe(404)
    expect((await call(crm, post({ action: 'oficina_save', ...OF }, VEND))).statusCode).toBe(404)
    expect((await call(crm, post({ action: 'tarea_add', slug: 'keelwise', text: 'x' }, VEND))).statusCode).toBe(404)
  })
  it('crear, cambiar estado y ver la bitácora', async () => {
    expect((await save()).statusCode).toBe(200)
    expect((await call(crm, post({ action: 'oficina_state', slug: 'keelwise', state: 'trabado', pinned: true }, ADMIN))).statusCode).toBe(200)
    const res = await call(crm, get({ view: 'oficina' }, ADMIN))
    expect(res.statusCode).toBe(200)
    expect(res.body.oficinas[0]).toMatchObject({ slug: 'keelwise', state: 'trabado', pinned: true, char_name: 'La Capitana' })
    expect(res.body.log.map(l => l.text)).toEqual(['En desarrollo → Trabado', 'Se abrió la oficina'])
  })
  it('valida emblema, estado y repo', async () => {
    expect((await save({ emblem: 'bomba' })).statusCode).toBe(400)
    expect((await save({ state: 'volando' })).statusCode).toBe(400)
    expect((await save({ repo: 'no es un repo' })).statusCode).toBe(400)
    expect((await save({ links: 'javascript:alert(1)' })).statusCode).toBe(400)
  })
  it('tareas: agregar, bloquear, terminar (queda en la bitácora) y borrar', async () => {
    await save()
    const add = await call(crm, post({ action: 'tarea_add', slug: 'keelwise', text: 'Compilar APK', assignee: 'agente' }, ADMIN))
    expect(add.statusCode).toBe(200)
    const id = add.body.id
    await call(crm, post({ action: 'tarea_update', id, blocked: true }, ADMIN))
    expect(t.store.db.oficinaTasks[0]).toMatchObject({ blocked: true, assignee: 'agente' })
    await call(crm, post({ action: 'tarea_update', id, done: true }, ADMIN))
    expect(t.store.db.oficinaTasks[0]).toMatchObject({ done: true, blocked: false })
    expect(t.store.db.oficinaLog.at(-1).text).toBe('Hecho: Compilar APK')
    expect((await call(crm, post({ action: 'tarea_add', slug: 'no-existe', text: 'x' }, ADMIN))).statusCode).toBe(400)
    await call(crm, post({ action: 'tarea_delete', id }, ADMIN))
    expect(t.store.db.oficinaTasks).toEqual([])
  })
  it('actividad: commits de GitHub, aviso de repo privado y suscriptores', async () => {
    await save({ product_slug: 'keelwise' })
    await save({ slug: 'privado', name: 'Privado', repo: 'cristhiia/privado' })
    await call(crm, post({ action: 'product_save', slug: 'keelwise', name: 'Keelwise', billing_slug: 'keelwise' }, ADMIN))
    t.store.db.entitlements.set('a|keelwise', { email: 'a', product_slug: 'keelwise', status: 'active' })
    t.fetchMock.mockImplementation(async url => (String(url).includes('/keelwise/commits')
      ? json([{ sha: 'abcdef123', html_url: 'https://github.com/cristhiia/keelwise/commit/abc', commit: { message: 'Sync\n\ndetalle', committer: { date: ago(1) } } }])
      : json({ message: 'Not Found' }, 404)))
    const res = await call(crm, get({ view: 'actividad' }, ADMIN))
    expect(res.statusCode).toBe(200)
    expect(res.body.activity.keelwise.commits).toEqual([{ sha: 'abcdef1', message: 'Sync', date: ago(1), url: 'https://github.com/cristhiia/keelwise/commit/abc' }])
    expect(res.body.activity.keelwise.subs).toEqual({ active: 1, trial: 0, past_due: 0 })
    expect(res.body.activity.privado.missing).toEqual(['Repo privado: falta GITHUB_TOKEN'])
  })
  it('el token de GitHub va en la cabecera, nunca en la respuesta', async () => {
    process.env.GITHUB_TOKEN = 'ghp_SECRETO'
    await save()
    t.fetchMock.mockImplementation(async () => json([]))
    const res = await call(crm, get({ view: 'actividad' }, ADMIN))
    expect(t.fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer ghp_SECRETO')
    expect(JSON.stringify(res.body)).not.toContain('SECRETO')
  })
})

describe('agente de la oficina', () => {
  const KEY = 'k'.repeat(40)
  const AG = { 'x-oficina-agent': KEY }
  const agentGet = () => call(crm, get({}, AG))
  const agentPost = body => call(crm, post(body, AG))
  beforeEach(() => { process.env.OFICINA_AGENT_KEY = KEY })
  afterEach(() => { delete process.env.OFICINA_AGENT_KEY })

  async function seed() {
    await save({ agent_role: 'Revisa textos' })
    const mine = (await call(crm, post({ action: 'tarea_add', slug: 'keelwise', text: 'Para mí', assignee: 'yo' }, ADMIN))).body.id
    const id = (await call(crm, post({ action: 'tarea_add', slug: 'keelwise', text: 'Revisar copy', assignee: 'agente' }, ADMIN))).body.id
    return { id, mine }
  }

  it('sin clave, con clave corta o equivocada: 404', async () => {
    await seed()
    expect((await call(crm, get({}, { 'x-oficina-agent': 'otra-clave-cualquiera-de-40-caracteres!!' }))).statusCode).toBe(404)
    process.env.OFICINA_AGENT_KEY = 'corta'
    expect((await call(crm, get({}, { 'x-oficina-agent': 'corta' }))).statusCode).toBe(404)
    delete process.env.OFICINA_AGENT_KEY
    expect((await agentGet()).statusCode).toBe(404)
  })
  it('ve solo sus tareas pendientes, con el rol del agente', async () => {
    const { id } = await seed()
    const res = await agentGet()
    expect(res.statusCode).toBe(200)
    expect(res.body.tasks).toEqual([expect.objectContaining({ id, text: 'Revisar copy', oficina: expect.objectContaining({ slug: 'keelwise', agent_role: 'Revisa textos' }) })])
  })
  it('toma, reporta para revisar, y el admin la aprueba o la devuelve a la cola', async () => {
    const { id } = await seed()
    expect((await agentPost({ action: 'agente_tomar', id, branch: 'agente/tarea-2' })).statusCode).toBe(200)
    expect((await agentPost({ action: 'agente_tomar', id })).statusCode).toBe(409)
    expect((await agentGet()).body.tasks).toEqual([])
    expect((await agentPost({ action: 'agente_reporte', id, status: 'revisar', output: 'Cambié 3 textos', cost_usd: 0.12345 })).statusCode).toBe(200)
    const t2 = t.store.db.oficinaTasks.find(x => x.id === id)
    expect(t2).toMatchObject({ agent_status: 'revisar', agent_output: 'Cambié 3 textos', agent_branch: 'agente/tarea-2', agent_cost_usd: 0.1235, done: false })
    expect(t.store.db.oficinaLog.at(-1).text).toBe('El agente terminó (para revisar): Revisar copy')
    await call(crm, post({ action: 'tarea_update', id, agent_status: '' }, ADMIN))
    expect(t.store.db.oficinaTasks.find(x => x.id === id)).toMatchObject({ agent_status: '', agent_output: '', agent_branch: '' })
    expect((await agentGet()).body.tasks).toHaveLength(1)
  })
  it('no puede tocar tareas que no son suyas ni hacer acciones de admin', async () => {
    const { mine } = await seed()
    expect((await agentPost({ action: 'agente_tomar', id: mine })).statusCode).toBe(400)
    expect((await agentPost({ action: 'oficina_save', ...OF, state: 'archivado' })).statusCode).toBe(400)
    expect((await agentPost({ action: 'tarea_delete', id: mine })).statusCode).toBe(400)
    expect(t.store.db.oficinas.get('keelwise').state).toBe('desarrollo')
  })
  it('rechaza rama rara y estado inventado', async () => {
    const { id } = await seed()
    expect((await agentPost({ action: 'agente_tomar', id, branch: 'x; rm -rf /' })).statusCode).toBe(400)
    await agentPost({ action: 'agente_tomar', id })
    expect((await agentPost({ action: 'agente_reporte', id, status: 'hecha' })).statusCode).toBe(400)
  })
})

describe('buildAgentPrompt', () => {
  it('arma el prompt con rol, tarea, contexto y reglas', async () => {
    const { buildAgentPrompt } = await import('../api/_lib/oficinaCore.js')
    const p = buildAgentPrompt({ name: 'Keelwise', char_name: 'La Capitana', char_role: 'Navega', agent_role: 'Revisa textos', next_step: 'APK', notes: '' }, { text: 'Revisar copy' })
    expect(p).toContain('oficina "Keelwise"')
    expect(p).toContain('Tu rol:\nRevisa textos')
    expect(p).toContain('Tarea:\nRevisar copy')
    expect(p).toContain('sin git push')
    expect(p).not.toContain('Notas del proyecto')
  })
})

describe('notas de Obsidian', () => {
  const KEY = 'k'.repeat(40)
  const AG = { 'x-oficina-agent': KEY }
  const H = c => (c.repeat(16)).slice(0, 16)
  beforeEach(() => { process.env.OFICINA_AGENT_KEY = KEY })
  afterEach(() => { delete process.env.OFICINA_AGENT_KEY })

  it('lista → pide solo lo nuevo, sube, borra lo que ya no está; el admin las lee', async () => {
    await save()
    await save({ slug: 'web-rigel', name: 'Web Rigel Studio' })
    const list1 = await call(crm, post({ action: 'notas_lista', vault: 'Rigel Studio', notes: [
      { path: 'Proyectos/Keelwise/Inicio.md', hash: H('a') },
      { path: 'Proyectos/web rigel studio/Ideas.md', hash: H('b') },
    ] }, AG))
    expect(list1.body.need).toEqual(['Proyectos/Keelwise/Inicio.md', 'Proyectos/web rigel studio/Ideas.md'])
    const up = await call(crm, post({ action: 'notas_subir', vault: 'Rigel Studio', notes: [
      { path: 'Proyectos/Keelwise/Inicio.md', hash: H('a'), content: '# Hola', mtime: '2026-12-15T10:00:00Z' },
      { path: 'Proyectos/web rigel studio/Ideas.md', hash: H('b'), content: 'x' },
      { path: 'Proyectos/Desconocido/x.md', hash: H('c'), content: 'x' },
    ] }, AG))
    expect(up.body).toMatchObject({ saved: 2, sin_oficina: ['Desconocido'] })
    expect(t.store.db.oficinaNotes.map(n => n.oficina_slug)).toEqual(['keelwise', 'web-rigel'])

    const list2 = await call(crm, post({ action: 'notas_lista', vault: 'Rigel Studio', notes: [{ path: 'Proyectos/Keelwise/Inicio.md', hash: H('a') }] }, AG))
    expect(list2.body).toMatchObject({ need: [], deleted: 1 })

    const view = await call(crm, get({ view: 'oficina' }, ADMIN))
    expect(view.body.notes).toEqual([expect.objectContaining({ title: 'Inicio', oficina_slug: 'keelwise' })])
    expect(view.body.notes[0].content).toBeUndefined()
    const one = await call(crm, get({ view: 'nota', id: String(view.body.notes[0].id) }, ADMIN))
    expect(one.body.note.content).toBe('# Hola')
    expect((await call(crm, get({ view: 'nota', id: String(view.body.notes[0].id) }, VEND))).statusCode).toBe(404)
  })
  it('rechaza rutas raras y no deja subir sin clave', async () => {
    await save()
    for (const path of ['../x.md', 'Proyectos/Keelwise/../../x.md', 'Otra/Keelwise/x.md', 'Proyectos/Keelwise/x.txt', 'Proyectos/.obsidian/x.md']) {
      expect((await call(crm, post({ action: 'notas_lista', vault: 'V', notes: [{ path, hash: H('a') }] }, AG))).statusCode).toBe(400)
    }
    delete process.env.OFICINA_AGENT_KEY
    expect((await call(crm, post({ action: 'notas_lista', vault: 'V', notes: [] }, AG))).statusCode).toBe(404)
  })
})

describe('oficinaForFolder', () => {
  it('reconoce por identificador o nombre, sin tildes ni mayúsculas', async () => {
    const { oficinaForFolder } = await import('../api/_lib/oficinaCore.js')
    const list = [{ slug: 'gestionpro', name: 'GestiónPro' }, { slug: 'campos-labb', name: 'Chatbot Campos Labb' }]
    expect(oficinaForFolder('GestiónPro', list).slug).toBe('gestionpro')
    expect(oficinaForFolder('Chatbot Campos Labb', list).slug).toBe('campos-labb')
    expect(oficinaForFolder('campos-labb', list).slug).toBe('campos-labb')
    expect(oficinaForFolder('Otra', list)).toBeNull()
  })
})

describe('notas: lista vacía', () => {
  it('no borra todo por una lista vacía salvo que se pida', async () => {
    process.env.OFICINA_AGENT_KEY = 'k'.repeat(40)
    const AG = { 'x-oficina-agent': 'k'.repeat(40) }
    await save()
    await call(crm, post({ action: 'notas_subir', vault: 'V', notes: [{ path: 'Proyectos/Keelwise/a.md', hash: 'a'.repeat(16), content: 'x' }] }, AG))
    expect((await call(crm, post({ action: 'notas_lista', vault: 'V', notes: [] }, AG))).statusCode).toBe(400)
    expect(t.store.db.oficinaNotes).toHaveLength(1)
    expect((await call(crm, post({ action: 'notas_lista', vault: 'V', notes: [], vaciar: true }, AG))).statusCode).toBe(200)
    expect(t.store.db.oficinaNotes).toHaveLength(0)
    delete process.env.OFICINA_AGENT_KEY
  })
})
