// Store en memoria con la misma interfaz que api/_lib/billingStore.js.
import crypto from 'node:crypto'

export const KEELWISE = {
  slug: 'keelwise',
  name: 'Keelwise',
  billing_type: 'subscription',
  price_usd: 10,
  price_ars: 14500,
  trial_days: 7,
  delivery_type: 'apk',
  delivery_ref: 'keelwise.apk',
  active: true,
  created_at: '2026-10-01T00:00:00.000Z',
}

export const PLANTILLA = {
  slug: 'plantilla-kiosco',
  name: 'Plantilla KioscoPro',
  billing_type: 'one_time',
  price_usd: 30,
  price_ars: 43500,
  trial_days: 0,
  delivery_type: 'web_access',
  delivery_ref: 'https://kiosco.example/acceso',
  active: true,
  created_at: '2026-10-02T00:00:00.000Z',
}

// `clock` permite fijar la hora en los tests (las funciones de la base usan now()).
export function memoryStore({ products = [KEELWISE, PLANTILLA], users = {}, clock = () => new Date() } = {}) {
  const db = {
    products: new Map(products.map(p => [p.slug, { ...p }])),
    orders: new Map(),
    entitlements: new Map(),
    events: new Map(),
    rates: new Map(),
    signed: [],
    adminLog: [],
    crmProducts: new Map(),
    crmLog: [],
    crmCreatives: [],
    crmConsultas: [],
    prospects: [],
    betaLinks: {},
    oficinas: new Map(),
    oficinaTasks: [],
    oficinaLog: [],
    oficinaNotes: [],
  }
  const key = (email, slug) => `${email}|${slug}`
  const clone = v => (v ? { ...v } : null)

  return {
    db,
    async getProduct(slug) { return clone(db.products.get(slug)) },
    async listProducts() { return [...db.products.values()].map(clone) },
    async updateProductPrice(slug, priceArs) { db.products.get(slug).price_ars = priceArs },

    async createOrder(row) {
      const order = { id: crypto.randomUUID(), mp_payment_id: null, mp_preapproval_id: null, paid_at: null, created_at: new Date().toISOString(), ...row }
      db.orders.set(order.id, order)
      return clone(order)
    },
    async updateOrder(id, patch) {
      const o = db.orders.get(id)
      if (o) Object.assign(o, patch)
    },
    async getOrder(id) { return clone(db.orders.get(id)) },
    async findOrderByPreapproval(id) {
      return clone([...db.orders.values()].find(o => o.mp_preapproval_id === id))
    },

    async getEntitlement(email, slug) { return clone(db.entitlements.get(key(email, slug))) },
    // Como el upsert de Supabase: created_at se conserva si la fila ya existía.
    async upsertEntitlement(row) {
      const prev = db.entitlements.get(key(row.email, row.product_slug))
      db.entitlements.set(key(row.email, row.product_slug), {
        created_at: prev ? prev.created_at : row.updated_at,
        ...prev,
        ...row,
      })
    },

    async claimEvent({ id, type, data_id }) {
      if (!db.events.has(id)) db.events.set(id, { id, type, data_id, processed_at: null })
      return { processed: Boolean(db.events.get(id).processed_at) }
    },
    async markEventProcessed(id) {
      const e = db.events.get(id)
      if (e) e.processed_at = new Date().toISOString()
    },

    // ── Réplica en JS de las funciones de billing.sql (el SQL real se prueba en
    // tests/billing-sql.test.js con un Postgres de verdad). ──
    async rateHit(key, limit, windowSeconds) {
      const now = clock().getTime()
      const r = db.rates.get(key)
      if (!r || r.expires <= now) {
        db.rates.set(key, { hits: 1, expires: now + windowSeconds * 1000 })
        return 1 <= limit
      }
      r.hits += 1
      return r.hits <= limit
    },

    async adminSummary(monthStart) {
      const now = clock()
      const inMonth = d => Boolean(d) && new Date(d) >= monthStart
      const effective = e => {
        const alive = !e.valid_until || new Date(e.valid_until) > now
        if (e.status === 'active' && alive) return 'active'
        if (e.status === 'trial' && e.valid_until && alive) return 'trial'
        if (e.status === 'past_due' && e.valid_until && alive) return 'past_due'
        return 'cancelled'
      }
      const ents = [...db.entitlements.values()]
      const orders = [...db.orders.values()]
      const products = [...db.products.values()].map(p => {
        const mine = ents.filter(e => e.product_slug === p.slug)
        const count = st => mine.filter(e => effective(e) === st).length
        const mrr = p.billing_type === 'subscription'
          ? mine.filter(e => effective(e) === 'active').reduce((sum, e) => sum + Number((db.orders.get(e.source_order_id) || {}).amount_ars || 0), 0)
          : 0
        const oneTime = orders
          .filter(o => o.product_slug === p.slug && o.billing_type === 'one_time' && o.status === 'approved' && inMonth(o.paid_at))
          .reduce((sum, o) => sum + Number(o.amount_ars), 0)
        return {
          slug: p.slug, name: p.name, billing_type: p.billing_type, on_sale: p.active,
          active: count('active'), trial: count('trial'), past_due: count('past_due'), cancelled: count('cancelled'),
          mrr_ars: mrr, one_time_month_ars: oneTime,
          new_this_month: mine.filter(e => inMonth(e.created_at)).length,
          churned_this_month: mine.filter(e => ['cancelled', 'expired'].includes(e.status) && inMonth(e.updated_at)).length,
        }
      })
      const recent_orders = orders
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 20)
        .map(o => ({ id: o.id, product_slug: o.product_slug, email: o.email, billing_type: o.billing_type, status: o.status, amount_ars: o.amount_ars, created_at: o.created_at, paid_at: o.paid_at }))
      return { products, recent_orders }
    },

    async adminSubscribers({ product, q, status, limit, offset }) {
      const now = clock()
      const effective = e => {
        const alive = !e.valid_until || new Date(e.valid_until) > now
        if (e.status === 'active' && alive) return 'active'
        if (e.status === 'trial' && e.valid_until && alive) return 'trial'
        if (e.status === 'past_due' && e.valid_until && alive) return 'past_due'
        return 'cancelled'
      }
      const expiring = (e, st) =>
        ['active', 'trial', 'past_due'].includes(st) && e.valid_until && new Date(e.valid_until) < new Date(now.getTime() + 7 * 86_400_000)
      const all = [...db.entitlements.values()]
        .map(e => ({ e, st: effective(e) }))
        .filter(({ e }) => !product || e.product_slug === product)
        .filter(({ e }) => !q || e.email.includes(q))
        .filter(({ e, st }) => !status || st === status || (status === 'expiring' && expiring(e, st)))
        .sort((a, b) =>
          status === 'expiring'
            ? new Date(a.e.valid_until) - new Date(b.e.valid_until)
            : String(b.e.updated_at).localeCompare(String(a.e.updated_at)) || a.e.email.localeCompare(b.e.email))
      const rows = all.slice(offset, offset + Math.min(Math.max(limit, 1), 100)).map(({ e, st }) => {
        const o = db.orders.get(e.source_order_id)
        return {
          email: e.email, product_slug: e.product_slug, status: st, raw_status: e.status,
          valid_until: e.valid_until || null, source: e.source || 'mp', note: e.note || null,
          created_at: e.created_at, updated_at: e.updated_at,
          order_status: o ? o.status : null, amount_ars: o ? o.amount_ars : null, has_mp: Boolean(o && o.mp_preapproval_id),
        }
      })
      return { total: all.length, rows }
    },
    async logAdminAction(row) { db.adminLog.push({ at: clock().toISOString(), ...row }) },
    async listAdminLog(limit) { return db.adminLog.slice(-limit).reverse().map(clone) },

    // ── CRM ──
    async crmList() {
      return {
        products: [...db.crmProducts.values()].map(clone),
        log: [...db.crmLog].reverse().map(clone),
        creatives: [...db.crmCreatives].reverse().map(clone),
      }
    },
    async oficinaList() {
      return {
        oficinas: [...db.oficinas.values()].sort((a, b) => a.sort_order - b.sort_order).map(clone),
        tasks: [...db.oficinaTasks].reverse().map(clone),
        log: [...db.oficinaLog].reverse().map(clone),
        notes: db.oficinaNotes.map(({ content, hash, ...n }) => clone(n)),
      }
    },
    async oficinaGet(slug) { return clone(db.oficinas.get(slug)) },
    async oficinaUpsert(row) {
      const prev = db.oficinas.get(row.slug)
      db.oficinas.set(row.slug, { state_since: clock().toISOString(), ...(prev || {}), ...row })
    },
    async oficinaUpdate(slug, patch) { const o = db.oficinas.get(slug); if (o) Object.assign(o, patch) },
    async oficinaInsertLog(row) {
      const id = db.oficinaLog.reduce((m, l) => Math.max(m, l.id), 0) + 1
      db.oficinaLog.push({ id, at: clock().toISOString(), ...row })
    },
    async oficinaDeleteLog(id) { db.oficinaLog = db.oficinaLog.filter(l => l.id !== id) },
    async oficinaGetTask(id) { return clone(db.oficinaTasks.find(t => t.id === id)) },
    async oficinaInsertTask(row) {
      const id = db.oficinaTasks.reduce((m, t) => Math.max(m, t.id), 0) + 1
      db.oficinaTasks.push({ id, done: false, blocked: false, done_at: null, agent_status: '', agent_output: '', agent_branch: '', agent_cost_usd: null, agent_at: null, created_at: clock().toISOString(), ...row })
      return id
    },
    async oficinaUpdateTask(id, patch) { const t = db.oficinaTasks.find(x => x.id === id); if (t) Object.assign(t, patch) },
    async oficinaDeleteTask(id) { db.oficinaTasks = db.oficinaTasks.filter(t => t.id !== id) },
    async oficinaNoteGet(id) { return clone(db.oficinaNotes.find(n => n.id === id)) },
    async oficinaNoteHashes() { return db.oficinaNotes.map(n => ({ path: n.path, hash: n.hash })) },
    async oficinaNotesUpsert(rows) {
      for (const r of rows) {
        const prev = db.oficinaNotes.find(n => n.path === r.path)
        if (prev) Object.assign(prev, r)
        else db.oficinaNotes.push({ id: db.oficinaNotes.reduce((m, n) => Math.max(m, n.id), 0) + 1, ...r })
      }
    },
    async oficinaNotesDelete(paths) { db.oficinaNotes = db.oficinaNotes.filter(n => !paths.includes(n.path)) },
    async entitlementCounts() {
      const out = {}
      for (const e of db.entitlements.values()) {
        if (!['active', 'trial', 'past_due'].includes(e.status)) continue
        const c = out[e.product_slug] || (out[e.product_slug] = { active: 0, trial: 0, past_due: 0 })
        c[e.status] += 1
      }
      return out
    },
    async prospectList() { return db.prospects.map(clone) },
    async prospectGet(id) { return clone(db.prospects.find(p => p.id === id)) },
    async prospectInsert(rows) {
      for (const r of rows) {
        const id = db.prospects.reduce((m, p) => Math.max(m, p.id), 0) + 1
        db.prospects.push({ id, stage: 'nuevo', followups: 0, first_contact_at: null, last_contact_at: null, replied_at: null, next_follow_up: null, created_at: clock().toISOString(), ...r })
      }
    },
    async prospectUpdate(id, patch) { Object.assign(db.prospects.find(p => p.id === id), patch) },
    async prospectDelete(id) { db.prospects = db.prospects.filter(p => p.id !== id) },
    async prospectBetaLinks() { return { ...db.betaLinks } },
    async prospectSetBeta(slug, url) { db.betaLinks[slug] = url },
    async crmConsultasList(author) {
      return db.crmConsultas.filter(c => !author || c.author_email === author).reverse().map(clone)
    },
    async crmGetConsulta(id) { return clone(db.crmConsultas.find(c => c.id === id)) },
    async crmInsertConsulta(row) {
      const id = db.crmConsultas.reduce((m, c) => Math.max(m, c.id), 0) + 1
      db.crmConsultas.push({ id, created_at: clock().toISOString(), answer: '', status: 'abierta', answered_at: null, closed_at: null, ...row })
      return id
    },
    async crmUpdateConsulta(id, patch) { const c = db.crmConsultas.find(x => x.id === id); if (c) Object.assign(c, patch) },
    async crmGetProduct(slug) { return clone(db.crmProducts.get(slug)) },
    async crmUpsertProduct(row) { db.crmProducts.set(row.slug, { ...(db.crmProducts.get(row.slug) || {}), ...row }) },
    async crmUpdateProduct(slug, patch) { const p = db.crmProducts.get(slug); if (p) Object.assign(p, patch) },
    async crmInsertLog(row) { db.crmLog.push({ id: db.crmLog.length + 1, at: clock().toISOString(), ...row }) },
    async crmDeleteLog(id) { db.crmLog = db.crmLog.filter(l => l.id !== id) },
    async crmInsertCreative(row) {
      const id = db.crmCreatives.reduce((m, c) => Math.max(m, c.id), 0) + 1
      db.crmCreatives.push({ id, created_at: clock().toISOString(), ...row })
      return id
    },
    async crmUpdateCreative(id, row) {
      const c = db.crmCreatives.find(x => x.id === id)
      if (c) Object.assign(c, row)
    },
    async crmDeleteCreative(id) { db.crmCreatives = db.crmCreatives.filter(c => c.id !== id) },

    async dueOrders(limit) {
      const now = clock().getTime()
      const DAY = 86_400_000
      return [...db.entitlements.values()]
        .filter(e => ['trial', 'active', 'past_due'].includes(e.status) && e.valid_until)
        .filter(e => {
          const t = new Date(e.valid_until).getTime()
          return t < now + DAY && t > now - 7 * DAY
        })
        .sort((a, b) => new Date(a.valid_until) - new Date(b.valid_until))
        .map(e => db.orders.get(e.source_order_id))
        .filter(o => o && o.billing_type === 'subscription' && o.mp_preapproval_id)
        .slice(0, Math.min(Math.max(limit, 1), 200))
        .map(clone)
    },

    async maintenance() {
      const now = clock().getTime()
      let expired = 0
      for (const e of db.entitlements.values()) {
        if (['trial', 'active', 'past_due'].includes(e.status) && e.valid_until && new Date(e.valid_until).getTime() < now - 7 * 86_400_000) {
          e.status = 'expired'
          expired += 1
        }
      }
      return { events_deleted: 0, rate_limits_deleted: 0, entitlements_expired: expired, orders_failed: 0 }
    },

    async signDownload(bucket, path, expiresIn) {
      db.signed.push({ bucket, path, expiresIn })
      return `https://signed.example/${bucket}/${path}?exp=${expiresIn}`
    },

    async verifyUser(token) { return users[token] || null },
  }
}
