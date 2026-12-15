import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { adminRequest } from '../../lib/adminAuth';
import { BODY, CREAM, CREAM_85, DISPLAY, GOLD } from '../../components/ui/pageStyles';
import { STATES, WINGS, agentWorking, countByState, effectiveState } from '../../../api/_lib/oficinaCore.js';
import { PLAN, Room } from './Plano';
import Ficha from './Ficha';
import Isometrica, { ISO_CSS } from './Isometrica';
import Edificio, { EDI_CSS } from './Edificio';
import { Btn, Notice } from '../admin/adminUi';

// La Oficina de Rigel Studio: la planta del estudio con una habitación por proyecto.
// Se usa en /oficina (página propia, instalable) y en /admin → Oficina.

export const OFI_CSS = `
.ofi { --plan: ${PLAN.bg}; color: ${CREAM}; font-family: ${BODY}; }
.ofi-wing { position: relative; margin: 0 0 40px; padding: 18px; border: 2px solid ${GOLD}; background:
  linear-gradient(rgba(212,175,55,0.045) 1px, transparent 1px) 0 0 / 24px 24px,
  linear-gradient(90deg, rgba(212,175,55,0.045) 1px, transparent 1px) 0 0 / 24px 24px, ${PLAN.bg}; }
.ofi-wing-title { position: absolute; top: -13px; left: 18px; padding: 0 10px; background: #0A0E1A; font-family: ${DISPLAY}; font-weight: 500; font-size: 1rem; color: ${GOLD}; }
.ofi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0; }
.ofi-room { all: unset; box-sizing: border-box; display: flex; flex-direction: column; justify-content: flex-start; cursor: pointer; padding: 4px 4px 12px; border-radius: 4px; }
.ofi-room:hover .ofi-name { text-decoration: underline; text-decoration-color: ${GOLD}; text-underline-offset: 4px; }
.ofi-room:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; }
.ofi-room[aria-current="true"] { background: rgba(212,175,55,0.08); }
.ofi-name { font-family: ${DISPLAY}; font-weight: 500; font-size: 1.05rem; color: ${CREAM}; margin: 6px 6px 0; }
.ofi-sub { color: ${CREAM_85}; font-size: 0.88rem; margin: 2px 6px 0; line-height: 1.35; }
.ofi-faded { opacity: 0.28; }
.ofi-legend { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 28px; padding: 0; list-style: none; }
.ofi-legend button { all: unset; box-sizing: border-box; cursor: pointer; min-height: 40px; padding: 8px 14px; border: 1px solid rgba(240,231,213,0.18); border-radius: 100px; color: ${CREAM_85}; font-size: 0.95rem; display: inline-flex; gap: 8px; align-items: baseline; }
.ofi-legend button[aria-pressed="true"] { border-color: ${GOLD}; color: ${CREAM}; }
.ofi-legend button:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; }
.ofi-legend b { font-family: ${DISPLAY}; color: ${GOLD}; font-variant-numeric: tabular-nums; }

.ofi-locker { all: unset; box-sizing: border-box; position: relative; display: block; cursor: pointer; min-height: 120px; padding: 30px 14px 14px; border-radius: 10px;
  background: linear-gradient(180deg, #142243, #0D1730); border: 1px solid rgba(212,175,55,0.35); box-shadow: inset 0 1px 0 rgba(255,255,255,0.05); }
.ofi-locker:hover, .ofi-locker:focus-visible { border-color: ${GOLD}; }
.ofi-locker:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; }
.ofi-locker-vents { position: absolute; top: 10px; left: 14px; width: 40px; height: 10px; background: repeating-linear-gradient(180deg, rgba(212,175,55,0.55) 0 2px, transparent 2px 4px); }
.ofi-locker-handle { position: absolute; right: 10px; top: 50%; width: 4px; height: 22px; border-radius: 2px; background: ${GOLD}; transform: translateY(-50%); }
@keyframes ofi-blink { 0%, 49% { opacity: 1 } 50%, 100% { opacity: 0 } }
@keyframes ofi-zz { 0% { opacity: 0; transform: translateY(4px) } 40% { opacity: .9 } 100% { opacity: 0; transform: translateY(-8px) } }
.ofi-blink { animation: ofi-blink 1.1s steps(1) infinite; }
.ofi-zz { animation: ofi-zz 3.2s ease-in-out infinite; transform-box: fill-box; }
.ofi-zz2 { animation-delay: 1.6s; }
@media (prefers-reduced-motion: reduce) { .ofi-blink, .ofi-zz { animation: none; } }
@media (max-width: 640px) {
  .ofi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ofi-wing { padding: 14px 8px; }
  .ofi-name { font-size: 0.98rem; }
  .ofi-sub { font-size: 0.82rem; }
}
`;

const relFmt = new Intl.RelativeTimeFormat('es-AR', { numeric: 'auto' });
export function relDate(iso) {
  if (!iso) return '—';
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 3600) return relFmt.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return relFmt.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 45) return relFmt.format(Math.round(diff / 86400), 'day');
  return relFmt.format(Math.round(diff / (86400 * 30)), 'month');
}

export default function Oficina({ client }) {
  const [data, setData] = useState(null);
  const [act, setAct] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');
  const [filter, setFilter] = useState('');
  const [view, setView] = useState(() => { try { return localStorage.getItem('rigel.oficina.vista2') || 'edificio'; } catch { return 'edificio'; } });
  const changeView = v => { setView(v); try { localStorage.setItem('rigel.oficina.vista2', v); } catch { /* sin almacenamiento */ } };

  const load = useCallback(async () => {
    try {
      setData(await adminRequest(client, 'crm', { query: { view: 'oficina' } }));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [client]);
  const loadActivity = useCallback(async () => {
    try { setAct(await adminRequest(client, 'crm', { query: { view: 'actividad' } })); } catch { setAct({ activity: {}, failed: true }); }
  }, [client]);
  useEffect(() => { load(); loadActivity(); }, [load, loadActivity]);

  // Abre la oficina que viene en el link (#keelwise) y lo mantiene al navegar.
  useEffect(() => {
    const read = () => setOpen(decodeURIComponent(window.location.hash.slice(1)));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const openRoom = slug => {
    if (slug) window.location.hash = slug;
    else history.replaceState(null, '', window.location.pathname + window.location.search);
    setOpen(slug);
  };

  const rooms = useMemo(() => {
    if (!data) return [];
    const now = new Date();
    return data.oficinas.map(o => {
      const tasks = data.tasks.filter(t => t.oficina_slug === o.slug);
      const log = data.log.filter(l => l.oficina_slug === o.slug);
      const activity = act?.activity?.[o.slug] || null;
      const notes = (data.notes || []).filter(n => n.oficina_slug === o.slug);
      return { o, tasks, log, notes, activity, eff: effectiveState({ oficina: o, tasks, log, activity, now }) };
    });
  }, [data, act]);

  const counts = useMemo(() => countByState(rooms.map(r => r.eff.state)), [rooms]);
  const current = rooms.find(r => r.o.slug === open) || null;

  if (error) return <div className="ofi"><style>{OFI_CSS}</style><Notice kind="error">{error}</Notice><Btn onClick={load}>Reintentar</Btn></div>;
  if (!data) return <p style={{ color: CREAM_85 }}>Abriendo la oficina…</p>;

  return (
    <div className="ofi">
      <style>{OFI_CSS + ISO_CSS + EDI_CSS}</style>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 16, margin: '0 0 20px' }}>
        <div style={{ maxWidth: '60ch' }}>
          <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 'clamp(1.7rem, 4vw, 2.4rem)', letterSpacing: '-0.01em', margin: 0 }}>La oficina</h2>
          <p style={{ color: CREAM_85, margin: '8px 0 0', lineHeight: 1.5 }}>
            Una habitación por proyecto. La luz, la puerta y lo que hace cada personaje muestran cómo viene: tocá una para ver tareas, actividad y bitácora.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div role="group" aria-label="Vista" style={{ display: 'inline-flex', border: '1px solid rgba(240,231,213,0.18)', borderRadius: 100, padding: 3 }}>
            {[['edificio', 'Edificio'], ['iso', '3D'], ['plano', 'Plano']].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => changeView(id)}
                style={{ minHeight: 38, padding: '6px 16px', borderRadius: 100, border: 0, cursor: 'pointer', fontFamily: DISPLAY, fontWeight: 500, fontSize: '0.95rem', background: view === id ? GOLD : 'transparent', color: view === id ? '#0A0E1A' : CREAM }}>
                {label}
              </button>
            ))}
          </div>
          <Btn onClick={() => { load(); loadActivity(); }}>Actualizar</Btn>
          <Btn kind="primary" onClick={() => openRoom('__nueva')}>Nueva oficina</Btn>
        </div>
      </div>

      <ul className="ofi-legend" aria-label="Filtrar por estado">
        {STATES.map(s => (
          <li key={s.id}>
            <button type="button" aria-pressed={filter === s.id} title={s.hint} onClick={() => setFilter(filter === s.id ? '' : s.id)}>
              <b>{counts[s.id]}</b> {s.label}
            </button>
          </li>
        ))}
      </ul>
      {act && !act.failed && !act.sources?.github && (
        <p style={{ color: CREAM_85, fontSize: '0.9rem', margin: '-12px 0 24px' }}>
          Los commits de repos privados (Keelwise, ARAKNEAS, Process Zero) aparecen cuando cargues GITHUB_TOKEN en Vercel.
        </p>
      )}

      {view === 'edificio' && (
        <Edificio rooms={rooms.map(r => ({ ...r, agent: agentWorking(r.tasks) }))} onOpen={openRoom} open={open} filter={filter} onNew={() => openRoom('__nueva')} />
      )}
      {view === 'iso' && (
        <Isometrica rooms={rooms.map(r => ({ ...r, agent: agentWorking(r.tasks) }))} onOpen={openRoom} open={open} filter={filter} />
      )}
      {view === 'plano' && WINGS.map(w => {
        const list = rooms.filter(r => r.o.wing === w.id);
        if (list.length === 0) return null;
        return (
          <section key={w.id} className="ofi-wing" aria-label={w.label}>
            <h3 className="ofi-wing-title" style={{ margin: 0 }}>{w.label}</h3>
            <div className="ofi-grid">
              {list.map(({ o, eff, tasks }) => (
                <button
                  key={o.slug}
                  type="button"
                  className={`ofi-room${filter && filter !== eff.state ? ' ofi-faded' : ''}`}
                  aria-current={open === o.slug ? 'true' : undefined}
                  onClick={() => openRoom(o.slug)}
                >
                  <Room state={eff.state} emblem={o.emblem} agent={agentWorking(tasks)} title={`${o.name}: ${STATES.find(s => s.id === eff.state).label}`} />
                  <p className="ofi-name">{o.name}</p>
                  <p className="ofi-sub">{o.char_name || 'Sin personaje'}, {STATES.find(s => s.id === eff.state).label.toLowerCase()}{eff.auto ? '*' : ''}{agentWorking(tasks) ? ' (con el agente)' : ''}</p>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <p style={{ color: CREAM_85, fontSize: '0.88rem', margin: '-20px 0 0' }}>* Estado ajustado por la actividad real; en la ficha dice por qué.</p>

      {(current || open === '__nueva') && (
        <Ficha
          key={open}
          client={client}
          room={current}
          isNew={open === '__nueva'}
          onClose={() => openRoom('')}
          onSaved={async slug => { await load(); if (slug) openRoom(slug); }}
          allNotes={data.notes || []}
        />
      )}
    </div>
  );
}
