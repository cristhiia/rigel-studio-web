import React, { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '../../lib/adminAuth';
import { CREAM, CREAM_85, DISPLAY, GOLD, h1 } from '../../components/ui/pageStyles';
import { PROSPECT_PRODUCTS, STAGES, messageFor, nextMessage, todayQueue, whatsappUrl } from '../../../api/_lib/prospectCore.js';
import { LINE, NAVY } from './AdminShell';
import { Badge, Btn, Field, Notice, inputStyle } from './adminUi';
import ProspectosInforme from './ProspectosInforme';
import { RUBROS, ZONAS } from '../../../api/_lib/prospectSearch.js';

// Prospectos: la tanda del día. El panel escribe el texto y abre WhatsApp; el envío lo hace la persona,
// desde el WhatsApp que tenga abierto en ese equipo.

const card = { background: NAVY, border: `1px solid ${LINE}`, borderRadius: 16, padding: '16px 18px', marginBottom: 12 };
const h2 = { fontFamily: DISPLAY, fontSize: '1.2rem', margin: '26px 0 12px', color: CREAM };
const row = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' };
const stageLabel = Object.fromEntries(STAGES);
const ORIGIN = 'https://rigelstudio.com.ar';

function Person({ p, betaLinks, run, busy }) {
  const suggested = nextMessage(p);
  const [kind, setKind] = useState(suggested);
  const [text, setText] = useState('');
  useEffect(() => { setKind(suggested); }, [suggested]);
  useEffect(() => { setText(kind ? messageFor(p, kind, { origin: ORIGIN, betaLinks }) : ''); }, [kind, p, betaLinks]);
  const [copied, setCopied] = useState(false);
  const copyAndOpen = () => {
    navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {});
    window.open(`https://ig.me/m/${p.instagram}`, '_blank', 'noopener');
  };
  const event = (name, ask) => { if (!ask || window.confirm(ask)) run({ action: 'prospect_event', id: p.id, event: name }); };
  const open = ['contactado', 'conversando'].includes(p.stage);
  const kinds = p.stage === 'conversando' ? [['demo', 'Mandar demo'], ...(betaLinks[p.product_slug] ? [['beta', 'Mandar beta']] : [])] : [];

  return (
    <article style={card}>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <b style={{ color: CREAM, fontFamily: DISPLAY, fontSize: '1.05rem' }}>{p.name}</b>
        <span style={row}><Badge>{PROSPECT_PRODUCTS[p.product_slug].name}</Badge><Badge color={GOLD}>{stageLabel[p.stage]}</Badge></span>
      </div>
      <p style={{ margin: '6px 0 0', color: CREAM_85, overflowWrap: 'anywhere' }}>
        {[p.contact_name, p.phone && `+${p.phone}`, p.instagram && `@${p.instagram}`, p.email, p.note].filter(Boolean).join(', ')}
      </p>
      {p.research && <p style={{ margin: '8px 0 0', color: CREAM_85, borderLeft: `2px solid ${GOLD}`, paddingLeft: 10, lineHeight: 1.5 }}>{p.research}</p>}
      {kinds.length > 1 && (
        <div style={{ ...row, marginTop: 10 }}>
          {kinds.map(([k, label]) => <Btn key={k} kind={kind === k ? 'primary' : 'ghost'} onClick={() => setKind(k)}>{label}</Btn>)}
        </div>
      )}
      {kind && (
        <>
          <textarea aria-label={`Mensaje para ${p.name}`} value={text} onChange={e => setText(e.target.value)} rows={8} style={{ ...inputStyle, marginTop: 10, resize: 'vertical', lineHeight: 1.5 }} />
          <div style={{ ...row, marginTop: 10 }}>
            {p.phone && <a href={whatsappUrl(p.phone, text)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}><Btn kind="primary">WhatsApp</Btn></a>}
            {p.instagram && <Btn kind={p.phone ? 'ghost' : 'primary'} onClick={copyAndOpen}>{copied ? 'Copiado, pegalo' : 'Instagram'}</Btn>}
            {p.email && <a href={`mailto:${p.email}?subject=${encodeURIComponent(`Para ${p.name}`)}&body=${encodeURIComponent(text)}`} style={{ textDecoration: 'none' }}><Btn kind={p.phone || p.instagram ? 'ghost' : 'primary'}>Correo</Btn></a>}
            <Btn disabled={busy} onClick={() => event('enviado')}>Ya lo mandé</Btn>
          </div>
        </>
      )}
      <div style={{ ...row, marginTop: 10 }}>
        {p.stage === 'contactado' && <Btn disabled={busy} onClick={() => event('respondio')}>Respondió</Btn>}
        {p.stage === 'conversando' && <Btn disabled={busy} onClick={() => event('beta')}>Tiene la beta</Btn>}
        {(p.stage === 'beta' || p.stage === 'conversando') && <Btn disabled={busy} onClick={() => event('cliente')}>Es cliente</Btn>}
        {open && <Btn disabled={busy} onClick={() => event('descartado')}>No le interesa</Btn>}
        {p.stage !== 'baja' && p.stage !== 'nuevo' && <Btn disabled={busy} onClick={() => event('baja', `¿${p.name} pidió que no le escriban? No se puede deshacer desde el panel.`)}>Pidió la baja</Btn>}
        {p.stage === 'nuevo' && <Btn kind="danger" disabled={busy} onClick={() => window.confirm(`¿Borrar ${p.name}?`) && run({ action: 'prospect_delete', id: p.id })}>Borrar</Btn>}
      </div>
    </article>
  );
}

function Search({ run, busy }) {
  const [rubro, setRubro] = useState('ropa');
  const [zona, setZona] = useState('gran');
  const [product, setProduct] = useState('rigel');
  const [results, setResults] = useState(null);
  const [note, setNote] = useState('');
  const pick = v => { setRubro(v); setResults(null); setNote(''); setProduct(v === 'ropa' || v === 'peluquerias' ? 'rigel' : v === 'kioscos' ? 'kioscopro' : 'gestionpro'); };
  const withContact = (results || []).filter(b => b.phone || b.email || b.instagram);
  const without = (results || []).filter(b => !b.phone && !b.email && !b.instagram);

  async function find(e) {
    e.preventDefault();
    setResults(null); setNote('');
    const out = await run({ action: 'prospect_search', rubro, zona });
    if (out) setResults(out.results);
  }
  async function save() {
    const out = await run({ action: 'prospect_import', product, rows: withContact });
    if (out) setNote(`Cargados: ${out.added}. Ya estaban: ${out.repeated}.`);
  }
  const select = (label, value, onChange, options) => (
    <Field label={label}>
      <select value={value} onChange={e => onChange(e.target.value)} style={inputStyle}>
        {Object.entries(options).map(([id, o]) => <option key={id} value={id}>{o.label || o.name}</option>)}
      </select>
    </Field>
  );

  return (
    <form onSubmit={find} style={card}>
      {select('Rubro', rubro, pick, RUBROS)}
      {select('Zona', zona, v => { setZona(v); setResults(null); }, ZONAS)}
      <Btn type="submit" kind="primary" disabled={busy}>{busy ? 'Buscando…' : 'Buscar'}</Btn>
      {results && (
        <div style={{ marginTop: 14 }}>
          <p style={{ color: CREAM, margin: '0 0 10px' }}>Encontré {results.length}: {withContact.length} con contacto y {without.length} sin contacto.</p>
          {withContact.length > 0 && (
            <>
              {select('Qué les vas a ofrecer', product, setProduct, PROSPECT_PRODUCTS)}
              <Btn kind="primary" disabled={busy} onClick={save}>Cargar los {withContact.length} con contacto</Btn>
            </>
          )}
          {note && <p role="status" style={{ color: CREAM_85 }}>{note}</p>}
          {without.length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', color: CREAM_85 }}>Sin contacto, para visitar ({without.length})</summary>
              {without.map((b, i) => (
                <p key={i} style={{ margin: '8px 0 0', color: CREAM_85 }}>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${b.note} San Juan`)}`} target="_blank" rel="noopener noreferrer" style={{ color: GOLD }}>{b.name}</a>
                  {b.note && `, ${b.note}`}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      <p style={{ color: CREAM_85, fontSize: '0.85rem', margin: '12px 0 0' }}>Datos: © colaboradores de OpenStreetMap.</p>
    </form>
  );
}

function BetaLink({ slug, value, run, busy }) {
  const [url, setUrl] = useState(value);
  useEffect(() => { setUrl(value); }, [value]);
  return (
    <Field label={`Beta de ${PROSPECT_PRODUCTS[slug].name}`}>
      <span style={{ ...row, flexWrap: 'nowrap' }}>
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" style={inputStyle} />
        <Btn disabled={busy || url === value} onClick={() => run({ action: 'prospect_beta_link', product: slug, url })}>Guardar</Btn>
      </span>
    </Field>
  );
}

export default function Prospectos({ client }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [product, setProduct] = useState('kioscopro');
  const [text, setText] = useState('');

  const load = useCallback(async () => {
    try { setData(await adminRequest(client, 'crm', { query: { view: 'prospectos' } })); }
    catch (err) { setError(err.message); }
  }, [client]);
  useEffect(() => { load(); }, [load]);

  async function run(body) {
    setBusy(true); setError(''); setNote('');
    try {
      const out = await adminRequest(client, 'crm', { method: 'POST', body });
      await load();
      return out;
    } catch (err) { setError(err.message); return null; }
    finally { setBusy(false); }
  }

  async function add(e) {
    e.preventDefault();
    const out = await run({ action: 'prospect_add', product, text });
    if (!out) return;
    setNote(`Cargados: ${out.added}. Repetidos: ${out.repeated}.${out.errors.length ? ` ${out.errors.join('. ')}.` : ''}`);
    if (!out.errors.length) setText('');
  }

  if (!data) return error ? <Notice kind="error">{error}</Notice> : <p style={{ color: CREAM_85 }}>Cargando…</p>;
  const list = data.prospects;
  const q = todayQueue(list);
  const shown = new Set([...q.talking, ...q.followUps, ...q.fresh].map(p => p.id));
  const rest = list.filter(p => !shown.has(p.id));
  const common = { betaLinks: data.betaLinks, run, busy };
  const section = (title, items) => items.length > 0 && (<><h2 style={h2}>{title} ({items.length})</h2>{items.map(p => <Person key={p.id} p={p} {...common} />)}</>);
  const count = fn => list.filter(fn).length;

  return (
    <>
      <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)', marginBottom: 8 }}>Prospectos</h1>
      <p style={{ color: CREAM_85, margin: '0 0 8px' }}>
        Hoy mandaste {q.sentToday} mensajes nuevos. En total: {count(p => p.first_contact_at)} contactados, {count(p => p.replied_at)} respondieron, {count(p => p.stage === 'cliente')} clientes.
      </p>
      <p style={{ color: CREAM_85, margin: '0 0 16px', fontSize: '0.95rem' }}>Los mensajes salen desde el WhatsApp que tengas abierto en este equipo. Revisá que sea el número de Rigel.</p>
      {error && <Notice kind="error">{error}</Notice>}
      <ProspectosInforme />

      {section('Te respondieron', q.talking)}
      {section('Seguimiento de hoy', q.followUps)}
      {section('Para escribir hoy', q.fresh)}
      {shown.size === 0 && <p style={{ color: CREAM_85, padding: '16px 0', borderTop: `1px solid ${LINE}` }}>{list.length ? 'Por hoy no hay nadie pendiente.' : 'Todavía no cargaste a nadie. Pegá tu primera lista acá abajo.'}</p>}

      <h2 style={h2}>Buscar negocios</h2>
      <Search run={run} busy={busy} />

      <h2 style={h2}>Cargar a mano</h2>
      <form onSubmit={add} style={card}>
        <Field label="Producto">
          <select value={product} onChange={e => setProduct(e.target.value)} style={inputStyle}>
            {Object.entries(PROSPECT_PRODUCTS).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Uno por línea: negocio, contacto, persona, dato" hint="Contacto: teléfono, @instagram o correo, al menos uno.">
          <textarea value={text} onChange={e => setText(e.target.value)} rows={5} placeholder="Tienda Luna, 264 4123456, @tiendaluna" style={{ ...inputStyle, resize: 'vertical' }} />
        </Field>
        <Btn type="submit" kind="primary" disabled={busy || !text.trim()}>{busy ? 'Guardando…' : 'Cargar'}</Btn>
        {note && <p role="status" style={{ color: CREAM_85, margin: '10px 0 0' }}>{note}</p>}
      </form>

      {rest.length > 0 && (
        <details style={{ marginTop: 18 }}>
          <summary style={{ cursor: 'pointer', color: CREAM_85, padding: '8px 0' }}>Los demás ({rest.length})</summary>
          {rest.map(p => <Person key={p.id} p={p} {...common} />)}
        </details>
      )}

      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: 'pointer', color: CREAM_85, padding: '8px 0' }}>Links de las betas</summary>
        {Object.keys(PROSPECT_PRODUCTS).map(slug => <BetaLink key={slug} slug={slug} value={data.betaLinks[slug] || ''} run={run} busy={busy} />)}
      </details>
    </>
  );
}
