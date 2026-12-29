import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageMeta } from '../../lib/seo';
import { adminRequest, fetchAdminSummary, getAdminClient } from '../../lib/adminAuth';
import { formatArs } from '../../data/products';
import { BODY, CREAM, CREAM_85, DISPLAY, GOLD, h1, h2 } from '../../components/ui/pageStyles';
import AdminShell, { LINE, NAVY } from './AdminShell';
import Subscribers from './Subscribers';
import Settings from './Settings';
import Crm from './Crm';
import Ads from './Ads';
import Apps from './Apps';
import Practica from './Practica';
import Consultas from './Consultas';
import Prospectos from './Prospectos';
import Oficina from '../oficina/Oficina';
import { Btn, Notice } from './adminUi';

// /admin — panel de gestión (Productos | Publicidad | Cobros | Suscriptores | Ajustes). Sin sesión o sin permiso (el servidor
// responde 404) vuelve a la home sin explicar por qué.

const TABS = [['oficina', 'Oficina'], ['prospectos', 'Prospectos'], ['productos', 'Productos'], ['apps', 'Apps'], ['practica', 'Práctica'], ['publicidad', 'Publicidad'], ['consultas', 'Consultas'], ['resumen', 'Cobros'], ['suscriptores', 'Suscriptores'], ['ajustes', 'Ajustes']];
// La vendedora (VENDEDORA_EMAILS) solo ve las apps y la publicidad: nada de cobros ni ingresos.
const TABS_VENDEDORA = [['apps', 'Apps'], ['practica', 'Práctica'], ['publicidad', 'Publicidad'], ['consultas', 'Consultas']];
const TAB_ICONS = {
  oficina: '<path d="M3 3h18v18H3zM12 3v10M3 12h9M15 21v-4h4"/>',
  prospectos: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  productos: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  practica: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  publicidad: '<path d="M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1zM15 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>',
  resumen: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  suscriptores: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.3 3.3 0 010 6.2M18 14.8c2 .6 3.3 2.2 3.5 5"/>',
  consultas: '<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
};
const TYPE_LABEL = { subscription: 'Suscripción', one_time: 'Pago único' };
const ORDER_STATUS = {
  created: 'Iniciado',
  failed: 'Falló',
  pending: 'Pendiente',
  authorized: 'Autorizada',
  paused: 'Pausada',
  cancelled: 'Cancelado',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  refunded: 'Reembolsado',
};

const dateFmt = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
  timeZone: 'America/Argentina/San_Juan',
});
const formatDate = iso => (iso ? dateFmt.format(new Date(iso)) : '—');
const monthName = iso =>
  new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'America/Argentina/San_Juan' }).format(new Date(iso));

const cell = { padding: '14px 12px', borderBottom: `1px solid ${LINE}`, textAlign: 'left', verticalAlign: 'top' };
const num = { ...cell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const th = { ...cell, fontFamily: DISPLAY, fontWeight: 500, color: CREAM_85, whiteSpace: 'nowrap' };

function Kpi({ label, value, accent = false, wide = false }) {
  return (
    <div className={wide ? 'adm-kpi adm-kpi--wide' : 'adm-kpi'} style={{ background: NAVY, border: `1px solid ${LINE}`, borderRadius: 16, padding: '20px 22px' }}>
      <p style={{ margin: 0, color: CREAM_85, fontSize: '1rem' }}>{label}</p>
      <p style={{ margin: '8px 0 0', fontFamily: DISPLAY, fontWeight: 700, fontSize: accent ? 'clamp(1.8rem, 5vw, 2.4rem)' : '2rem', lineHeight: 1.1, color: accent ? GOLD : CREAM, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
        {value}
      </p>
    </div>
  );
}

function Empty({ children }) {
  return <p style={{ color: CREAM_85, margin: 0, padding: '20px 0', borderTop: `1px solid ${LINE}` }}>{children}</p>;
}

function ProductsTable({ products }) {
  if (products.length === 0) return <Empty>Todavía no hay productos cargados en billing_products.</Empty>;
  return (
    <table className="adm-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th style={th}>Producto</th>
          <th style={th}>Cobro</th>
          <th style={{ ...th, textAlign: 'right' }}>Activos</th>
          <th style={{ ...th, textAlign: 'right' }}>En prueba</th>
          <th style={{ ...th, textAlign: 'right' }}>Morosos</th>
          <th style={{ ...th, textAlign: 'right' }}>Cancelados</th>
          <th style={{ ...th, textAlign: 'right' }}>Altas / bajas del mes</th>
          <th style={{ ...th, textAlign: 'right' }}>Ingreso del mes</th>
        </tr>
      </thead>
      <tbody>
        {products.map(p => (
          <tr key={p.slug}>
            <td data-label="Producto" style={{ ...cell, fontFamily: DISPLAY, fontWeight: 500 }}><span>
              {p.name}
              {!p.on_sale && <span style={{ color: CREAM_85, fontFamily: BODY, fontWeight: 400 }}> · pausado</span>}
            </span></td>
            <td data-label="Cobro" style={cell}><span>{TYPE_LABEL[p.billing_type] || p.billing_type}</span></td>
            <td data-label="Activos" style={num}><span>{p.active}</span></td>
            <td data-label="En prueba" style={num}><span>{p.trial}</span></td>
            <td data-label="Morosos" style={num}><span>{p.past_due}</span></td>
            <td data-label="Cancelados" style={num}><span>{p.cancelled}</span></td>
            <td data-label="Altas / bajas del mes" style={num}><span>{p.new_this_month} / {p.churned_this_month}</span></td>
            <td data-label="Ingreso del mes" style={num}><span>
              {formatArs(p.billing_type === 'subscription' ? p.mrr_ars : p.one_time_month_ars)}
              {p.billing_type === 'subscription' && <span style={{ color: CREAM_85 }}> recurrente</span>}
            </span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OrdersTable({ orders, names }) {
  if (orders.length === 0) return <Empty>Todavía no hay pedidos.</Empty>;
  return (
    <table className="adm-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th style={th}>Fecha</th>
          <th style={th}>Producto</th>
          <th style={th}>Email</th>
          <th style={th}>Estado</th>
          <th style={{ ...th, textAlign: 'right' }}>Monto</th>
        </tr>
      </thead>
      <tbody>
        {orders.map(o => (
          <tr key={o.id}>
            <td data-label="Fecha" style={{ ...cell, whiteSpace: 'nowrap' }}><span>{formatDate(o.created_at)}</span></td>
            <td data-label="Producto" style={cell}><span>
              {names[o.product_slug] || o.product_slug}
              <span style={{ color: CREAM_85 }}> · {TYPE_LABEL[o.billing_type] || o.billing_type}</span>
            </span></td>
            <td data-label="Email" style={{ ...cell, overflowWrap: 'anywhere' }}><span>{o.email}</span></td>
            <td data-label="Estado" style={cell}><span>{ORDER_STATUS[o.status] || o.status}</span></td>
            <td data-label="Monto" style={num}><span>{formatArs(o.amount_ars)}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Admin() {
  usePageMeta('/admin');
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [email, setEmail] = useState('');
  const [client, setClient] = useState(null);
  const [tab, setTab] = useState('oficina');
  const tabsRef = useRef(null);
  // En el celular el menú se desliza: deja la pestaña activa a la vista.
  useEffect(() => {
    const bar = tabsRef.current;
    const list = data && data.role === 'vendedora' ? TABS_VENDEDORA : TABS;
    const on = bar && bar.children[list.findIndex(([id]) => id === tab)];
    if (!bar || !on || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [tab, data]);
  const [crm, setCrm] = useState(null);
  const [crmError, setCrmError] = useState('');
  const [adsProduct, setAdsProduct] = useState('');

  useEffect(() => {
    let cancelled = false;
    const goHome = () => { if (!cancelled) navigate('/', { replace: true }); };
    (async () => {
      const pending = getAdminClient();
      if (!pending) return goHome();
      const c = await pending;
      const { data: auth } = await c.auth.getSession();
      const session = auth && auth.session;
      if (!session) return goHome();
      const summary = await fetchAdminSummary(session.access_token).catch(() => null);
      if (!summary) {
        await c.auth.signOut().catch(() => {});
        return goHome();
      }
      if (cancelled) return;
      setClient(c);
      setEmail(session.user && session.user.email);
      if (summary.role === 'vendedora') setTab('apps');
      setData(summary);
    })();
    return () => { cancelled = true; };
  }, [navigate]);

  const reloadCrm = useCallback(async () => {
    if (!client) return;
    try {
      setCrm(await adminRequest(client, 'crm'));
      setCrmError('');
    } catch (err) {
      setCrmError(err.message);
    }
  }, [client]);
  useEffect(() => { reloadCrm(); }, [reloadCrm]);

  function openAds(slug) {
    setAdsProduct(slug);
    setTab('publicidad');
  }

  // Avisos en el menú: al admin le marcan las consultas por responder; a la vendedora, las ya respondidas.
  const consultasList = (crm && crm.consultas) || [];
  const badgeFor = id => (id === 'consultas'
    ? consultasList.filter(c => c.status === (data && data.role === 'vendedora' ? 'respondida' : 'abierta')).length
    : 0);

  async function logout() {
    if (client) await client.auth.signOut().catch(() => {});
    navigate('/', { replace: true });
  }

  // Mientras verifica: pantalla vacía (no anticipa nada del panel).
  if (!data) return <div style={{ minHeight: '100vh', background: '#0A0E1A' }} />;

  const isSeller = data.role === 'vendedora';
  const tabs = isSeller ? TABS_VENDEDORA : TABS;
  const t = data.totals || {};
  const products = data.products || [];
  const names = Object.fromEntries(products.map(p => [p.slug, p.name]));
  const hasOneTime = products.some(p => p.billing_type === 'one_time');

  return (
    <AdminShell
      right={
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <span className="adm-user" style={{ color: CREAM_85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
          <button
            type="button"
            className="adm-logout-top"
            onClick={logout}
            style={{ fontFamily: DISPLAY, fontWeight: 500, fontSize: '1rem', color: CREAM, background: 'transparent', border: `1px solid ${LINE}`, borderRadius: 100, padding: '10px 18px', cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            Salir
          </button>
        </div>
      }
    >
      <style>{`
        .adm-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
        .adm-kpi--wide { grid-column: span 2; }
        .adm-layout { max-width: 1400px; margin: 0 auto; padding: 40px 32px 80px; display: grid; grid-template-columns: 236px minmax(0, 1fr); gap: 40px; align-items: start; }
        .adm-content { min-width: 0; max-width: 1120px; }
        .adm-side {
          position: sticky; top: 24px; display: flex; flex-direction: column; gap: 4px; padding: 14px;
          background: linear-gradient(180deg, ${NAVY}, rgba(26, 26, 46, 0.55)); border: 1px solid ${LINE}; border-radius: 22px;
          box-shadow: 0 30px 50px -36px rgba(0, 0, 0, 0.9);
        }
        .adm-side button {
          display: flex; align-items: center; gap: 12px; width: 100%; height: 46px; padding: 0 14px; border: 0; border-radius: 14px;
          background: none; color: ${CREAM_85}; font: 500 15px ${BODY}; text-align: left; cursor: pointer; transition: background 0.15s, color 0.15s;
        }
        .adm-side button:hover:not(.on) { background: rgba(240, 231, 213, 0.06); color: ${CREAM}; }
        .adm-side button.on { background: rgba(212, 175, 55, 0.12); color: ${GOLD}; font-weight: 600; box-shadow: inset 3px 0 0 ${GOLD}; }
        .adm-side button.adm-side-out { margin-top: 10px; border-top: 1px solid ${LINE}; border-radius: 0 0 14px 14px; height: 52px; }
        .adm-badge { margin-left: auto; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 100px; background: ${GOLD}; color: #0A0E1A; font: 700 12px/20px ${BODY}; text-align: center; }
        .adm-bottom button { position: relative; }
        .adm-bottom .adm-badge { position: absolute; top: 2px; right: 14px; margin: 0; }
        .adm-side button svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: 0 0 auto; }
        @media (max-width: 860px) {
          .adm-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        .adm-bottom { display: none; }
        @media (min-width: 721px) { .adm-logout-top { display: none !important; } }
        @media (max-width: 720px) {
          .adm-layout { display: block; padding: 32px 16px 120px; }
          .adm-side { display: none; }
          .adm-bottom {
            display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; overflow-x: auto; scrollbar-width: none;
            -webkit-overflow-scrolling: touch; scroll-snap-type: x proximity;
            background: rgba(10, 14, 26, 0.88); backdrop-filter: blur(18px) saturate(140%); -webkit-backdrop-filter: blur(18px) saturate(140%);
            border-top: 1px solid ${LINE}; border-radius: 22px 22px 0 0; padding: 6px 6px calc(8px + env(safe-area-inset-bottom, 0px));
            box-shadow: 0 -18px 40px -22px rgba(0, 0, 0, 0.9);
          }
          .adm-bottom::-webkit-scrollbar { display: none; }
          .adm-bottom button {
            flex: 1 0 auto; min-width: 76px; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 10px 6px;
            background: none; border: 0; border-radius: 16px; color: ${CREAM_85}; font: 500 11.5px ${BODY}; cursor: pointer; scroll-snap-align: center;
            -webkit-tap-highlight-color: transparent; transition: color 0.15s, background 0.15s;
          }
          .adm-bottom button svg { width: 22px; height: 22px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
          .adm-bottom button.on { color: ${GOLD}; background: rgba(212, 175, 55, 0.12); font-weight: 600; }
        }
        @media (max-width: 640px) {
          .adm-user { display: none; }
          .adm-table thead { display: none; }
          .adm-table, .adm-table tbody, .adm-table tr, .adm-table td { display: block; width: 100%; box-sizing: border-box; }
          .adm-table tr { border: 1px solid ${LINE}; border-radius: 12px; padding: 6px 14px; margin-bottom: 12px; background: ${NAVY}; }
          .adm-table td { border-bottom: 1px solid ${LINE} !important; padding: 10px 0 !important; text-align: right !important; display: flex; justify-content: space-between; gap: 16px; }
          .adm-table td:last-child { border-bottom: none !important; }
          .adm-table td::before { content: attr(data-label); color: ${CREAM_85}; text-align: left; flex: 0 0 auto; }
          .adm-table td > span { min-width: 0; overflow-wrap: anywhere; }
        }
      `}</style>

      <section className="adm-layout">
        <nav className="adm-side" aria-label="Secciones">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: TAB_ICONS[id] }} />
              {label}
              {badgeFor(id) > 0 && <b className="adm-badge" aria-label={`${badgeFor(id)} pendientes`}>{badgeFor(id)}</b>}
            </button>
          ))}
          <button type="button" className="adm-side-out" onClick={logout}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 16l-4-4 4-4M6 12h10"/></svg>
            Salir
          </button>
        </nav>
        <nav className="adm-bottom" aria-label="Secciones" ref={tabsRef}>
          {tabs.map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); window.scrollTo({ top: 0 }); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: TAB_ICONS[id] }} />
              {label}
              {badgeFor(id) > 0 && <b className="adm-badge" aria-label={`${badgeFor(id)} pendientes`}>{badgeFor(id)}</b>}
            </button>
          ))}
        </nav>
        <div className="adm-content">

        {(tab === 'productos' || tab === 'publicidad') && !crm && (
          crmError
            ? <Notice kind="error">{crmError}. Si recién se publicó esta versión, falta aplicar la migración del CRM.</Notice>
            : <p style={{ color: CREAM_85 }}>Cargando…</p>
        )}
        {tab === 'oficina' && !isSeller && client && (
          <>
            <p style={{ margin: '0 0 16px', color: CREAM_85 }}>
              También la podés abrir sola en <a href="/oficina" style={{ color: GOLD }}>rigelstudio.com.ar/oficina</a> e instalarla como app.
            </p>
            <Oficina client={client} />
          </>
        )}
        {tab === 'prospectos' && !isSeller && client && <Prospectos client={client} />}
        {tab === 'apps' && <Apps role={data.role} />}
        {tab === 'practica' && <Practica role={data.role} />}
        {tab === 'consultas' && <Consultas client={client} crm={crm} role={data.role} onReload={reloadCrm} />}
        {tab === 'productos' && !isSeller && crm && (
          <Crm client={client} crm={crm} billing={data.products} onReload={reloadCrm} onOpenAds={openAds} />
        )}
        {tab === 'publicidad' && crm && (
          <Ads key={adsProduct} client={client} crm={crm} onReload={reloadCrm} initialProduct={adsProduct} />
        )}

        {tab === 'resumen' && !isSeller && (
          <>
        <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)' }}>Cobros</h1>
        <p style={{ color: CREAM_85, margin: '12px 0 32px' }}>
          Altas y bajas de {monthName(data.month_start)} · actualizado {formatDate(data.generated_at)}
        </p>

        <div className="adm-kpis">
              <Kpi wide accent label="Ingreso mensual recurrente" value={formatArs(t.mrr_ars)} />
              <Kpi label="Clientes activos" value={t.active} />
              <Kpi label="En prueba" value={t.trial} />
              <Kpi label="Morosos" value={t.past_due} />
              <Kpi label="Cancelados" value={t.cancelled} />
              <Kpi label="Altas del mes" value={t.new_this_month} />
              <Kpi label="Bajas del mes" value={t.churned_this_month} />
              {hasOneTime && <Kpi wide label="Pagos únicos del mes" value={formatArs(t.one_time_month_ars)} />}
            </div>

            <h2 style={{ ...h2, fontSize: 'clamp(1.4rem, 3.5vw, 1.8rem)', margin: '56px 0 16px' }}>Por producto</h2>
            <ProductsTable products={data.products} />

            <h2 style={{ ...h2, fontSize: 'clamp(1.4rem, 3.5vw, 1.8rem)', margin: '56px 0 16px' }}>Últimos pedidos</h2>
            <OrdersTable orders={data.recent_orders} names={names} />
          </>
        )}

        {tab === 'suscriptores' && !isSeller && (
          <>
            <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)', marginBottom: 20 }}>Suscriptores</h1>
            <Subscribers client={client} products={data.products} />
          </>
        )}

        {tab === 'ajustes' && !isSeller && (
          <>
            <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)', marginBottom: 20 }}>Ajustes</h1>
            <Settings client={client} />
          </>
        )}
        </div>
      </section>
    </AdminShell>
  );
}
