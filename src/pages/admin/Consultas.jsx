import React, { useState } from 'react';
import { adminRequest } from '../../lib/adminAuth';
import { BODY, CREAM, CREAM_85, DISPLAY, GOLD, h1 } from '../../components/ui/pageStyles';
import { LINE, NAVY } from './AdminShell';
import { Badge, Btn, Notice, formatDay } from './adminUi';

// Consultas: la vendedora deja sus dudas y el administrador responde acá, así queda todo registrado.
// Para algo urgente conviene el WhatsApp; esto es el registro de lo que se aprende.

const STATUS = {
  abierta: { label: 'Esperando respuesta', color: GOLD },
  respondida: { label: 'Respondida', color: '#7DD3A8' },
  cerrada: { label: 'Cerrada', color: '#9AA0B4' },
};

const card = { background: NAVY, border: `1px solid ${LINE}`, borderRadius: 16, padding: '18px 20px', marginBottom: 14 };
const area = {
  width: '100%', boxSizing: 'border-box', minHeight: 110, padding: '12px 14px', borderRadius: 12, border: `1px solid ${LINE}`,
  background: 'rgba(240,231,213,0.05)', color: CREAM, font: `400 1rem/1.5 ${BODY}`, resize: 'vertical',
};
const sel = { ...area, minHeight: 0, height: 46, padding: '0 12px', resize: 'none' };
const quote = { margin: '0 0 8px', color: CREAM, lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' };

function Item({ c, isAdmin, names, client, onReload, setError }) {
  const [text, setText] = useState(c.answer || '');
  const [busy, setBusy] = useState(false);
  const st = STATUS[c.status] || STATUS.abierta;

  async function run(body) {
    setBusy(true); setError('');
    try {
      await adminRequest(client, 'crm', { method: 'POST', body });
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article style={card}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        <Badge color={st.color}>{st.label}</Badge>
        {c.product_slug && <Badge>{names[c.product_slug] || c.product_slug}</Badge>}
        <span style={{ color: CREAM_85, fontSize: '0.9rem' }}>
          {isAdmin && <>{c.author_name || c.author_email} · </>}{formatDay(c.created_at)}
        </span>
      </div>
      <p style={quote}>{c.question}</p>

      {c.answer && (
        <div style={{ margin: '12px 0 0', padding: '12px 14px', borderLeft: `3px solid ${GOLD}`, background: 'rgba(212,175,55,0.08)', borderRadius: '0 10px 10px 0' }}>
          <p style={{ margin: '0 0 4px', color: GOLD, fontFamily: DISPLAY, fontWeight: 600, fontSize: '0.95rem' }}>Respuesta de Cristhian</p>
          <p style={{ ...quote, margin: 0 }}>{c.answer}</p>
        </div>
      )}

      {isAdmin && c.status !== 'cerrada' && (
        <div style={{ marginTop: 14 }}>
          <textarea value={text} onChange={e => setText(e.target.value)} maxLength={4000} placeholder="Escribí la respuesta" style={{ ...area, minHeight: 90 }} aria-label="Respuesta" />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <Btn kind="primary" disabled={busy || !text.trim()} onClick={() => run({ action: 'consulta_answer', id: c.id, answer: text })}>
              {c.answer ? 'Actualizar respuesta' : 'Responder'}
            </Btn>
            <Btn disabled={busy} onClick={() => run({ action: 'consulta_close', id: c.id })}>Cerrar</Btn>
          </div>
        </div>
      )}

      {!isAdmin && c.status === 'respondida' && (
        <div style={{ marginTop: 12 }}>
          <Btn kind="primary" disabled={busy} onClick={() => run({ action: 'consulta_close', id: c.id })}>Entendido</Btn>
        </div>
      )}
      {!isAdmin && c.status === 'abierta' && <p style={{ margin: '10px 0 0', color: CREAM_85, fontSize: '0.95rem' }}>Cristhian la va a responder acá. Si es urgente, escribile por WhatsApp.</p>}
    </article>
  );
}

export default function Consultas({ client, crm, role, onReload }) {
  const isAdmin = role !== 'vendedora';
  const [question, setQuestion] = useState('');
  const [product, setProduct] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const products = (crm && crm.products) || [];
  const names = Object.fromEntries(products.map(p => [p.slug, p.name]));
  const list = (crm && crm.consultas) || [];
  const group = s => list.filter(c => c.status === s);

  async function send(e) {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true); setError(''); setSent(false);
    try {
      await adminRequest(client, 'crm', { method: 'POST', body: { action: 'consulta_ask', question, product: product || undefined } });
      setQuestion(''); setProduct(''); setSent(true);
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const common = { isAdmin, names, client, onReload, setError };
  const open = group('abierta');
  const answered = group('respondida');
  const closed = group('cerrada');

  return (
    <>
      <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)', marginBottom: 8 }}>Consultas</h1>
      <p style={{ color: CREAM_85, margin: '0 0 24px', fontFamily: BODY }}>
        {isAdmin
          ? 'Las dudas que deja la vendedora. Respondé acá y queda registrado con fecha; ella marca “Entendido” cuando la resuelve.'
          : 'Escribí acá todas tus dudas, de las apps, de cómo hablarle a un cliente o de cualquier cosa. Cristhian responde en este mismo lugar y queda todo guardado para que lo puedas releer. Si es urgente, escribile por WhatsApp.'}
      </p>
      {error && <Notice kind="error">{error}</Notice>}

      {!isAdmin && (
        <form onSubmit={send} style={{ ...card, marginBottom: 28 }}>
          <label style={{ display: 'block', marginBottom: 12 }}>
            <span style={{ display: 'block', color: CREAM_85, marginBottom: 6 }}>¿Qué querés preguntar?</span>
            <textarea value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000} style={area} placeholder="Por ejemplo: un cliente me pidió descuento, ¿qué le digo?" />
          </label>
          <label style={{ display: 'block', marginBottom: 14 }}>
            <span style={{ display: 'block', color: CREAM_85, marginBottom: 6 }}>¿Sobre qué app? (opcional)</span>
            <select value={product} onChange={e => setProduct(e.target.value)} style={sel}>
              <option value="">Ninguna en particular</option>
              {products.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </label>
          <Btn type="submit" kind="primary" disabled={busy || !question.trim()}>{busy ? 'Enviando…' : 'Enviar consulta'}</Btn>
          {sent && <span role="status" style={{ marginLeft: 12, color: '#7DD3A8' }}>Enviada. Cristhian la ve acá.</span>}
        </form>
      )}

      {!crm && <p style={{ color: CREAM_85 }}>Cargando…</p>}
      {crm && list.length === 0 && (
        <p style={{ color: CREAM_85, padding: '20px 0', borderTop: `1px solid ${LINE}` }}>
          {isAdmin ? 'Todavía no hay consultas.' : 'Todavía no hiciste ninguna consulta. Cuando tengas una duda, escribila arriba.'}
        </p>
      )}

      {open.length > 0 && <h2 style={{ fontFamily: DISPLAY, fontSize: '1.2rem', margin: '8px 0 12px', color: CREAM }}>{isAdmin ? 'Para responder' : 'Esperando respuesta'} ({open.length})</h2>}
      {open.map(c => <Item key={c.id} c={c} {...common} />)}

      {answered.length > 0 && <h2 style={{ fontFamily: DISPLAY, fontSize: '1.2rem', margin: '20px 0 12px', color: CREAM }}>{isAdmin ? 'Respondidas, sin cerrar' : 'Respondidas'} ({answered.length})</h2>}
      {answered.map(c => <Item key={c.id} c={c} {...common} />)}

      {closed.length > 0 && (
        <details style={{ marginTop: 20 }}>
          <summary style={{ cursor: 'pointer', color: CREAM_85, padding: '8px 0' }}>Cerradas ({closed.length})</summary>
          <div style={{ marginTop: 10 }}>{closed.map(c => <Item key={c.id} c={c} {...common} />)}</div>
        </details>
      )}
    </>
  );
}
