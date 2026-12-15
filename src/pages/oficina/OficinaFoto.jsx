import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STATES, WINGS } from '../../../api/_lib/oficinaCore.js';

// La oficina de Rigel Studio sobre la ilustración (public/oficina/oficina.webp, 1536×1024).
// Cada proyecto es un personaje en un puesto: sentado trabajando, trabado, dormido, festejando o
// pensando frente a la pizarra, según su estado. El robot aparece donde trabaja el agente.
// Se acerca y se arrastra; tocar un puesto acerca la vista y abre la ficha.

const IMG_W = 1536;
const IMG_H = 1024;
const SPRITES = {
  trabajando: '/oficina/trabajando.webp',
  trabado: '/oficina/trabado.webp',
  durmiendo: '/oficina/durmiendo.webp',
  festejando: '/oficina/festejando.webp',
  pensando: '/oficina/pensando.webp',
  robot: '/oficina/robot.webp',
};
// Sillas de los escritorios (punto de apoyo en el piso), de atrás hacia adelante.
const SEATS = [[610, 367], [667, 380], [725, 392], [882, 422], [950, 437], [1020, 452], [455, 520], [525, 535], [602, 557], [790, 597], [867, 615], [950, 632]];
// Lugares de pie en el piso libre.
const STANDS = [[845, 345], [1170, 400], [700, 470], [1060, 560], [680, 640], [470, 640], [415, 470], [1000, 700], [330, 705], [560, 705], [900, 722], [1225, 395]];
const BOSS = [365, 392];
const RECEPTION = [255, 545];
const ARCHIVE = [1290, 790];

const SEATED = { desarrollo: 'trabajando', trabado: 'trabado', pausa: 'durmiendo' };
const STANDING = { lanzado: 'festejando', idea: 'pensando' };
const H_SEAT = 88; // alto del personaje en píxeles de la imagen
const H_STAND = 92;

const pct = (x, y) => ({ left: `${(x / IMG_W) * 100}%`, top: `${(y / IMG_H) * 100}%` });

/** Reparte los proyectos en los lugares de la oficina según su estado. */
export function layoutOffice(rooms) {
  const order = WINGS.map(w => w.id);
  const sorted = [...rooms].sort((a, b) => order.indexOf(a.o.wing) - order.indexOf(b.o.wing) || (a.o.sort_order ?? 0) - (b.o.sort_order ?? 0));
  const seats = [...SEATS];
  const stands = [...STANDS];
  const placed = [];
  const archived = [];
  for (const r of sorted) {
    const st = r.eff.state;
    if (r.o.slug === 'prospeccion') { placed.push({ r, at: RECEPTION, sprite: null, kind: 'recepcion' }); continue; }
    if (st === 'archivado') { archived.push(r); continue; }
    if (SEATED[st] && seats.length) { placed.push({ r, at: seats.shift(), sprite: SEATED[st], kind: 'seat' }); continue; }
    const spot = stands.shift();
    if (spot) placed.push({ r, at: spot, sprite: STANDING[st] || SEATED[st], kind: 'stand' });
    else archived.push(r); // sin lugar: queda en la lista de abajo a la derecha
  }
  return { placed, archived };
}

export const FOTO_CSS = `
.of-wrap { position: relative; width: 100%; height: min(78vh, calc((100vw - 32px) * 0.667)); min-height: 420px; max-height: 900px; border-radius: 18px; overflow: hidden; background: #0A1230; border: 1px solid rgba(212,175,55,0.3); touch-action: none; user-select: none; cursor: grab; }
.of-wrap.of-drag { cursor: grabbing; }
.of-stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
.of-stage.of-anim { transition: transform .65s cubic-bezier(.2,.7,.2,1); }
.of-stage > img.of-bg { display: block; width: 100%; height: 100%; pointer-events: none; }
.of-spot { position: absolute; transform: translate(-46%, -100%); background: none; border: 0; padding: 0; cursor: pointer; }
.of-spot img { display: block; height: 100%; width: auto; pointer-events: none; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.45)); transition: filter .2s; }
.of-spot:hover img, .of-spot:focus-visible img, .of-spot.of-on img { filter: drop-shadow(0 0 6px rgba(241,214,122,0.95)) drop-shadow(0 4px 6px rgba(0,0,0,0.45)); }
.of-spot:focus-visible { outline: none; }
.of-glow { position: absolute; transform: translate(-50%, -50%); border-radius: 50%; pointer-events: none; }
.of-glow-gold { background: radial-gradient(closest-side, rgba(241,214,122,0.55), rgba(241,214,122,0)); }
.of-glow-red { background: radial-gradient(closest-side, rgba(232,128,110,0.6), rgba(232,128,110,0)); animation: of-pulse 1.4s ease-in-out infinite; }
.of-tag { position: absolute; transform: translate(-50%, -100%); white-space: nowrap; pointer-events: none; padding: .25em .7em .3em; border-radius: .6em; background: rgba(8,13,28,0.88); border: 1px solid rgba(212,175,55,0.6); color: #EFE6D2; font-family: 'Space Grotesk', sans-serif; font-weight: 500; line-height: 1.2; opacity: 0; transition: opacity .2s; }
.of-tag small { display: block; font-family: Inter, sans-serif; font-weight: 400; color: rgba(240,231,213,0.75); }
.of-tag.of-red { border-color: #E8806E; } .of-tag.of-red small { color: #E8806E; }
.of-show-tags .of-tag, .of-tag.of-force, .of-spot:hover + .of-tag, .of-spot:focus-visible + .of-tag { opacity: 1; }
.of-bob { animation: of-bob 2.2s ease-in-out infinite; }
.of-jump { animation: of-jump 1.6s ease-in-out infinite; }
.of-faded { opacity: 0.2; }
.of-tools { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 6px; z-index: 3; }
.of-tools button { all: unset; cursor: pointer; min-width: 40px; height: 40px; padding: 0 12px; display: grid; place-items: center; border-radius: 100px; background: rgba(8,13,28,0.85); border: 1px solid rgba(212,175,55,0.5); color: #EFE6D2; font-family: 'Space Grotesk', sans-serif; font-size: 15px; }
.of-tools button:hover, .of-tools button:focus-visible { border-color: #F1D67A; }
.of-archive { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; gap: 3px; }
.of-archive button { all: unset; cursor: pointer; padding: .2em .6em; border-radius: .5em; background: rgba(8,13,28,0.75); border: 1px dashed rgba(212,175,55,0.45); color: rgba(240,231,213,0.7); font-family: Inter, sans-serif; white-space: nowrap; }
.of-hint { position: absolute; left: 14px; bottom: 16px; z-index: 3; color: rgba(240,231,213,0.7); font-size: 12px; pointer-events: none; text-shadow: 0 1px 2px #000; }
@keyframes of-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.5%) } }
@keyframes of-jump { 0%,60%,100% { transform: translateY(0) } 30% { transform: translateY(-7%) } }
@keyframes of-pulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@media (max-width: 640px) { .of-hint { display: none; } }
@media (prefers-reduced-motion: reduce) { .of-bob, .of-jump, .of-glow-red { animation: none; } .of-stage.of-anim { transition: none; } }
`;

export default function OficinaFoto({ rooms, onOpen, open, filter }) {
  const wrap = useRef(null);
  const [box, setBox] = useState({ w: 1200, h: 800 });
  const [view, setView] = useState(null); // { s, x, y } escala y traslado
  const [anim, setAnim] = useState(false);
  const drag = useRef(null);
  const pointers = useRef(new Map());

  const { placed, archived } = useMemo(() => layoutOffice(rooms), [rooms]);

  // la imagen llena el ancho; en pantallas angostas arranca más cerca, centrada en los escritorios
  const base = useCallback(b => {
    const cover = Math.max(b.w / IMG_W, b.h / IMG_H);
    const fit = Math.min(b.w / IMG_W, b.h / IMG_H);
    const small = b.w < 700;
    const s = small ? cover * 1.15 : Math.max(fit, cover * 0.94);
    const cx = small ? 760 : IMG_W / 2;
    const cy = small ? 500 : IMG_H / 2;
    return clampView({ s, x: b.w / 2 - cx * s, y: b.h / 2 - cy * s }, b);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    const ro = new ResizeObserver(() => {
      const b = { w: el.clientWidth, h: el.clientHeight };
      setBox(b);
      setView(v => (v ? clampView(v, b) : base(b)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [base]);

  const minScale = Math.min(box.w / IMG_W, box.h / IMG_H);
  function clampView(v, b = box) {
    const s = Math.min(Math.max(v.s, Math.min(b.w / IMG_W, b.h / IMG_H)), 4);
    const w = IMG_W * s; const h = IMG_H * s;
    const x = w <= b.w ? (b.w - w) / 2 : Math.min(0, Math.max(b.w - w, v.x));
    const y = h <= b.h ? (b.h - h) / 2 : Math.min(0, Math.max(b.h - h, v.y));
    return { s, x, y };
  }
  const go = (v, animated = true) => { setAnim(animated); setView(clampView(v)); };
  const zoomAt = (f, px = box.w / 2, py = box.h / 2, animated = true) => {
    if (!view) return;
    const s = Math.min(4, Math.max(minScale, view.s * f));
    const k = s / view.s;
    go({ s, x: px - (px - view.x) * k, y: py - (py - view.y) * k }, animated);
  };

  // al abrir un puesto, la vista se acerca; en compu, deja lugar a la ficha de la derecha
  useEffect(() => {
    if (!view) return;
    if (!open) { go(base(box)); return; }
    const p = placed.find(x => x.r.o.slug === open);
    if (!p) return;
    const s = Math.max(view.s, Math.min(box.w / IMG_W, box.h / IMG_H) * 2.6);
    const rect = wrap.current.getBoundingClientRect();
    const covered = box.w > 700 ? Math.max(0, Math.min(520, window.innerWidth) - (window.innerWidth - rect.right)) : 0;
    const visibleW = box.w - covered;
    go({ s, x: visibleW / 2 - p.at[0] * s, y: box.h * 0.6 - p.at[1] * s });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // arrastrar, rueda y pellizco
  const onPointerDown = e => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false, dist: null };
  };
  const onPointerMove = e => {
    if (!pointers.current.has(e.pointerId) || !drag.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const rect = wrap.current.getBoundingClientRect();
    if (pts.length === 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (!drag.current.dist) { drag.current.dist = d; drag.current.v = view; return; }
      const f = d / drag.current.dist;
      const cx = (pts[0].x + pts[1].x) / 2 - rect.left; const cy = (pts[0].y + pts[1].y) / 2 - rect.top;
      const v0 = drag.current.v; const s = Math.min(4, Math.max(minScale, v0.s * f)); const k = s / v0.s;
      drag.current.moved = true;
      go({ s, x: cx - (cx - v0.x) * k, y: cy - (cy - v0.y) * k }, false);
      return;
    }
    const dx = e.clientX - drag.current.x; const dy = e.clientY - drag.current.y;
    if (!drag.current.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.current.moved) {
      // recién acá se captura el puntero: así un toque simple sigue llegando al botón del personaje
      try { wrap.current.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    }
    drag.current.moved = true;
    wrap.current.classList.add('of-drag');
    go({ ...drag.current.v, x: drag.current.v.x + dx, y: drag.current.v.y + dy }, false);
  };
  const onPointerUp = e => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2 && drag.current) drag.current.dist = null;
    if (pointers.current.size === 0) {
      wrap.current.classList.remove('of-drag');
      setTimeout(() => { drag.current = null; }, 0);
    }
  };
  useEffect(() => {
    const el = wrap.current;
    const onWheel = e => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - rect.left, e.clientY - rect.top, false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const click = slug => e => {
    if (drag.current && drag.current.moved) { e.preventDefault(); return; }
    onOpen(slug);
  };

  const v = view || base(box);
  const showTags = v.s >= 1.35; // con poco zoom solo se ven al pasar o tocar
  const k = v.s; // escala de la imagen: los carteles se mantienen legibles
  const tagFont = 12.5;

  return (
    <div
      ref={wrap}
      className="of-wrap"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className={`of-stage${anim ? ' of-anim' : ''}${showTags ? ' of-show-tags' : ''}`}
        style={{ width: IMG_W, height: IMG_H, transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})` }}
        onTransitionEnd={() => setAnim(false)}
      >
        <img className="of-bg" src="/oficina/oficina.webp" alt="La oficina de Rigel Studio de noche: tu despacho, la recepción, cuatro grupos de escritorios, la cocina, la sala de reuniones y el living." draggable="false" />

        {/* vos, en tu despacho */}
        <img src={SPRITES.trabajando} alt="" draggable="false" style={{ position: 'absolute', ...pct(...BOSS), height: H_SEAT, transform: 'translate(-46%, -100%)', pointerEvents: 'none', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.45))' }} />
        <span className="of-tag of-force" style={{ ...pct(BOSS[0], BOSS[1] - H_SEAT - 6), fontSize: tagFont / k }}>Vos</span>

        {placed.map(({ r, at, sprite, kind }) => {
          const st = r.eff.state;
          const faded = filter && filter !== st;
          const h = kind === 'seat' ? H_SEAT : H_STAND;
          const lit = st === 'desarrollo' || st === 'lanzado';
          const label = STATES.find(s => s.id === st).label.toLowerCase();
          const sub = `${r.o.char_name ? `${r.o.char_name}, ` : ''}${label}${r.eff.auto ? '*' : ''}${r.agent ? ', con agente' : ''}${r.notes && r.notes.length ? `, ${r.notes.length} notas` : ''}`;
          return (
            <React.Fragment key={r.o.slug}>
              {(lit || st === 'trabado') && (
                <span className={`of-glow ${st === 'trabado' ? 'of-glow-red' : 'of-glow-gold'}${faded ? ' of-faded' : ''}`} style={{ ...pct(at[0], at[1] - 18), width: 120, height: 60 }} />
              )}
              {sprite ? (
                <button
                  type="button"
                  className={`of-spot${open === r.o.slug ? ' of-on' : ''}${faded ? ' of-faded' : ''}`}
                  style={{ ...pct(...at), height: h }}
                  onClick={click(r.o.slug)}
                  aria-label={`${r.o.name}: ${sub}`}
                >
                  <img src={SPRITES[sprite]} alt="" draggable="false" className={st === 'desarrollo' ? 'of-bob' : st === 'lanzado' ? 'of-jump' : undefined} />
                </button>
              ) : (
                <button type="button" className={`of-spot${faded ? ' of-faded' : ''}`} style={{ ...pct(...at), width: 70, height: 70, transform: 'translate(-50%, -50%)' }} onClick={click(r.o.slug)} aria-label={`${r.o.name}: ${sub}`} />
              )}
              <span className={`of-tag${st === 'trabado' ? ' of-red of-force' : ''}${kind === 'recepcion' || open === r.o.slug ? ' of-force' : ''}${faded ? ' of-faded' : ''}`} style={{ ...pct(at[0], at[1] - (sprite ? h : 30) - 4), fontSize: tagFont / k }}>
                {r.o.name}
                {(v.s >= 1.9 || open === r.o.slug) && <small style={{ fontSize: '0.82em' }}>{sub}</small>}
              </span>
              {r.agent && sprite && (
                <img src={SPRITES.robot} alt="" draggable="false" style={{ position: 'absolute', ...pct(at[0] + 30, at[1] - 4), height: 34, transform: 'translate(-50%, -100%)', pointerEvents: 'none' }} className="of-bob" />
              )}
            </React.Fragment>
          );
        })}

        {archived.length > 0 && (
          <div className="of-archive" style={{ ...pct(...ARCHIVE), fontSize: tagFont / k * 1.1 }}>
            {archived.map(r => (
              <button key={r.o.slug} type="button" onClick={click(r.o.slug)} className={filter && filter !== r.eff.state ? 'of-faded' : undefined}>
                {r.o.name} ({STATES.find(s => s.id === r.eff.state).label.toLowerCase()})
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="of-tools">
        <button type="button" aria-label="Acercar" onClick={() => zoomAt(1.3)}>+</button>
        <button type="button" aria-label="Alejar" onClick={() => zoomAt(1 / 1.3)}>−</button>
        <button type="button" onClick={() => go(base(box))}>Toda la oficina</button>
      </div>
      <p className="of-hint">Arrastrá para moverte, con la rueda o dos dedos acercás. Tocá a alguien para abrir su proyecto.</p>
    </div>
  );
}
