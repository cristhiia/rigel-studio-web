import React, { useEffect, useState } from 'react';
import { STATES, WINGS } from '../../../api/_lib/oficinaCore.js';
import { EMBLEM_PATHS } from './Plano';

// Vista isométrica de la oficina: un campus nocturno de Rigel Studio.
// Cuatro alas alrededor del núcleo (la estrella de Rigel); cada habitación en corte, con su personaje,
// muebles y luz según el estado; conductos de luz dorada llevan la actividad de cada oficina al centro.
// En pantallas angostas cada ala es su propio bloque, con su nodo al final del pasillo.

const C = Math.cos(Math.PI / 6);
const S = 0.5;

const COL = {
  night: '#070B16',
  slabTop: '#0D1830',
  slabL: '#091226',
  slabR: '#060D1C',
  grid: 'rgba(212,175,55,0.07)',
  gold: '#D4AF37',
  goldHi: '#F1D67A',
  cream: '#EFE6D2',
  creamShade: '#C9BFA8',
  ember: '#E8806E',
  dim: 'rgba(240,231,213,0.35)',
  wall: 'rgba(38,66,122,0.50)',
  wallDim: 'rgba(28,46,86,0.55)',
  floor: '#13213F',
  floorDim: '#0E182F',
  fTop: '#2A3B60', fL: '#1C2A47', fR: '#15213A',
  leaf: '#6F8F7A',
};

const R = 6;      // lado de una habitación (en baldosas)
const H = 2.6;    // alto de los muros del fondo
const GAP = 2.4;  // pasillo entre habitaciones de un ala
const HUBGAP = 3.6; // pasillo grande alrededor del núcleo

const WING_QUADRANT = { producto: [-1, -1], cliente: [1, -1], interno: [-1, 1], idea: [1, 1] };

function useNarrow() {
  const q = '(max-width: 760px)';
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

// ── Armado: posición de cada habitación en baldosas ──
function gridOf(list, cols) {
  const rows = Math.ceil(list.length / cols);
  return { cols, rows, w: cols * R + (cols - 1) * GAP, d: rows * R + (rows - 1) * GAP };
}

function campusLayout(rooms) {
  const out = [];
  const wings = [];
  for (const w of WINGS) {
    const list = rooms.filter(r => r.o.wing === w.id);
    if (!list.length) continue;
    const g = gridOf(list, list.length <= 4 ? 2 : 3);
    const [qx, qy] = WING_QUADRANT[w.id];
    const x0 = qx < 0 ? -HUBGAP - g.w : HUBGAP;
    const y0 = qy < 0 ? -HUBGAP - g.d : HUBGAP;
    list.forEach((r, i) => {
      const c = i % g.cols;
      const row = Math.floor(i / g.cols);
      out.push({ ...r, x0: x0 + c * (R + GAP), y0: y0 + row * (R + GAP) });
    });
    wings.push({ id: w.id, label: w.label, x0, y0, w: g.w, d: g.d });
  }
  return { rooms: out, wings, hub: { x: 0, y: 0 }, axisX: 0 };
}

// ── Geometría ──
function makeIso(s) {
  const P = (x, y, z = 0) => [(x - y) * C * s, (x + y) * S * s - z * s];
  const poly = pts => pts.map(p => P(...p)).map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
  return { P, poly };
}

function Box({ iso, x, y, z = 0, w, d, h, top = COL.fTop, left = COL.fL, right = COL.fR, edge = null }) {
  const { poly } = iso;
  return (
    <g stroke={edge || 'none'} strokeWidth={edge ? 0.6 : 0}>
      <polygon points={poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={left} />
      <polygon points={poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])} fill={right} />
      <polygon points={poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={top} />
    </g>
  );
}

function Figure({ iso, x, y, z = 0, s, color = COL.cream, shade = COL.creamShade, pose = 'stand', dashed = false }) {
  const [px, py] = iso.P(x, y, z);
  const k = s / 14;
  if (pose === 'lie') {
    return (
      <g transform={`translate(${px} ${py}) scale(${k})`}>
        <ellipse cx="0" cy="3" rx="13" ry="4" fill="rgba(0,0,0,0.35)" />
        <rect x="-11" y="-5" width="20" height="8" rx="4" fill={color} stroke={shade} strokeWidth="0.8" />
        <circle cx="-12" cy="-3" r="4.4" fill={color} stroke={shade} strokeWidth="0.8" />
      </g>
    );
  }
  const sit = pose === 'sit' || pose === 'slump';
  const bodyH = sit ? 9 : 14;
  return (
    <g transform={`translate(${px} ${py}) scale(${k})`}>
      <ellipse cx="0" cy="1" rx="7" ry="3" fill="rgba(0,0,0,0.35)" />
      <rect x="-5" y={-bodyH} width="10" height={bodyH} rx="5" fill={color} stroke={shade} strokeWidth="0.8" strokeDasharray={dashed ? '2 1.5' : undefined} />
      <circle cx={pose === 'slump' ? -3 : 0} cy={-bodyH - (pose === 'slump' ? 2 : 5)} r="4.6" fill={color} stroke={shade} strokeWidth="0.8" />
    </g>
  );
}

function Room({ iso, s, room, onOpen, active, faded, focusable = true }) {
  const { o, eff, agent, x0, y0 } = room;
  const st = eff.state;
  const lit = st === 'desarrollo' || st === 'lanzado' || st === 'trabado';
  const dimmed = st === 'pausa' || st === 'archivado';
  const { poly, P } = iso;
  const X = u => x0 + u;
  const Y = v => y0 + v;
  const floorFill = st === 'archivado' ? '#0B1326' : dimmed ? COL.floorDim : COL.floor;
  const doorA = R * 0.55;
  const doorB = R * 0.85;
  const wallStroke = st === 'idea' ? COL.gold : dimmed ? 'rgba(212,175,55,0.35)' : 'rgba(241,214,122,0.75)';

  const open = () => onOpen(o.slug);
  return (
    <g
      className={`iso-room${faded ? ' iso-faded' : ''}${active ? ' iso-active' : ''}`}
      role={focusable ? 'button' : undefined}
      tabIndex={focusable ? 0 : -1}
      aria-hidden={focusable ? undefined : true}
      aria-label={`${o.name}: ${STATES.find(x => x.id === st).label}`}
      onClick={open}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
    >
      {/* piso */}
      <polygon points={poly([[X(0), Y(0)], [X(R), Y(0)], [X(R), Y(R)], [X(0), Y(R)]])} fill={floorFill} />
      {st !== 'idea' && [1.5, 3, 4.5].map(t => (
        <polyline key={t} points={poly([[X(t), Y(0)], [X(t), Y(R)]])} stroke="rgba(255,255,255,0.03)" strokeWidth="1" fill="none" />
      ))}
      {lit && <polygon points={poly([[X(0), Y(0)], [X(R), Y(0)], [X(R), Y(R)], [X(0), Y(R)]])} fill={st === 'trabado' ? 'url(#iso-pool-ember)' : 'url(#iso-pool)'} />}
      {st === 'archivado' && <polygon points={poly([[X(0), Y(0)], [X(R), Y(0)], [X(R), Y(R)], [X(0), Y(R)]])} fill="url(#iso-hatch)" />}

      {/* muros del fondo (en corte, vidriados) */}
      {st === 'idea' ? (
        <g fill="none" stroke={COL.gold} strokeWidth="1" strokeDasharray="4 4" opacity="0.8">
          <polygon points={poly([[X(0), Y(0), 0], [X(R), Y(0), 0], [X(R), Y(0), H], [X(0), Y(0), H]])} />
          <polygon points={poly([[X(0), Y(0), 0], [X(0), Y(R), 0], [X(0), Y(R), H], [X(0), Y(0), H]])} />
        </g>
      ) : (
        <g>
          <polygon points={poly([[X(0), Y(0), 0], [X(R), Y(0), 0], [X(R), Y(0), H], [X(0), Y(0), H]])} fill={dimmed ? COL.wallDim : 'url(#iso-wall)'} />
          <polygon points={poly([[X(0), Y(0), 0], [X(0), Y(R), 0], [X(0), Y(R), H], [X(0), Y(0), H]])} fill={dimmed ? COL.wallDim : 'url(#iso-wall2)'} />
          <polyline points={poly([[X(0), Y(R), H], [X(0), Y(0), H], [X(R), Y(0), H]])} fill="none" stroke={wallStroke} strokeWidth="1.4" />
          {/* ventana con la ciudad de noche */}
          <polygon points={poly([[X(3.6), Y(0), 1.0], [X(5.4), Y(0), 1.0], [X(5.4), Y(0), 2.1], [X(3.6), Y(0), 2.1]])} fill={dimmed ? '#0A1022' : '#0B1835'} stroke="rgba(212,175,55,0.35)" strokeWidth="0.8" />
          {lit && [3.9, 4.5, 5.0].map((u, i) => <polygon key={u} points={poly([[X(u), Y(0), 1.15 + (i % 2) * 0.25], [X(u + 0.18), Y(0), 1.15 + (i % 2) * 0.25], [X(u + 0.18), Y(0), 1.35 + (i % 2) * 0.25], [X(u), Y(0), 1.35 + (i % 2) * 0.25]])} fill="rgba(241,214,122,0.6)" />)}
        </g>
      )}

      {/* muebles y personaje */}
      {st === 'idea' && (
        <g>
          <polygon points={poly([[X(0.6), Y(0.05), 0.9], [X(3.2), Y(0.05), 0.9], [X(3.2), Y(0.05), 2.2], [X(0.6), Y(0.05), 2.2]])} fill="rgba(239,230,210,0.08)" stroke={COL.gold} strokeWidth="1" />
          <polyline points={poly([[X(0.9), Y(0.06), 1.9], [X(1.5), Y(0.06), 1.6], [X(2.0), Y(0.06), 1.9], [X(2.8), Y(0.06), 1.4]])} fill="none" stroke={COL.goldHi} strokeWidth="1.2" />
          <polyline points={poly([[X(0.9), Y(0.06), 1.2], [X(2.4), Y(0.06), 1.2]])} fill="none" stroke={COL.dim} strokeWidth="1" />
          <Figure iso={iso} s={s} x={X(1.9)} y={Y(1.6)} />
        </g>
      )}
      {(st === 'desarrollo' || st === 'trabado' || st === 'pausa' || st === 'lanzado') && (
        <g opacity={st === 'pausa' ? 0.75 : 1}>
          {/* biblioteca contra el muro izquierdo */}
          <Box iso={iso} x={X(0.05)} y={Y(2.4)} w={0.5} d={2.2} h={1.7} top="#22304F" left="#18233D" right="#121B31" />
          {[0.5, 1.0, 1.4].map(z => <polyline key={z} points={poly([[X(0.55), Y(2.4), z], [X(0.55), Y(4.6), z]])} stroke="rgba(212,175,55,0.35)" strokeWidth="1" />)}
          {/* escritorio, monitor y silla */}
          <Box iso={iso} x={X(0.9)} y={Y(0.5)} w={2.6} d={1.1} h={0.75} top={st === 'pausa' ? '#25324F' : '#33456B'} />
          <Box iso={iso} x={X(1.6)} y={Y(0.6)} z={0.75} w={1.2} d={0.12} h={0.65} top="#101828" left={st === 'trabado' ? 'rgba(232,128,110,0.9)' : st === 'pausa' ? '#0E1730' : 'url(#iso-screen)'} right="#0C1424" />
          {st === 'pausa' && <circle cx={P(X(2.75), Y(0.72), 0.85)[0]} cy={P(X(2.75), Y(0.72), 0.85)[1]} r={1.4} fill="#6FA8FF" />}
          <Box iso={iso} x={X(1.9)} y={Y(2.1)} w={0.7} d={0.7} h={0.42} top="#1E2B48" />
          {/* sillón */}
          <Box iso={iso} x={X(R - 1.7)} y={Y(2.2)} w={1.2} d={2.3} h={0.42} top="#2E3E63" />
          <Box iso={iso} x={X(R - 0.55)} y={Y(2.2)} w={0.3} d={2.3} h={1.0} top="#2E3E63" />
          {/* planta */}
          <Box iso={iso} x={X(R - 1.0)} y={Y(0.3)} w={0.5} d={0.5} h={0.4} top="#3A3328" left="#2C261E" right="#221E18" />
          <ellipse cx={P(X(R - 0.75), Y(0.55), 0.95)[0]} cy={P(X(R - 0.75), Y(0.55), 0.95)[1]} rx={s * 0.55} ry={s * 0.45} fill={COL.leaf} opacity={st === 'pausa' ? 0.5 : 0.85} />
          {/* lámpara de techo: luz */}
          {lit && <circle cx={P(X(2.2), Y(1.8), H)[0]} cy={P(X(2.2), Y(1.8), H)[1]} r={s * 0.28} fill={st === 'trabado' ? COL.ember : COL.goldHi} filter="url(#iso-glow)" />}

          {st === 'desarrollo' && <Figure iso={iso} s={s} x={X(2.25)} y={Y(2.25)} z={0.3} pose="sit" />}
          {st === 'trabado' && (
            <g>
              <Figure iso={iso} s={s} x={X(2.25)} y={Y(2.0)} z={0.3} pose="slump" color="#F3C3B8" shade={COL.ember} />
              <text x={P(X(2.9), Y(1.2), 2.4)[0]} y={P(X(2.9), Y(1.2), 2.4)[1]} fill={COL.ember} fontSize={s * 1.2} fontWeight="700" fontFamily="'Space Grotesk', sans-serif" className="iso-pulse">!</text>
            </g>
          )}
          {st === 'pausa' && (
            <g>
              <Figure iso={iso} s={s} x={X(R - 1.1)} y={Y(3.4)} z={0.45} pose="lie" />
              <text className="ofi-zz" x={P(X(R - 1.2), Y(2.6), 1.6)[0]} y={P(X(R - 1.2), Y(2.6), 1.6)[1]} fill={COL.cream} fontSize={s * 0.9} fontFamily="'Space Grotesk', sans-serif">z</text>
              <text className="ofi-zz ofi-zz2" x={P(X(R - 1.0), Y(2.3), 2.0)[0]} y={P(X(R - 1.0), Y(2.3), 2.0)[1]} fill={COL.cream} fontSize={s * 0.7} fontFamily="'Space Grotesk', sans-serif">z</text>
            </g>
          )}
          {st === 'lanzado' && <Figure iso={iso} s={s} x={X(doorA + 0.8)} y={Y(R - 0.7)} />}
          {agent && <Figure iso={iso} s={s} x={X(R - 1.1)} y={Y(3.0)} z={0.42} pose="sit" color="rgba(212,175,55,0.25)" shade={COL.goldHi} dashed />}
        </g>
      )}
      {st === 'archivado' && (
        <g opacity="0.8">
          {[[1, 1], [2.2, 1], [1, 2.2], [1.6, 1.6, 1.0], [3.8, 3.2]].map(([u, v, z = 0], i) => (
            <Box key={i} iso={iso} x={X(u)} y={Y(v)} z={z} w={1.0} d={1.0} h={0.9} top="#2B2A2E" left="#201F24" right="#18171B" edge="rgba(212,175,55,0.25)" />
          ))}
        </g>
      )}

      {/* muros del frente, bajos (en corte), con la puerta */}
      {st !== 'idea' && (
        <g>
          <Box iso={iso} x={X(0)} y={Y(R - 0.15)} w={doorA} d={0.15} h={0.35} top="#3A4D78" left="#22314F" right="#1A2640" />
          <Box iso={iso} x={X(doorB)} y={Y(R - 0.15)} w={R - doorB} d={0.15} h={0.35} top="#3A4D78" left="#22314F" right="#1A2640" />
          <Box iso={iso} x={X(R - 0.15)} y={Y(0)} w={0.15} d={R} h={0.35} top="#3A4D78" left="#22314F" right="#1A2640" />
          {st === 'lanzado' && (
            <g>
              <polygon points={poly([[X(doorA), Y(R)], [X(doorB), Y(R)], [X(doorB + 0.4), Y(R + 1.6)], [X(doorA - 0.4), Y(R + 1.6)]])} fill="url(#iso-spill)" />
              <polyline points={poly([[X(doorA), Y(R), 0], [X(doorA), Y(R), 1.9], [X(doorB), Y(R), 1.9], [X(doorB), Y(R), 0]])} fill="none" stroke={COL.goldHi} strokeWidth="1.6" filter="url(#iso-glow)" />
            </g>
          )}
        </g>
      )}
      {/* resalte al pasar o al tener el foco */}
      <polygon className="iso-hl" points={poly([[X(0), Y(0)], [X(R), Y(0)], [X(R), Y(R)], [X(0), Y(R)]])} fill="none" stroke={COL.goldHi} strokeWidth="2" />
    </g>
  );
}

function Badge({ iso, s, room, faded, bare = false }) {
  const { o, eff, x0, y0 } = room;
  const st = eff.state;
  const [bx, by] = iso.P(x0 + R / 2, y0 + R / 2, H + 2.4);
  const [lx, ly] = iso.P(x0 + R / 2, y0 + R / 2, H + 0.2);
  const ring = st === 'trabado' ? COL.ember : st === 'pausa' || st === 'archivado' ? 'rgba(212,175,55,0.45)' : COL.gold;
  const k = s / 14;
  const stateLabel = STATES.find(x => x.id === st).label.toLowerCase();
  return (
    <g className={faded ? 'iso-faded' : undefined} pointerEvents="none">
      <line x1={lx} y1={ly} x2={bx} y2={by + 13 * k} stroke={ring} strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />
      <circle cx={bx} cy={by} r={13 * k} fill="#0A1224" stroke={ring} strokeWidth="1.6" strokeDasharray={st === 'idea' ? '3 2' : undefined} filter={st === 'pausa' || st === 'archivado' ? undefined : 'url(#iso-glow-soft)'} />
      <g transform={`translate(${bx - 9 * k} ${by - 9 * k}) scale(${0.75 * k})`}>
        <path d={EMBLEM_PATHS[o.emblem] || EMBLEM_PATHS.estrella} fill="none" stroke={st === 'trabado' ? COL.ember : COL.goldHi} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {!bare && <text x={bx} y={by - 19 * k} textAnchor="middle" fill={COL.cream} fontSize={12.5 * k} fontWeight="500" fontFamily="'Space Grotesk', sans-serif" className="iso-label">{o.name}</text>}
      {!bare && <text x={bx} y={by - 31 * k} textAnchor="middle" fill={st === 'trabado' ? COL.ember : 'rgba(240,231,213,0.7)'} fontSize={10 * k} fontFamily="Inter, sans-serif" className="iso-label">
        {stateLabel}{eff.auto ? '*' : ''}{room.agent ? ', con agente' : ''}
      </text>}
    </g>
  );
}

// Conducto de luz: puerta → pasillo → eje principal → núcleo.
function trailPath(iso, room, axisX, hub) {
  const { x0, y0 } = room;
  const door = [x0 + R * 0.7, y0 + R];
  const yLane = y0 + R + GAP / 2;
  const pts = [door, [door[0], yLane], [axisX, yLane], [axisX, hub.y]];
  if (hub.x !== axisX) pts.push([hub.x, hub.y]);
  return pts.map(([x, y]) => iso.P(x, y, 0.02)).map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ');
}

function Scene({ layout, s, onOpen, open, filter, title }) {
  const iso = makeIso(s);
  const { rooms, wings, hub, axisX, small, single } = layout;
  // límites del dibujo: la losa y los carteles flotantes
  const margin = 1.6;
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const w of wings) { minX = Math.min(minX, w.x0); minY = Math.min(minY, w.y0); maxX = Math.max(maxX, w.x0 + w.w); maxY = Math.max(maxY, w.y0 + w.d); }
  if (!single) maxY = Math.max(maxY, hub.y + 2.4);
  minX -= margin; minY -= margin; maxX += margin; maxY += margin;
  const k0 = s / 14;
  const pts = [[minX, minY, 0], [maxX, minY, 0], [maxX, maxY, -1.2], [minX, maxY, -1.2]].map(c => iso.P(...c));
  for (const r of rooms) { const [a, b] = iso.P(r.x0 + R / 2, r.y0 + R / 2, H + 2.4); pts.push(single ? [a, b - 16 * k0] : [a - 70 * k0, b - 42 * k0], [a, b]); }
  const xs = pts.map(p => p[0]); const ys = pts.map(p => p[1]);
  const vb = [Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) - Math.min(...xs) + 12, Math.max(...ys) - Math.min(...ys) + 12];
  const sorted = [...rooms].sort((a, b) => (a.x0 + a.y0) - (b.x0 + b.y0));
  const fadedOf = r => Boolean(filter && filter !== r.eff.state);
  const [hx, hy] = iso.P(hub.x, hub.y, 0);
  const k = s / 14;

  // grilla del piso
  const gridLines = [];
  for (let x = Math.ceil(minX / 2) * 2; x <= maxX; x += 2) gridLines.push(iso.poly([[x, minY, 0], [x, maxY, 0]]));
  for (let y = Math.ceil(minY / 2) * 2; y <= maxY; y += 2) gridLines.push(iso.poly([[minX, y, 0], [maxX, y, 0]]));

  return (
    <svg viewBox={vb.map(n => n.toFixed(1)).join(' ')} role="group" aria-label={title} style={{ display: 'block', width: '100%', height: 'auto' }}>
      <defs>
        <radialGradient id="iso-pool" cx="0.42" cy="0.4" r="0.6">
          <stop offset="0" stopColor="rgba(241,214,122,0.42)" />
          <stop offset="0.55" stopColor="rgba(212,175,55,0.12)" />
          <stop offset="1" stopColor="rgba(212,175,55,0)" />
        </radialGradient>
        <radialGradient id="iso-pool-ember" cx="0.42" cy="0.4" r="0.6">
          <stop offset="0" stopColor="rgba(232,128,110,0.38)" />
          <stop offset="1" stopColor="rgba(232,128,110,0)" />
        </radialGradient>
        <linearGradient id="iso-spill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(241,214,122,0.45)" />
          <stop offset="1" stopColor="rgba(241,214,122,0)" />
        </linearGradient>
        <linearGradient id="iso-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(46,80,145,0.30)" />
          <stop offset="1" stopColor="rgba(30,54,104,0.75)" />
        </linearGradient>
        <linearGradient id="iso-wall2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(36,64,120,0.28)" />
          <stop offset="1" stopColor="rgba(22,42,84,0.80)" />
        </linearGradient>
        <linearGradient id="iso-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1D67A" />
          <stop offset="1" stopColor="#8E7425" />
        </linearGradient>
        <pattern id="iso-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(212,175,55,0.16)" strokeWidth="1" />
        </pattern>
        <radialGradient id="iso-sky" cx="0.5" cy="0.45" r="0.7">
          <stop offset="0" stopColor="#0E1A36" />
          <stop offset="1" stopColor={COL.night} />
        </radialGradient>
        <filter id="iso-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="iso-glow-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill="url(#iso-sky)" />

      {/* losa del edificio */}
      <polygon points={iso.poly([[minX, maxY, 0], [maxX, maxY, 0], [maxX, maxY, -1.2], [minX, maxY, -1.2]])} fill={COL.slabL} />
      <polygon points={iso.poly([[maxX, minY, 0], [maxX, maxY, 0], [maxX, maxY, -1.2], [maxX, minY, -1.2]])} fill={COL.slabR} />
      <polygon points={iso.poly([[minX, minY, 0], [maxX, minY, 0], [maxX, maxY, 0], [minX, maxY, 0]])} fill={COL.slabTop} />
      <g stroke={COL.grid} strokeWidth="1">{gridLines.map((p, i) => <polyline key={i} points={p} fill="none" />)}</g>
      <polyline points={iso.poly([[minX, maxY, 0], [maxX, maxY, 0], [maxX, minY, 0]])} fill="none" stroke="rgba(212,175,55,0.5)" strokeWidth="1.2" />

      {/* conductos de luz hacia el núcleo */}
      {!single && <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {rooms.filter(r => r.eff.state !== 'archivado').map(r => {
          const d = trailPath(iso, r, axisX, hub);
          const st = r.eff.state;
          const live = st === 'desarrollo' || st === 'lanzado' || st === 'trabado';
          const color = st === 'trabado' ? COL.ember : COL.gold;
          return (
            <g key={r.o.slug} className={fadedOf(r) ? 'iso-faded' : undefined}>
              <path d={d} stroke={color} strokeOpacity={live ? 0.35 : 0.14} strokeWidth={live ? 3 : 1.5} />
              {live && <path d={d} stroke={st === 'trabado' ? COL.ember : COL.goldHi} strokeWidth="1.6" strokeDasharray="6 14" className="iso-flow" filter="url(#iso-glow-soft)" />}
            </g>
          );
        })}
      </g>}

      {/* núcleo */}
      {!single && <g pointerEvents="none">
        <ellipse cx={hx} cy={hy} rx={(small ? 2.2 : 3.2) * s * C} ry={(small ? 2.2 : 3.2) * s * S} fill="rgba(212,175,55,0.07)" stroke="rgba(212,175,55,0.55)" strokeWidth="1.2" />
        <ellipse cx={hx} cy={hy} rx={(small ? 1.3 : 2.0) * s * C} ry={(small ? 1.3 : 2.0) * s * S} fill="none" stroke="rgba(241,214,122,0.8)" strokeWidth="1" strokeDasharray="3 4" />
        <g transform={`translate(${hx} ${hy - (small ? 26 : 38) * k}) scale(${(small ? 0.8 : 1.2) * k})`} filter="url(#iso-glow)">
          <path d="M0 -18 L4 -4 L18 0 L4 4 L0 18 L-4 4 L-18 0 L-4 -4 Z" fill={COL.goldHi} />
        </g>
      </g>}

      {sorted.map(r => <Room key={r.o.slug} iso={iso} s={s} room={r} onOpen={onOpen} active={open === r.o.slug} faded={fadedOf(r)} focusable={!single} />)}
      {sorted.map(r => <Badge key={r.o.slug} iso={iso} s={s} room={r} faded={fadedOf(r)} bare={single} />)}
    </svg>
  );
}

export const ISO_CSS = `
.iso-room { cursor: pointer; outline: none; transition: opacity .2s; }
.iso-room .iso-hl { opacity: 0; transition: opacity .15s; }
.iso-room:hover .iso-hl, .iso-room:focus-visible .iso-hl, .iso-room.iso-active .iso-hl { opacity: 1; }
.iso-faded { opacity: 0.22; }
.iso-label { paint-order: stroke; stroke: #070B16; stroke-width: 3px; stroke-linejoin: round; }
@keyframes iso-flow { to { stroke-dashoffset: -40; } }
@keyframes iso-pulse { 0%, 100% { opacity: 1 } 50% { opacity: .35 } }
.iso-flow { animation: iso-flow 1.6s linear infinite; }
.iso-pulse { animation: iso-pulse 1.4s ease-in-out infinite; }
.iso-wrap { border-radius: 18px; overflow: hidden; border: 1px solid rgba(212,175,55,0.25); background: #070B16; margin: 0 0 28px; }
.iso-wing { margin: 0 0 24px; }
.iso-card { border-radius: 14px; }
@media (prefers-reduced-motion: reduce) { .iso-flow, .iso-pulse { animation: none; } }
`;

export default function Isometrica({ rooms, onOpen, open, filter }) {
  const narrow = useNarrow();
  if (!narrow) {
    return (
      <div className="iso-wrap">
        <Scene layout={campusLayout(rooms)} s={14} onOpen={onOpen} open={open} filter={filter} title="La oficina de Rigel Studio" />
        <p style={{ margin: 0, padding: '10px 18px 14px', color: 'rgba(240,231,213,0.7)', fontSize: '0.9rem' }}>
          Productos arriba, clientes a la derecha, taller interno a la izquierda y proyectos propios abajo. Las líneas de luz llevan la actividad de cada oficina al núcleo.
        </p>
      </div>
    );
  }
  return (
    <div>
      {WINGS.map(w => {
        const list = rooms.filter(r => r.o.wing === w.id);
        if (!list.length) return null;
        return (
          <section key={w.id} className="iso-wing" aria-label={w.label}>
            <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 500, color: COL.gold, fontSize: '1.05rem', margin: '0 0 10px' }}>{w.label}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              {list.map(r => {
                const st = STATES.find(x => x.id === r.eff.state).label.toLowerCase();
                return (
                  <div key={r.o.slug} className={`iso-wrap iso-card${filter && filter !== r.eff.state ? ' iso-faded' : ''}`} style={{ margin: 0 }}>
                    <Scene layout={{ rooms: [{ ...r, x0: 0, y0: 0 }], wings: [{ id: w.id, x0: 0, y0: 0, w: R, d: R }], hub: { x: 0, y: 0 }, axisX: 0, single: true }} s={14} onOpen={onOpen} open={open} filter="" title={r.o.name} />
                    <button type="button" onClick={() => onOpen(r.o.slug)} style={{ all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', cursor: 'pointer', padding: '8px 10px 12px' }}>
                      <span style={{ display: 'block', fontFamily: "'Space Grotesk', sans-serif", fontWeight: 500, color: COL.cream, fontSize: '0.98rem', lineHeight: 1.25 }}>{r.o.name}</span>
                      <span style={{ display: 'block', color: r.eff.state === 'trabado' ? COL.ember : 'rgba(240,231,213,0.75)', fontSize: '0.82rem', marginTop: 2 }}>
                        {r.o.char_name ? `${r.o.char_name}, ` : ''}{st}{r.eff.auto ? '*' : ''}{r.agent ? ', con agente' : ''}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
