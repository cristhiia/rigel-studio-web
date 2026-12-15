import React from 'react';
import { STATES, WINGS } from '../../../api/_lib/oficinaCore.js';
import { EMBLEM_PATHS } from './Plano';

// Edificio en corte: cada ala es un piso y cada proyecto un cubículo visto de frente, con profundidad.
// Lo que pasa adentro cuenta el estado: luz, personaje, muebles. Los casilleros de la pared derecha
// muestran cuántas notas de Obsidian tiene el proyecto. Tocar un cubículo abre su ficha al costado.

const COL = {
  gold: '#D4AF37', goldHi: '#F1D67A', cream: '#EFE6D2', creamShade: '#C9BFA8', ember: '#E8806E',
  back: '#1A2D57', backDim: '#101B36', side: '#13234A', sideDim: '#0C1530', ceil: '#0B1430', floor: '#1C2E55', floorDim: '#111C38',
  furn: '#2B3D65', furnDark: '#1E2C4C', leaf: '#6F8F7A',
};
const W = 200;
const H = 170;
const BX0 = 40; const BX1 = 160; const BY0 = 30; const BY1 = 124; // pared del fondo

const FLOOR_NAMES = { producto: 'Piso 4', cliente: 'Piso 3', interno: 'Piso 2', idea: 'Planta baja' };

// Persona vista de frente. pose: sit (detrás del escritorio), slump, stand, lie
function Person({ x, y, pose = 'stand', color = COL.cream, shade = COL.creamShade, dashed, glow }) {
  if (pose === 'lie') {
    return (
      <g>
        <rect x={x - 18} y={y - 5} width="34" height="10" rx="5" fill={color} stroke={shade} strokeWidth="0.8" />
        <circle cx={x - 20} cy={y - 2} r="5.5" fill={color} stroke={shade} strokeWidth="0.8" />
      </g>
    );
  }
  if (pose === 'slump') {
    return (
      <g>
        <path d={`M${x - 13} ${y + 22} Q${x - 13} ${y + 4} ${x} ${y + 4} Q${x + 13} ${y + 4} ${x + 13} ${y + 22} Z`} fill={color} stroke={shade} strokeWidth="0.8" />
        <ellipse cx={x} cy={y + 9} rx="8" ry="6.5" fill={color} stroke={shade} strokeWidth="0.8" />
      </g>
    );
  }
  const head = pose === 'sit' ? y : y - 10;
  return (
    <g>
      {glow && <ellipse cx={x} cy={head + 2} rx="16" ry="14" fill="rgba(241,214,122,0.18)" />}
      <path d={`M${x - 12} ${head + 32} Q${x - 12} ${head + 11} ${x} ${head + 11} Q${x + 12} ${head + 11} ${x + 12} ${head + 32} Z`} fill={color} stroke={shade} strokeWidth="0.8" strokeDasharray={dashed ? '2 1.5' : undefined} />
      <circle cx={x} cy={head} r="7.5" fill={color} stroke={shade} strokeWidth="0.8" />
      {pose === 'stand' && <rect x={x - 9} y={head + 30} width="18" height="24" rx="4" fill={shade} opacity="0.85" />}
    </g>
  );
}

function Cubicle({ room, onOpen, active, faded, notes }) {
  const { o, eff, agent } = room;
  const st = eff.state;
  const lit = st === 'desarrollo' || st === 'lanzado' || st === 'trabado';
  const dim = st === 'pausa' || st === 'archivado';
  const idea = st === 'idea';
  const back = idea ? 'rgba(26,45,87,0.25)' : dim ? COL.backDim : COL.back;
  const side = idea ? 'rgba(19,35,74,0.25)' : dim ? COL.sideDim : COL.side;
  const floor = idea ? 'rgba(28,46,85,0.35)' : dim ? COL.floorDim : COL.floor;
  const edge = idea ? { stroke: COL.gold, strokeDasharray: '4 3', strokeWidth: 1 } : { stroke: 'rgba(212,175,55,0.25)', strokeWidth: 0.8 };
  const id = o.slug;
  const label = STATES.find(x => x.id === st).label;
  const open = () => onOpen(o.slug);

  return (
    <div
      className={`edi-cell${faded ? ' edi-faded' : ''}${active ? ' edi-active' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${o.name}: ${label}${notes ? `, ${notes} notas` : ''}`}
      onClick={open}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ display: 'block', width: '100%', height: 'auto' }}>
        <defs>
          <radialGradient id={`edi-lamp-${id}`} cx="0.5" cy="0.25" r="0.75">
            <stop offset="0" stopColor={st === 'trabado' ? 'rgba(232,128,110,0.42)' : 'rgba(241,214,122,0.40)'} />
            <stop offset="1" stopColor="rgba(241,214,122,0)" />
          </radialGradient>
          <pattern id={`edi-hatch-${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(212,175,55,0.14)" strokeWidth="1" />
          </pattern>
        </defs>

        {/* caja: techo, paredes, piso */}
        <polygon points={`0,0 ${W},0 ${BX1},${BY0} ${BX0},${BY0}`} fill={idea ? 'transparent' : COL.ceil} {...edge} />
        <polygon points={`0,0 ${BX0},${BY0} ${BX0},${BY1} 0,${H}`} fill={side} {...edge} />
        <polygon points={`${W},0 ${BX1},${BY0} ${BX1},${BY1} ${W},${H}`} fill={side} {...edge} />
        <rect x={BX0} y={BY0} width={BX1 - BX0} height={BY1 - BY0} fill={back} {...edge} />
        <polygon points={`0,${H} ${W},${H} ${BX1},${BY1} ${BX0},${BY1}`} fill={floor} {...edge} />
        {!idea && [60, 100, 140].map(x => <line key={x} x1={x === 100 ? 100 : x} y1={BY1} x2={x === 60 ? 15 : x === 140 ? 185 : 100} y2={H} stroke="rgba(255,255,255,0.035)" />)}
        {lit && <rect x="0" y="0" width={W} height={H} fill={`url(#edi-lamp-${id})`} />}
        {st === 'archivado' && <rect x="0" y="0" width={W} height={H} fill={`url(#edi-hatch-${id})`} />}

        {/* ventana con la ciudad */}
        {!idea && (
          <g>
            <rect x="104" y="44" width="44" height="34" fill={dim ? '#0A1124' : '#0A1532'} stroke="rgba(212,175,55,0.4)" strokeWidth="0.8" />
            <line x1="126" y1="44" x2="126" y2="78" stroke="rgba(212,175,55,0.3)" strokeWidth="0.8" />
            {!dim && [[108, 66, 4, 12], [115, 60, 5, 18], [130, 63, 6, 15], [140, 58, 4, 20]].map(([x, y, w, h]) => <rect key={x} x={x} y={y} width={w} height={h} fill="#142448" />)}
            {!dim && [[116, 64], [132, 67], [141, 62], [109, 70]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="1.6" height="1.6" fill={COL.goldHi} opacity="0.8" />)}
          </g>
        )}

        {/* lámpara colgante */}
        {!idea && st !== 'archivado' && (
          <g>
            <line x1="100" y1="15" x2="100" y2="36" stroke="rgba(212,175,55,0.5)" strokeWidth="0.8" />
            <path d="M90 42 L110 42 L105 35 L95 35 Z" fill={lit ? (st === 'trabado' ? COL.ember : COL.goldHi) : '#2A3655'} />
          </g>
        )}

        {/* biblioteca en la pared izquierda */}
        {!idea && st !== 'archivado' && (
          <g stroke="rgba(212,175,55,0.35)" strokeWidth="0.8" fill={COL.furnDark}>
            <polygon points="10,30 30,42 30,112 10,128" />
            {[52, 72, 92].map((y, i) => <line key={y} x1="10" y1={y - 6 + i * 2} x2="30" y2={y + 2} />)}
            {[[13, 40], [19, 44], [14, 62], [22, 66], [16, 84]].map(([x, y], i) => <rect key={i} x={x} y={y} width="3" height="9" fill={i % 2 ? COL.gold : '#3A5080'} stroke="none" opacity={dim ? 0.4 : 0.8} />)}
          </g>
        )}

        {/* según el estado */}
        {idea && (
          <g>
            <rect x="52" y="44" width="80" height="46" fill="rgba(239,230,210,0.06)" stroke={COL.gold} strokeWidth="1.2" />
            <path d="M60 70 q8 -12 16 0 t16 0 M98 58 l10 8 12 -14 M60 82 h36" fill="none" stroke={COL.goldHi} strokeWidth="1.2" />
            <Person x={92} y={108} pose="stand" />
          </g>
        )}
        {(st === 'desarrollo' || st === 'trabado' || st === 'lanzado' || st === 'pausa') && (
          <g opacity={st === 'pausa' ? 0.8 : 1}>
            {/* sillón */}
            <rect x="134" y="118" width="54" height="14" rx="3" fill={COL.furn} />
            <rect x="134" y="130" width="54" height="16" rx="3" fill={COL.furnDark} />
            {/* planta */}
            <path d="M24 150 h16 l-2 14 h-12 Z" fill="#3A3328" />
            <ellipse cx="32" cy="142" rx="11" ry="10" fill={COL.leaf} opacity={st === 'pausa' ? 0.5 : 0.85} />
            {/* persona detrás del escritorio */}
            {st === 'desarrollo' && <Person x={88} y={88} pose="sit" glow />}
            {st === 'trabado' && <Person x={84} y={92} pose="slump" color="#F3C3B8" shade={COL.ember} />}
            {/* escritorio y monitor (de espaldas a nosotros) */}
            <polygon points="52,112 124,112 130,120 46,120" fill={COL.furn} />
            <rect x="46" y="120" width="84" height="26" fill={COL.furnDark} />
            <rect x="98" y="92" width="26" height="18" rx="1.5" fill="#0D1426" stroke={st === 'desarrollo' ? COL.goldHi : st === 'trabado' ? COL.ember : '#2A3655'} strokeWidth="1.2" />
            <rect x="109" y="110" width="4" height="3" fill="#0D1426" />
            {st === 'desarrollo' && <rect className="ofi-blink" x="104" y="106" width="5" height="1.6" fill={COL.goldHi} />}
            {st === 'pausa' && (
              <g>
                <circle cx="120" cy="107" r="1.2" fill="#6FA8FF" />
                <Person x={166} y={116} pose="lie" />
                <text className="ofi-zz" x="150" y="100" fill={COL.cream} fontSize="11" fontFamily="'Space Grotesk', sans-serif">z</text>
                <text className="ofi-zz ofi-zz2" x="160" y="92" fill={COL.cream} fontSize="8" fontFamily="'Space Grotesk', sans-serif">z</text>
              </g>
            )}
            {st === 'trabado' && <text className="iso-pulse" x="138" y="96" fill={COL.ember} fontSize="22" fontWeight="700" fontFamily="'Space Grotesk', sans-serif">!</text>}
            {st === 'lanzado' && (
              <g>
                {/* puerta abierta en la pared izquierda y el personaje recibiendo */}
                <polygon points="2,36 12,42 12,126 2,138" fill="rgba(241,214,122,0.55)" />
                <Person x={60} y={112} pose="stand" />
              </g>
            )}
            {agent && <Person x={160} y={106} pose="sit" color="rgba(212,175,55,0.22)" shade={COL.goldHi} dashed />}
          </g>
        )}
        {st === 'archivado' && (
          <g fill="#2A292E" stroke="rgba(212,175,55,0.3)" strokeWidth="0.8">
            {[[56, 120, 30, 24], [88, 124, 26, 20], [62, 100, 22, 20], [128, 116, 30, 28]].map(([x, y, w, h], i) => (
              <g key={i}><rect x={x} y={y} width={w} height={h} /><line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} /></g>
            ))}
          </g>
        )}
        {/* casilleros con las notas (pared derecha) */}
        {notes > 0 && (
          <g>
            <polygon points="168,52 188,40 188,104 168,108" fill="#22355E" stroke={COL.gold} strokeWidth="0.9" />
            <line x1="178" y1="47" x2="178" y2="106" stroke={COL.gold} strokeWidth="0.7" />
            {[58, 64, 70].map(y => <line key={y} x1="170" y1={y} x2="176" y2={y - 2} stroke="rgba(212,175,55,0.6)" strokeWidth="0.7" />)}
            {[52, 58, 64].map(y => <line key={y} x1="180" y1={y} x2="186" y2={y - 3} stroke="rgba(212,175,55,0.6)" strokeWidth="0.7" />)}
            <circle cx="178" cy="30" r="9" fill="#0A1224" stroke={COL.gold} strokeWidth="1.2" />
            <text x="178" y="33.5" textAnchor="middle" fill={COL.goldHi} fontSize="9.5" fontWeight="600" fontFamily="'Space Grotesk', sans-serif">{notes > 99 ? '99+' : notes}</text>
          </g>
        )}

        {/* emblema en la pared del fondo */}
        <g transform="translate(48 38) scale(0.62)" opacity={dim ? 0.5 : 1}>
          <path d={EMBLEM_PATHS[o.emblem] || EMBLEM_PATHS.estrella} fill="none" stroke={st === 'trabado' ? COL.ember : COL.gold} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <div className="edi-caption">
        <span className="edi-name">{o.name}</span>
        <span className="edi-sub" style={st === 'trabado' ? { color: COL.ember } : undefined}>
          {o.char_name ? `${o.char_name}, ` : ''}{label.toLowerCase()}{eff.auto ? '*' : ''}{agent ? ', con agente' : ''}
        </span>
      </div>
    </div>
  );
}

export const EDI_CSS = `
.edi { position: relative; margin: 0 0 28px; }
.edi-roof { position: relative; display: flex; justify-content: center; align-items: end; height: 70px; }
.edi-sign { display: inline-flex; gap: 12px; align-items: center; padding: 10px 22px; border: 1.5px solid ${COL.gold}; border-bottom: 0; border-radius: 14px 14px 0 0; background: #0A1224;
  font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 1.15rem; letter-spacing: .02em; color: ${COL.goldHi}; box-shadow: 0 -8px 40px rgba(212,175,55,0.15); }
.edi-building { border: 2px solid ${COL.gold}; border-radius: 6px; background: #070C1A; padding: 0 10px; }
.edi-floor { display: grid; grid-template-columns: 112px 1fr; gap: 10px; padding: 14px 0; border-bottom: 6px solid #22345C; box-shadow: 0 1px 0 rgba(212,175,55,0.5); }
.edi-floor:last-child { border-bottom: 0; box-shadow: none; }
.edi-plate { align-self: center; padding: 10px 12px; border: 1px solid rgba(212,175,55,0.45); border-radius: 8px; background: #0B1428; }
.edi-plate b { display: block; font-family: 'Space Grotesk', sans-serif; font-weight: 500; color: ${COL.gold}; font-size: .95rem; }
.edi-plate span { display: block; color: rgba(240,231,213,0.75); font-size: .82rem; margin-top: 2px; }
.edi-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
.edi-cell { cursor: pointer; border-radius: 6px; background: #0A1224; border: 1px solid rgba(212,175,55,0.18); overflow: hidden; transition: border-color .15s, opacity .2s; }
.edi-cell:hover, .edi-cell.edi-active { border-color: ${COL.goldHi}; }
.edi-cell:focus-visible { outline: 2px solid ${COL.goldHi}; outline-offset: 2px; }
.edi-caption { padding: 7px 9px 9px; border-top: 1px solid rgba(212,175,55,0.2); }
.edi-name { display: block; font-family: 'Space Grotesk', sans-serif; font-weight: 500; color: ${COL.cream}; font-size: .95rem; line-height: 1.2; }
.edi-sub { display: block; color: rgba(240,231,213,0.72); font-size: .78rem; margin-top: 2px; line-height: 1.3; }
.edi-empty { all: unset; box-sizing: border-box; display: grid; place-items: center; min-height: 100%; border: 1px dashed rgba(212,175,55,0.3); border-radius: 6px; color: rgba(240,231,213,0.55); font-size: .85rem; cursor: pointer; text-align: center; padding: 10px; }
.edi-empty:hover, .edi-empty:focus-visible { border-color: ${COL.gold}; color: ${COL.cream}; }
.edi-faded { opacity: 0.25; }
.edi-ground { height: 16px; margin: 0 -14px; border-top: 2px solid ${COL.gold}; background: repeating-linear-gradient(90deg, #0D1730 0 40px, #0B1428 40px 80px); border-radius: 0 0 10px 10px; }
@media (max-width: 900px) {
  .edi-floor { grid-template-columns: 1fr; }
  .edi-plate { justify-self: start; display: flex; gap: 10px; align-items: baseline; }
  .edi-plate span { margin: 0; }
  .edi-row { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .edi-empty { display: none; }
}
@media (max-width: 560px) {
  .edi-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .edi-building { padding: 0 6px; }
}
`;

export default function Edificio({ rooms, onOpen, open, filter, onNew }) {
  const total = rooms.length;
  return (
    <div className="edi">
      <div className="edi-roof" aria-hidden="true">
        <span className="edi-sign">
          <svg width="18" height="18" viewBox="-20 -20 40 40"><path d="M0 -18 L4 -4 L18 0 L4 4 L0 18 L-4 4 L-18 0 L-4 -4 Z" fill={COL.goldHi} /></svg>
          Rigel Studio
        </span>
      </div>
      <div className="edi-building">
        {WINGS.map(w => {
          const list = rooms.filter(r => r.o.wing === w.id);
          if (!list.length) return null;
          const free = Math.max(0, 6 - list.length);
          return (
            <section key={w.id} className="edi-floor" aria-label={`${FLOOR_NAMES[w.id]}: ${w.label}`}>
              <div className="edi-plate"><b>{w.label}</b><span>{FLOOR_NAMES[w.id]}, {list.length} {list.length === 1 ? 'oficina' : 'oficinas'}</span></div>
              <div className="edi-row">
                {list.map(r => (
                  <Cubicle key={r.o.slug} room={r} onOpen={onOpen} active={open === r.o.slug} faded={Boolean(filter && filter !== r.eff.state)} notes={r.notes ? r.notes.length : 0} />
                ))}
                {Array.from({ length: free }, (_, i) => (
                  <button key={`free-${i}`} type="button" className="edi-empty" onClick={onNew}>Espacio libre: abrir una oficina</button>
                ))}
              </div>
            </section>
          );
        })}
        <div className="edi-ground" aria-hidden="true" />
      </div>
      <p style={{ color: 'rgba(240,231,213,0.7)', fontSize: '0.9rem', margin: '12px 0 0' }}>
        {total} oficinas en cuatro pisos. El número dorado en la pared es la cantidad de notas de Obsidian del proyecto.
      </p>
    </div>
  );
}
