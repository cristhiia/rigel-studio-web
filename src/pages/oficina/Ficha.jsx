import React, { useEffect, useRef, useState } from 'react';
import { adminRequest } from '../../lib/adminAuth';
import { BODY, CREAM, CREAM_85, DISPLAY, GOLD } from '../../components/ui/pageStyles';
import { AGENT_STATUS, EMBLEMS, NOTES_ROOT, STATES, WINGS, agentWorking, buildAgentPrompt, obsidianLink, parseLinks, stateLabel } from '../../../api/_lib/oficinaCore.js';
import { Markdown } from './Nota';
import { Emblem, PLAN, Room } from './Plano';
import { relDate } from './Oficina';
import { Btn, Field, Notice, inputStyle } from '../admin/adminUi';

// Ficha de una oficina: estado, próximo paso, tareas, actividad real, bitácora, agente y datos.

const LINE = 'rgba(240,231,213,0.15)';
const ASSIGNEE_LABEL = { yo: 'Yo', juli: 'Juli', agente: 'Agente' };
const EMPTY = {
  slug: '', name: '', wing: 'producto', char_name: '', char_role: '', emblem: 'estrella', state: 'idea', pinned: false,
  next_step: '', notes: '', repo: '', vercel_project: '', product_slug: '', links: '', agent_role: '', sort_order: 300,
};
const toForm = o => Object.fromEntries(Object.keys(EMPTY).map(k => [k, o[k] ?? EMPTY[k]]));

const h3 = { fontFamily: DISPLAY, fontWeight: 500, fontSize: '1.1rem', margin: '0 0 12px', color: CREAM };
const section = { padding: '22px 0', borderTop: `1px solid ${LINE}` };
const muted = { color: CREAM_85, margin: 0, lineHeight: 1.5 };

function Chip({ on, children, onClick, color = GOLD, disabled }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      style={{
        minHeight: 40, padding: '8px 14px', borderRadius: 100, cursor: disabled ? 'wait' : 'pointer', fontFamily: BODY, fontSize: '0.95rem',
        background: on ? color : 'transparent', color: on ? '#0A0E1A' : CREAM, border: `1px solid ${on ? color : LINE}`, fontWeight: on ? 600 : 400,
      }}
    >
      {children}
    </button>
  );
}

export default function Ficha({ client, room, isNew, onClose, onSaved, allNotes = [] }) {
  const o = room ? room.o : null;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [editing, setEditing] = useState(isNew);
  const [form, setForm] = useState(() => (o ? toForm(o) : EMPTY));
  const [task, setTask] = useState({ text: '', assignee: 'yo' });
  const [note, setNote] = useState('');
  const [nextStep, setNextStep] = useState(o ? o.next_step : '');
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement;
    panel.current?.focus();
    const onKey = e => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (prev && prev.focus) prev.focus();
    };
  }, []);

  async function act(body, okText, { reloadTo } = {}) {
    setBusy(true);
    setMsg(null);
    try {
      await adminRequest(client, 'crm', { method: 'POST', body });
      if (okText) setMsg({ kind: 'info', text: okText });
      await onSaved(reloadTo);
      return true;
    } catch (err) {
      setMsg({ kind: 'error', text: err.message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function copyPrompt(t) {
    const text = buildAgentPrompt(o, t);
    try {
      await navigator.clipboard.writeText(text);
      setMsg({ kind: 'info', text: 'Prompt copiado. Abrí Claude Code en la carpeta del proyecto y pegalo.' });
    } catch {
      setMsg({ kind: 'warn', text: 'No se pudo copiar solo: seleccioná el texto de abajo.' });
      setShowPrompt(t.id);
    }
  }
  const [showPrompt, setShowPrompt] = useState(null);
  const [reading, setReading] = useState(null); // { meta, content, error }

  async function openNote(meta) {
    setReading({ meta, content: null });
    panel.current?.scrollTo({ top: 0 });
    try {
      const { note } = await adminRequest(client, 'crm', { query: { view: 'nota', id: String(meta.id) } });
      setReading({ meta, content: note.content });
    } catch (err) {
      setReading({ meta, content: '', error: err.message });
    }
  }
  const openWiki = title => {
    const t = title.trim().toLowerCase();
    const mine = room ? room.notes : [];
    const found = mine.find(n => n.title.toLowerCase() === t) || allNotes.find(n => n.title.toLowerCase() === t);
    if (found) openNote(found);
    else setMsg({ kind: 'warn', text: `La nota "${title}" no está en ninguna oficina (solo se suben las de ${NOTES_ROOT}/).` });
  };

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function saveForm(e) {
    e.preventDefault();
    const body = { action: 'oficina_save', ...form, sort_order: Number(form.sort_order) || 0 };
    if (await act(body, 'Guardado', { reloadTo: form.slug })) setEditing(false);
  }

  const eff = room ? room.eff : { state: form.state, auto: false, reason: '' };
  const open = room ? room.tasks.filter(t => !t.done) : [];
  const done = room ? room.tasks.filter(t => t.done).slice(0, 8) : [];
  const a = room ? room.activity : null;
  const links = parseLinks(o ? o.links : '');

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', justifyContent: 'flex-end' }}>
      <div onClick={onClose} aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'rgba(5,8,16,0.6)' }} />
      <aside
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={o ? `Oficina ${o.name}` : 'Nueva oficina'}
        className="ofi-ficha"
        style={{
          position: 'relative', width: 'min(520px, 100%)', height: '100%', overflowY: 'auto', background: '#0A0E1A',
          borderLeft: `2px solid ${GOLD}`, padding: 'max(20px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) 40px 22px',
          boxSizing: 'border-box', outline: 'none', color: CREAM, fontFamily: BODY,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0, flex: 1 }}>
            <Emblem id={form.emblem} size={30} />
            <div style={{ minWidth: 0 }}>
              <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.6rem', margin: 0, overflowWrap: 'anywhere' }}>{o ? o.name : 'Nueva oficina'}</h2>
              {o && <p style={{ ...muted, fontSize: '0.95rem' }}>{o.char_name}{o.char_role ? `: ${o.char_role}` : ''}</p>}
            </div>
          </div>
          <Btn onClick={onClose} style={{ minWidth: 44, padding: '10px 14px', flex: 'none' }}>Cerrar</Btn>
        </div>

        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

        {o && !editing && reading && (
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
              <Btn onClick={() => setReading(null)}>Volver a la oficina</Btn>
              <a href={obsidianLink(reading.meta.vault || 'Rigel Studio', reading.meta.path)} style={{ color: '#0A0E1A', background: GOLD, borderRadius: 100, padding: '10px 18px', textDecoration: 'none', fontWeight: 600 }}>Abrir en Obsidian</a>
            </div>
            <p style={{ ...muted, fontSize: '0.85rem' }}>{reading.meta.path.split('/').slice(2, -1).join(' / ') || o.name}{reading.meta.mtime ? `, editada ${relDate(reading.meta.mtime)}` : ''}</p>
            <h3 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.6rem', margin: '4px 0 14px' }}>{reading.meta.title}</h3>
            {reading.error && <Notice kind="error">{reading.error}</Notice>}
            {reading.content === null ? <p style={muted}>Abriendo la nota…</p> : <Markdown text={reading.content} onWiki={openWiki} title={reading.meta.title} />}
          </div>
        )}

        {o && !editing && !reading && (
          <>
            <div style={{ margin: '18px 0 6px', background: PLAN.bg, border: `1px solid ${LINE}`, padding: 8 }}>
              <Room state={eff.state} emblem={o.emblem} agent={agentWorking(room.tasks)} title={`${o.name}: ${stateLabel(eff.state)}`} />
            </div>
            {eff.auto && <p style={{ ...muted, fontSize: '0.92rem' }}>Se ve {stateLabel(eff.state).toLowerCase()} aunque elegiste {stateLabel(o.state).toLowerCase()}: {eff.reason.toLowerCase()}.</p>}

            <div style={section}>
              <h3 style={h3}>Estado</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {STATES.map(s => (
                  <Chip key={s.id} on={o.state === s.id} disabled={busy} color={s.id === 'trabado' ? PLAN.ember : GOLD}
                    onClick={() => o.state !== s.id && act({ action: 'oficina_state', slug: o.slug, state: s.id })}>
                    {s.label}
                  </Chip>
                ))}
              </div>
              <label style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14, minHeight: 44, cursor: 'pointer' }}>
                <input type="checkbox" checked={o.pinned} disabled={busy} onChange={e => act({ action: 'oficina_state', slug: o.slug, pinned: e.target.checked })} style={{ width: 20, height: 20, accentColor: GOLD }} />
                <span>Fijar este estado (la actividad no lo cambia)</span>
              </label>
              <p style={{ ...muted, fontSize: '0.9rem' }}>Así desde {relDate(o.state_since)}.</p>
            </div>

            <div style={section}>
              <h3 style={h3}>Próximo paso</h3>
              <form onSubmit={e => { e.preventDefault(); act({ action: 'oficina_save', ...toForm(o), next_step: nextStep }, 'Próximo paso guardado'); }}>
                <textarea value={nextStep} onChange={e => setNextStep(e.target.value)} maxLength={300} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
                {nextStep !== o.next_step && <Btn type="submit" kind="primary" disabled={busy} style={{ marginTop: 10 }}>Guardar paso</Btn>}
              </form>
            </div>

            <div style={section}>
              <h3 style={h3}>Casilleros</h3>
              {room.notes.length === 0 ? (
                <p style={muted}>
                  Todavía no hay notas. Todo lo que guardes en Obsidian dentro de {NOTES_ROOT}/{o.name}/ aparece acá como un casillero.
                </p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
                  {room.notes.map(n => (
                    <button key={n.id} type="button" onClick={() => openNote(n)} className="ofi-locker">
                      <span aria-hidden="true" className="ofi-locker-vents" />
                      <span style={{ display: 'block', fontFamily: DISPLAY, fontWeight: 500, fontSize: '0.98rem', color: CREAM, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{n.title}</span>
                      <span style={{ display: 'block', fontSize: '0.8rem', color: CREAM_85, marginTop: 4 }}>{n.path.split('/').slice(2, -1).join(' / ') || 'General'}</span>
                      <span aria-hidden="true" className="ofi-locker-handle" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={section}>
              <h3 style={h3}>Tareas</h3>
              {open.length === 0 && <p style={muted}>Sin tareas pendientes.</p>}
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {open.map(t => (
                  <li key={t.id} style={{ display: 'flex', gap: 10, alignItems: 'start', padding: '10px 0', borderBottom: `1px solid ${LINE}` }}>
                    <input type="checkbox" aria-label={`Marcar hecha: ${t.text}`} disabled={busy} onChange={() => act({ action: 'tarea_update', id: t.id, done: true })} style={{ width: 22, height: 22, marginTop: 2, accentColor: GOLD, flex: 'none' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, overflowWrap: 'anywhere', color: t.blocked ? PLAN.ember : CREAM }}>{t.text}</p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        <select aria-label="Responsable" value={t.assignee} disabled={busy} onChange={e => act({ action: 'tarea_update', id: t.id, assignee: e.target.value })}
                          style={{ ...inputStyle, width: 'auto', minHeight: 36, padding: '4px 10px', fontSize: '0.9rem' }}>
                          {Object.entries(ASSIGNEE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <Chip on={t.blocked} color={PLAN.ember} disabled={busy} onClick={() => act({ action: 'tarea_update', id: t.id, blocked: !t.blocked })}>
                          {t.blocked ? 'Bloqueada' : 'Marcar bloqueada'}
                        </Chip>
                        <Chip disabled={busy} onClick={() => act({ action: 'tarea_delete', id: t.id })}>Borrar</Chip>
                      </div>
                      {t.assignee === 'agente' && (
                        <div style={{ marginTop: 10, paddingLeft: 12, borderLeft: `2px solid ${t.agent_status === 'fallo' ? PLAN.ember : GOLD}` }}>
                          <p style={{ margin: 0, color: t.agent_status === 'fallo' ? PLAN.ember : GOLD, fontSize: '0.92rem' }}>
                            {AGENT_STATUS[t.agent_status || '']}
                            {t.agent_branch ? `, en la rama ${t.agent_branch}` : ''}
                            {t.agent_cost_usd !== null && t.agent_cost_usd !== undefined ? ` (US$ ${Number(t.agent_cost_usd).toFixed(2)})` : ''}
                          </p>
                          {t.agent_output && (
                            <details style={{ marginTop: 6 }}>
                              <summary style={{ cursor: 'pointer', color: CREAM_85, minHeight: 32 }}>Qué hizo</summary>
                              <p style={{ ...muted, whiteSpace: 'pre-wrap', fontSize: '0.92rem', marginTop: 6 }}>{t.agent_output}</p>
                            </details>
                          )}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                            <Chip disabled={busy} onClick={() => copyPrompt(t)}>Copiar prompt para Claude Code</Chip>
                            {(t.agent_status === 'revisar' || t.agent_status === 'fallo') && (
                              <Chip disabled={busy} onClick={() => act({ action: 'tarea_update', id: t.id, agent_status: '' }, 'Volvió a la cola del agente')}>Volver a la cola</Chip>
                            )}
                          </div>
                          {showPrompt === t.id && (
                            <textarea readOnly value={buildAgentPrompt(o, t)} rows={8} onFocus={e => e.target.select()} style={{ ...inputStyle, marginTop: 8, fontSize: '0.85rem' }} />
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <form
                onSubmit={async e => { e.preventDefault(); if (await act({ action: 'tarea_add', slug: o.slug, ...task })) setTask({ text: '', assignee: task.assignee }); }}
                style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}
              >
                <input value={task.text} onChange={e => setTask({ ...task, text: e.target.value })} maxLength={300} placeholder="Nueva tarea" aria-label="Nueva tarea" style={{ ...inputStyle, flex: '1 1 220px' }} />
                <select aria-label="Responsable de la nueva tarea" value={task.assignee} onChange={e => setTask({ ...task, assignee: e.target.value })} style={{ ...inputStyle, width: 'auto' }}>
                  {Object.entries(ASSIGNEE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <Btn type="submit" kind="primary" disabled={busy || !task.text.trim()}>Agregar</Btn>
              </form>
              {done.length > 0 && (
                <details style={{ marginTop: 14 }}>
                  <summary style={{ cursor: 'pointer', color: CREAM_85, minHeight: 32 }}>Hechas ({done.length})</summary>
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: CREAM_85 }}>
                    {done.map(t => <li key={t.id} style={{ margin: '4px 0' }}>{t.text} <span style={{ fontSize: '0.85rem' }}>({relDate(t.done_at)})</span></li>)}
                  </ul>
                </details>
              )}
            </div>

            <div style={section}>
              <h3 style={h3}>Actividad real</h3>
              {!a && <p style={muted}>Cargando actividad…</p>}
              {a && !o.repo && !o.vercel_project && !a.subs && <p style={muted}>Esta oficina no tiene repo, deploys ni cobros conectados. Se puede cargar en Datos.</p>}
              {a?.subs && (
                <p style={{ margin: '0 0 12px' }}>
                  <b style={{ fontFamily: DISPLAY, color: GOLD, fontSize: '1.3rem' }}>{a.subs.active}</b> suscriptores activos
                  {a.subs.trial > 0 && <>, {a.subs.trial} en prueba</>}{a.subs.past_due > 0 && <>, {a.subs.past_due} morosos</>}
                </p>
              )}
              {a?.commits?.length > 0 && (
                <ul style={{ listStyle: 'none', margin: '0 0 12px', padding: 0 }}>
                  {a.commits.map(c => (
                    <li key={c.sha} style={{ padding: '6px 0', borderBottom: `1px solid ${LINE}` }}>
                      {c.url ? <a href={c.url} target="_blank" rel="noreferrer" style={{ color: CREAM, overflowWrap: 'anywhere' }}>{c.message}</a> : c.message}
                      <span style={{ display: 'block', color: CREAM_85, fontSize: '0.85rem' }}>Commit {relDate(c.date)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {a?.deploys?.length > 0 && (
                <ul style={{ listStyle: 'none', margin: '0 0 12px', padding: 0 }}>
                  {a.deploys.map((d, i) => (
                    <li key={i} style={{ padding: '4px 0', color: d.state === 'error' ? PLAN.ember : CREAM }}>
                      Deploy de {d.target} {d.state === 'ready' ? 'publicado' : d.state === 'error' ? 'con error' : d.state} {relDate(d.date)}
                    </li>
                  ))}
                </ul>
              )}
              {a?.missing?.map(m => <p key={m} style={{ ...muted, fontSize: '0.9rem' }}>{m}</p>)}
              {links.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" style={{ color: GOLD, padding: '8px 0', marginRight: 10 }}>{l.label}</a>)}
                  {o.repo && <a href={`https://github.com/${o.repo}`} target="_blank" rel="noreferrer" style={{ color: GOLD, padding: '8px 0' }}>Repositorio</a>}
                </div>
              )}
            </div>

            <div style={section}>
              <h3 style={h3}>Bitácora</h3>
              <form onSubmit={async e => { e.preventDefault(); if (await act({ action: 'oficina_note', slug: o.slug, text: note })) setNote(''); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <input value={note} onChange={e => setNote(e.target.value)} maxLength={600} placeholder="Qué pasó hoy" aria-label="Nueva nota" style={{ ...inputStyle, flex: '1 1 220px' }} />
                <Btn type="submit" disabled={busy || !note.trim()}>Anotar</Btn>
              </form>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {room.log.slice(0, 30).map(l => (
                  <li key={l.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, padding: '8px 0', borderBottom: `1px solid ${LINE}` }}>
                    <span style={{ overflowWrap: 'anywhere', color: l.kind === 'estado' ? GOLD : CREAM }}>{l.text}</span>
                    <span style={{ color: CREAM_85, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>{relDate(l.at)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div style={section}>
              <h3 style={h3}>Agente</h3>
              <p style={muted}>
                {o.agent_role
                  ? o.agent_role
                  : 'Todavía sin agente. Escribí en Datos qué haría el agente de esta oficina; las tareas asignadas a "Agente" quedan esperándolo.'}
              </p>
              <p style={{ ...muted, fontSize: '0.9rem', marginTop: 8 }}>
                Tareas para el agente: {open.filter(t => t.assignee === 'agente').length}. Cada una se puede copiar como prompt para Claude Code, o la toma sola el agente automático de tu compu.
              </p>
            </div>

            <div style={{ ...section, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Btn onClick={() => { setForm(toForm(o)); setEditing(true); }}>Editar datos y personaje</Btn>
              {o.notes && <p style={{ ...muted, whiteSpace: 'pre-wrap', width: '100%', marginTop: 12 }}>{o.notes}</p>}
            </div>
          </>
        )}

        {editing && (
          <form onSubmit={saveForm} style={{ marginTop: 18 }}>
            <Field label="Identificador" hint={isNew ? 'Minúsculas y guiones, ej. mi-proyecto. Va en el link.' : 'No se cambia.'}>
              <input value={form.slug} onChange={set('slug')} readOnly={!isNew} required pattern="[a-z0-9][a-z0-9-]{1,39}" style={inputStyle} />
            </Field>
            <Field label="Nombre del proyecto"><input value={form.name} onChange={set('name')} required maxLength={60} style={inputStyle} /></Field>
            <Field label="Ala">
              <select value={form.wing} onChange={set('wing')} style={inputStyle}>{WINGS.map(w => <option key={w.id} value={w.id}>{w.label}</option>)}</select>
            </Field>
            {isNew && (
              <Field label="Estado inicial">
                <select value={form.state} onChange={set('state')} style={inputStyle}>{STATES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              </Field>
            )}
            <Field label="Personaje"><input value={form.char_name} onChange={set('char_name')} maxLength={40} placeholder="La Capitana" style={inputStyle} /></Field>
            <Field label="Qué hace el personaje"><input value={form.char_role} onChange={set('char_role')} maxLength={80} style={inputStyle} /></Field>
            <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
              <legend style={{ color: CREAM_85, marginBottom: 6 }}>Emblema</legend>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {EMBLEMS.map(id => (
                  <button key={id} type="button" aria-pressed={form.emblem === id} aria-label={id} title={id} onClick={() => setForm(f => ({ ...f, emblem: id }))}
                    style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: 10, cursor: 'pointer', background: form.emblem === id ? 'rgba(212,175,55,0.16)' : 'transparent', border: `1px solid ${form.emblem === id ? GOLD : LINE}` }}>
                    <Emblem id={id} size={22} />
                  </button>
                ))}
              </div>
            </fieldset>
            <Field label="Próximo paso"><input value={form.next_step} onChange={set('next_step')} maxLength={300} style={inputStyle} /></Field>
            <Field label="Repositorio de GitHub" hint="usuario/repo, ej. cristhiia/keelwise"><input value={form.repo} onChange={set('repo')} style={inputStyle} /></Field>
            <Field label="Proyecto de Vercel" hint="Nombre del proyecto, para ver los deploys"><input value={form.vercel_project} onChange={set('vercel_project')} style={inputStyle} /></Field>
            <Field label="Producto del CRM" hint="Si cobra con Rigel, para mostrar suscriptores (ej. keelwise)"><input value={form.product_slug} onChange={set('product_slug')} style={inputStyle} /></Field>
            <Field label="Enlaces" hint="Uno por línea: Etiqueta | https://…"><textarea value={form.links} onChange={set('links')} rows={3} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
            <Field label="Qué haría el agente de esta oficina"><textarea value={form.agent_role} onChange={set('agent_role')} rows={3} maxLength={300} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
            <Field label="Notas"><textarea value={form.notes} onChange={set('notes')} rows={4} maxLength={4000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
            <Field label="Orden" hint="Más chico aparece primero"><input type="number" value={form.sort_order} onChange={set('sort_order')} min={0} max={10000} style={inputStyle} /></Field>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Btn type="submit" kind="primary" disabled={busy}>{isNew ? 'Abrir oficina' : 'Guardar'}</Btn>
              <Btn onClick={() => (isNew ? onClose() : setEditing(false))}>Cancelar</Btn>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
