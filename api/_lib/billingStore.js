// Acceso a Supabase (service role, solo server) para el billing.
// Los tests usan un store en memoria con la misma interfaz
// (tests/helpers/memoryStore.js).

const DB_TIMEOUT_MS = 4000

const fail = (what, error) => { throw new Error(`Supabase ${what}: ${error.message}`) }

export async function createSupabaseStore({ url, serviceRoleKey }) {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init = {}) => fetch(input, { ...init, signal: init.signal || AbortSignal.timeout(DB_TIMEOUT_MS) }),
    },
  })

  async function one(query, what) {
    const { data, error } = await query.maybeSingle()
    if (error) fail(what, error)
    return data || null
  }

  async function many(query, what) {
    const { data, error } = await query
    if (error) fail(what, error)
    return data || []
  }

  return {
    // ── Productos ──
    getProduct: slug => one(client.from('billing_products').select('*').eq('slug', slug), 'getProduct'),
    listProducts: () => many(client.from('billing_products').select('*').order('created_at'), 'listProducts'),
    async updateProductPrice(slug, priceArs) {
      const { error } = await client.from('billing_products').update({ price_ars: priceArs }).eq('slug', slug)
      if (error) fail('updateProductPrice', error)
    },

    // ── Pedidos ──
    async createOrder(row) {
      const { data, error } = await client.from('billing_orders').insert(row).select().single()
      if (error) fail('createOrder', error)
      return data
    },
    async updateOrder(id, patch) {
      const { error } = await client.from('billing_orders').update(patch).eq('id', id)
      if (error) fail('updateOrder', error)
    },
    getOrder: id => one(client.from('billing_orders').select('*').eq('id', id), 'getOrder'),
    findOrderByPreapproval: id =>
      one(client.from('billing_orders').select('*').eq('mp_preapproval_id', id), 'findOrderByPreapproval'),

    // ── Permisos ──
    getEntitlement: (email, productSlug) =>
      one(
        client.from('billing_entitlements').select('*').eq('email', email).eq('product_slug', productSlug),
        'getEntitlement',
      ),
    async upsertEntitlement(row) {
      const { error } = await client.from('billing_entitlements').upsert(row, { onConflict: 'email,product_slug' })
      if (error) fail('upsertEntitlement', error)
    },

    // ── Eventos del webhook ──
    // Inserta el evento si no existe y devuelve si ya se había procesado.
    async claimEvent({ id, type, data_id }) {
      const { error } = await client
        .from('billing_webhook_events')
        .upsert({ id, type, data_id }, { onConflict: 'id', ignoreDuplicates: true })
      if (error) fail('claimEvent', error)
      const row = await one(client.from('billing_webhook_events').select('processed_at').eq('id', id), 'claimEvent')
      return { processed: Boolean(row && row.processed_at) }
    },
    async markEventProcessed(id) {
      const { error } = await client
        .from('billing_webhook_events')
        .update({ processed_at: new Date().toISOString() })
        .eq('id', id)
      if (error) fail('markEventProcessed', error)
    },

    // ── Escala: todo se calcula en la base (ver billing.sql) ──
    // Cuenta un intento y dice si sigue dentro del límite.
    async rateHit(key, limit, windowSeconds) {
      const { data, error } = await client.rpc('billing_rate_hit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds })
      if (error) fail('rateHit', error)
      return data === true
    },
    // { products: [...], recent_orders: [...] } del mes que empieza en `monthStart`.
    async adminSummary(monthStart) {
      const { data, error } = await client.rpc('billing_admin_summary', { p_month_start: monthStart.toISOString() })
      if (error) fail('adminSummary', error)
      return data || { products: [], recent_orders: [] }
    },
    // Suscripciones con permiso por vencer, para volver a consultarlas en MP.
    async dueOrders(limit) {
      const { data, error } = await client.rpc('billing_due_orders', { p_limit: limit })
      if (error) fail('dueOrders', error)
      return data || []
    },
    // Listado para /admin: { total, rows } (ver billing_admin_subscribers).
    async adminSubscribers({ product, q, status, limit, offset }) {
      const { data, error } = await client.rpc('billing_admin_subscribers', {
        p_product: product || null, p_q: q || null, p_status: status || null, p_limit: limit, p_offset: offset,
      })
      if (error) fail('adminSubscribers', error)
      return data || { total: 0, rows: [] }
    },
    async logAdminAction(row) {
      const { error } = await client.from('billing_admin_log').insert(row)
      if (error) fail('logAdminAction', error)
    },
    listAdminLog: limit =>
      many(client.from('billing_admin_log').select('at,admin_email,action,product_slug,target_email,detail').order('at', { ascending: false }).limit(limit), 'listAdminLog'),

    // ── CRM (fichas, bitácora, publicidad) ──
    async crmList() {
      const [products, log, creatives] = await Promise.all([
        many(client.from('crm_products').select('*').order('sort_order').order('name'), 'crmProducts'),
        many(client.from('crm_log').select('*').order('at', { ascending: false }).limit(300), 'crmLog'),
        many(client.from('crm_creatives').select('*').order('created_at', { ascending: false }).limit(500), 'crmCreatives'),
      ])
      return { products, log, creatives }
    },
    // ── Oficina ──
    async oficinaList() {
      const [oficinas, tasks, log, notes] = await Promise.all([
        many(client.from('crm_oficinas').select('*').order('sort_order').order('name'), 'oficinas'),
        many(client.from('crm_oficina_tasks').select('*').order('created_at', { ascending: false }).limit(1000), 'oficinaTasks'),
        many(client.from('crm_oficina_log').select('*').order('at', { ascending: false }).limit(600), 'oficinaLog'),
        many(client.from('crm_oficina_notes').select('id,oficina_slug,path,title,vault,mtime').order('title').limit(5000), 'oficinaNotes'),
      ])
      return { oficinas, tasks, log, notes }
    },
    oficinaGet: slug => one(client.from('crm_oficinas').select('*').eq('slug', slug), 'oficinaGet'),
    async oficinaUpsert(row) {
      const { error } = await client.from('crm_oficinas').upsert(row, { onConflict: 'slug' })
      if (error) fail('oficinaUpsert', error)
    },
    async oficinaUpdate(slug, patch) {
      const { error } = await client.from('crm_oficinas').update(patch).eq('slug', slug)
      if (error) fail('oficinaUpdate', error)
    },
    async oficinaInsertLog(row) {
      const { error } = await client.from('crm_oficina_log').insert(row)
      if (error) fail('oficinaInsertLog', error)
    },
    async oficinaDeleteLog(id) {
      const { error } = await client.from('crm_oficina_log').delete().eq('id', id)
      if (error) fail('oficinaDeleteLog', error)
    },
    oficinaGetTask: id => one(client.from('crm_oficina_tasks').select('*').eq('id', id), 'oficinaGetTask'),
    async oficinaInsertTask(row) {
      const { data, error } = await client.from('crm_oficina_tasks').insert(row).select('id').single()
      if (error) fail('oficinaInsertTask', error)
      return data.id
    },
    async oficinaUpdateTask(id, patch) {
      const { error } = await client.from('crm_oficina_tasks').update(patch).eq('id', id)
      if (error) fail('oficinaUpdateTask', error)
    },
    async oficinaDeleteTask(id) {
      const { error } = await client.from('crm_oficina_tasks').delete().eq('id', id)
      if (error) fail('oficinaDeleteTask', error)
    },
    oficinaNoteGet: id => one(client.from('crm_oficina_notes').select('*').eq('id', id), 'oficinaNoteGet'),
    oficinaNoteHashes: () => many(client.from('crm_oficina_notes').select('path,hash').limit(20000), 'oficinaNoteHashes'),
    async oficinaNotesUpsert(rows) {
      const { error } = await client.from('crm_oficina_notes').upsert(rows, { onConflict: 'path' })
      if (error) fail('oficinaNotesUpsert', error)
    },
    async oficinaNotesDelete(paths) {
      for (let i = 0; i < paths.length; i += 200) {
        const { error } = await client.from('crm_oficina_notes').delete().in('path', paths.slice(i, i + 200))
        if (error) fail('oficinaNotesDelete', error)
      }
    },
    // { [product_slug]: { active, trial, past_due } } — solo conteos, sin emails.
    async entitlementCounts() {
      const rows = await many(client.from('billing_entitlements').select('product_slug,status').in('status', ['active', 'trial', 'past_due']).limit(20000), 'entitlementCounts')
      const out = {}
      for (const r of rows) {
        const c = out[r.product_slug] || (out[r.product_slug] = { active: 0, trial: 0, past_due: 0 })
        c[r.status] += 1
      }
      return out
    },
    // ── Consultas de la vendedora ──
    // author = email para traer solo las de esa persona; null trae todas (admin).
    crmConsultasList: author => {
      let q = client.from('crm_consultas').select('*').order('created_at', { ascending: false }).limit(300)
      if (author) q = q.eq('author_email', author)
      return many(q, 'crmConsultasList')
    },
    crmGetConsulta: id => one(client.from('crm_consultas').select('*').eq('id', id), 'crmGetConsulta'),
    async crmInsertConsulta(row) {
      const { data, error } = await client.from('crm_consultas').insert(row).select('id').single()
      if (error) fail('crmInsertConsulta', error)
      return data.id
    },
    async crmUpdateConsulta(id, patch) {
      const { error } = await client.from('crm_consultas').update(patch).eq('id', id)
      if (error) fail('crmUpdateConsulta', error)
    },
    // ── Prospectos ──
    prospectList: () => many(client.from('crm_prospects').select('*').order('created_at').limit(2000), 'prospectList'),
    prospectGet: id => one(client.from('crm_prospects').select('*').eq('id', id), 'prospectGet'),
    async prospectInsert(rows) {
      const { error } = await client.from('crm_prospects').insert(rows)
      if (error) fail('prospectInsert', error)
    },
    async prospectUpdate(id, patch) {
      const { error } = await client.from('crm_prospects').update(patch).eq('id', id)
      if (error) fail('prospectUpdate', error)
    },
    async prospectDelete(id) {
      const { error } = await client.from('crm_prospects').delete().eq('id', id)
      if (error) fail('prospectDelete', error)
    },
    async prospectBetaLinks() {
      const rows = await many(client.from('crm_beta_links').select('*'), 'prospectBetaLinks')
      return Object.fromEntries(rows.map(r => [r.product_slug, r.url]))
    },
    async prospectSetBeta(slug, url) {
      const { error } = await client.from('crm_beta_links').upsert({ product_slug: slug, url }, { onConflict: 'product_slug' })
      if (error) fail('prospectSetBeta', error)
    },
    crmGetProduct: slug => one(client.from('crm_products').select('slug').eq('slug', slug), 'crmGetProduct'),
    async crmUpsertProduct(row) {
      const { error } = await client.from('crm_products').upsert(row, { onConflict: 'slug' })
      if (error) fail('crmUpsertProduct', error)
    },
    async crmUpdateProduct(slug, patch) {
      const { error } = await client.from('crm_products').update(patch).eq('slug', slug)
      if (error) fail('crmUpdateProduct', error)
    },
    async crmInsertLog(row) {
      const { error } = await client.from('crm_log').insert(row)
      if (error) fail('crmInsertLog', error)
    },
    async crmDeleteLog(id) {
      const { error } = await client.from('crm_log').delete().eq('id', id)
      if (error) fail('crmDeleteLog', error)
    },
    async crmInsertCreative(row) {
      const { data, error } = await client.from('crm_creatives').insert(row).select('id').single()
      if (error) fail('crmInsertCreative', error)
      return data.id
    },
    async crmUpdateCreative(id, row) {
      const { error } = await client.from('crm_creatives').update(row).eq('id', id)
      if (error) fail('crmUpdateCreative', error)
    },
    async crmDeleteCreative(id) {
      const { error } = await client.from('crm_creatives').delete().eq('id', id)
      if (error) fail('crmDeleteCreative', error)
    },

    // Limpieza diaria. Devuelve cuánto limpió.
    async maintenance() {
      const { data, error } = await client.rpc('billing_maintenance')
      if (error) fail('maintenance', error)
      return data || {}
    },

    // ── Storage ──
    async signDownload(bucket, path, expiresIn) {
      const { data, error } = await client.storage.from(bucket).createSignedUrl(path, expiresIn)
      if (error) fail('signed URL', error)
      return data.signedUrl
    },

    // ── Auth (panel /admin) ──
    // Valida el JWT contra Supabase Auth; null si no es válido.
    async verifyUser(accessToken) {
      const { data, error } = await client.auth.getUser(accessToken)
      if (error || !data || !data.user) return null
      return data.user
    },
  }
}
