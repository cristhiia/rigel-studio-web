import React from 'react';

// Planta de arquitecto: cada oficina es una habitación vista desde arriba, con muros de doble línea
// dorada sobre azul de plano. El estado se lee como en un plano real:
//   idea       → muros punteados (proyectado, sin construir) y un pizarrón
//   desarrollo → lámpara prendida, el personaje en el escritorio, cursor en el monitor
//   trabado    → mismo escritorio, cabeza sobre la mesa, marca roja
//   pausa      → luz baja, el personaje dormido en el sillón
//   lanzado    → puerta abierta (barrido de la hoja), el personaje en la puerta
//   archivado  → rayado de demolición y cajas, sin personaje

export const PLAN = {
  bg: '#0B1426',
  wall: '#D4AF37',
  ink: '#F0E7D5',
  dim: 'rgba(240,231,213,0.38)',
  ember: '#E8806E',
};

// Emblemas en una grilla de 24: trazos simples para la placa de la pared.
export const EMBLEM_PATHS = {
  ancla: 'M12 3v18M8 7h8M12 3a2 2 0 100 4M5 14a7 7 0 0014 0M5 14l-2 2M19 14l2 2',
  caja: 'M3 8h18v12H3zM3 8l2-4h14l2 4M9 12h6',
  cuaderno: 'M6 3h12v18H6zM9 3v18M12 8h4M12 12h4',
  lupa: 'M10 10m-6 0a6 6 0 1012 0a6 6 0 10-12 0M15 15l6 6',
  media: 'M9 3h6v9l4 5a3 3 0 01-5 3l-5-6V3M9 7h6',
  arana: 'M12 9a3 3 0 100 6a3 3 0 100-6M9 10L4 6M9 12H3M9 14l-5 4M15 10l5-4M15 12h6M15 14l5 4',
  reloj: 'M12 12m-9 0a9 9 0 1018 0a9 9 0 10-18 0M12 7v5l3 2',
  pelota: 'M12 12m-9 0a9 9 0 1018 0a9 9 0 10-18 0M12 8l4 3-1.5 4.5h-5L8 11zM12 3v5M21 11h-5M15 21l-.5-5.5M9 21l.5-5.5M3 11h5',
  camara: 'M3 8h4l2-3h6l2 3h4v12H3zM12 14m-3.5 0a3.5 3.5 0 107 0a3.5 3.5 0 10-7 0',
  engranaje: 'M12 12m-3 0a3 3 0 106 0a3 3 0 10-6 0M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  compas: 'M12 3v3M12 6l-6 15M12 6l6 15M8 15h8',
  megafono: 'M3 10v4h3l8 5V5L6 10zM18 9a4 4 0 010 6',
  pantalla: 'M3 4h18v12H3zM8 20h8M12 16v4M7 9l2 2-2 2M11 13h4',
  orbita: 'M12 12m-2 0a2 2 0 104 0a2 2 0 10-4 0M12 12m-9 0a9 4 0 1018 0a9 4 0 10-18 0M19 6m-1 0a1 1 0 102 0a1 1 0 10-2 0',
  telescopio: 'M4 14l13-6 2 4-13 6zM9 16l-3 6M11 15l3 7M17 8l2-1 2 4-2 1',
  virus: 'M12 12m-5 0a5 5 0 1010 0a5 5 0 10-10 0M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8',
  prisma: 'M12 3l8 16H4zM12 3v16M2 13h6M16 13l6-2M16 14l6 1M16 15l6 4',
  microfono: 'M9 3h6v10a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3M8 21h8',
  tijera: 'M6 6m-3 0a3 3 0 106 0a3 3 0 10-6 0M6 18m-3 0a3 3 0 106 0a3 3 0 10-6 0M8.5 7.5L21 19M8.5 16.5L21 5',
  claqueta: 'M3 9h18v12H3zM3 9l2-5 16 1-2 4M8 4.5L7 9M13 5l-1 4',
  candado: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4M12 15v2',
  estrella: 'M12 3l2.6 5.8 6.4.7-4.8 4.3 1.4 6.2L12 17l-5.6 3 1.4-6.2L3 9.5l6.4-.7z',
};

export function Emblem({ id, size = 20, color = PLAN.wall, strokeWidth = 1.5 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      <path d={EMBLEM_PATHS[id] || EMBLEM_PATHS.estrella} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Personaje visto desde arriba: hombros y cabeza. `facing` gira hacia el escritorio o la puerta.
function Figure({ x, y, color, facing = 0, slump = false, lying = false }) {
  if (lying) {
    return (
      <g transform={`translate(${x} ${y}) scale(1.2)`}>
        <rect x="-16" y="-7" width="30" height="14" rx="7" fill={PLAN.bg} stroke={color} strokeWidth="1.4" />
        <circle cx="-12" cy="0" r="5.5" fill={PLAN.bg} stroke={color} strokeWidth="1.4" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y}) rotate(${facing}) scale(1.3)`}>
      <ellipse cx="0" cy="0" rx="12" ry="7" fill={PLAN.bg} stroke={color} strokeWidth="1.4" />
      <circle cx="0" cy={slump ? -9 : -3} r="6" fill={PLAN.bg} stroke={color} strokeWidth="1.4" />
    </g>
  );
}

function Desk({ color, screen, blink }) {
  return (
    <g>
      <rect x="20" y="16" width="78" height="28" fill="none" stroke={color} strokeWidth="1" />
      <line x1="40" y1="22" x2="78" y2="22" stroke={color} strokeWidth="2.2" />
      {screen && <rect className={blink ? 'ofi-blink' : undefined} x="55" y="28" width="7" height="2.2" fill={PLAN.wall} />}
      <rect x="47" y="56" width="24" height="20" rx="3" fill="none" stroke={color} strokeWidth="0.8" strokeDasharray="2 2" />
    </g>
  );
}

function Sofa({ color }) {
  return (
    <g fill="none" stroke={color} strokeWidth="1">
      <rect x="134" y="46" width="52" height="40" rx="3" />
      <line x1="134" y1="55" x2="186" y2="55" />
      <line x1="141" y1="55" x2="141" y2="86" />
      <line x1="179" y1="55" x2="179" y2="86" />
    </g>
  );
}

// Biblioteca contra el muro de abajo y una planta: llenan la planta sin decir nada del estado.
function Back({ color }) {
  return (
    <g fill="none" stroke={color} strokeWidth="0.9">
      <rect x="14" y="124" width="70" height="14" />
      <path d="M31.5 124v14M49 124v14M66.5 124v14" />
      <circle cx="100" cy="126" r="7" />
      <path d="M100 126l-5-5M100 126l5-4M100 126l1 7" />
    </g>
  );
}

const W = 200;
const H = 150;
const DOOR_X = 132;
const DOOR_W = 30;

export function Room({ state, emblem, title, agent = false }) {
  const lit = state === 'desarrollo' || state === 'trabado' || state === 'lanzado';
  const ink = state === 'pausa' || state === 'archivado' ? PLAN.dim : PLAN.ink;
  const wall = state === 'pausa' || state === 'archivado' ? 'rgba(212,175,55,0.55)' : PLAN.wall;
  const dashed = state === 'idea' ? '5 4' : undefined;
  const hatch = `hatch-${title.replace(/[^a-z0-9]/gi, '')}`;
  const glow = `glow-${title.replace(/[^a-z0-9]/gi, '')}`;
  const furniture = state === 'idea' ? PLAN.dim : ink;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} style={{ display: 'block', width: '100%', height: 'auto' }}>
      <defs>
        <pattern id={hatch} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(212,175,55,0.22)" strokeWidth="1" />
        </pattern>
        <radialGradient id={glow} cx="0.3" cy="0.25" r="0.75">
          <stop offset="0" stopColor="rgba(212,175,55,0.20)" />
          <stop offset="1" stopColor="rgba(212,175,55,0)" />
        </radialGradient>
      </defs>

      {/* piso */}
      {lit && <rect x="6" y="6" width={W - 12} height={H - 12} fill={`url(#${glow})`} />}
      {state === 'archivado' && <rect x="6" y="6" width={W - 12} height={H - 12} fill={`url(#${hatch})`} />}

      {/* muros de doble línea, con el hueco de la puerta abajo */}
      <g fill="none" stroke={wall} strokeDasharray={dashed}>
        <path d={`M${DOOR_X} ${H - 3}H3V3H${W - 3}V${H - 3}H${DOOR_X + DOOR_W}`} strokeWidth="1.2" />
        <path d={`M${DOOR_X} ${H - 7}H7V7H${W - 7}V${H - 7}H${DOOR_X + DOOR_W}`} strokeWidth="0.7" />
        <path d={`M${DOOR_X} ${H - 7}V${H - 3}M${DOOR_X + DOOR_W} ${H - 7}V${H - 3}`} strokeWidth="1" />
      </g>

      {/* puerta: cerrada (hoja sobre el muro) o abierta (hoja girada + barrido) */}
      {state === 'lanzado' ? (
        <g fill="none" stroke={PLAN.wall}>
          <line x1={DOOR_X + DOOR_W} y1={H - 5} x2={DOOR_X + DOOR_W} y2={H - 5 - DOOR_W} strokeWidth="1.4" />
          <path d={`M${DOOR_X} ${H - 5}A${DOOR_W} ${DOOR_W} 0 0 1 ${DOOR_X + DOOR_W} ${H - 5 - DOOR_W}`} strokeWidth="0.8" strokeDasharray="2 3" />
        </g>
      ) : state !== 'idea' && (
        <line x1={DOOR_X} y1={H - 5} x2={DOOR_X + DOOR_W} y2={H - 5} stroke={wall} strokeWidth="1.4" />
      )}

      {/* placa con el emblema */}
      <g transform="translate(166 12)" opacity={state === 'pausa' || state === 'archivado' ? 0.55 : 1}>
        <svg x="0" y="0" width="20" height="20" viewBox="0 0 24 24" overflow="visible">
          <path d={EMBLEM_PATHS[emblem] || EMBLEM_PATHS.estrella} fill="none" stroke={PLAN.wall} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </g>

      {/* muebles y personaje según el estado */}
      {state === 'idea' && (
        <g>
          <line x1="12" y1="34" x2="12" y2="112" stroke={PLAN.wall} strokeWidth="3" />
          <path d="M22 50q8-8 16 0t16 0M24 72l12 8 14-14M24 96h30" fill="none" stroke={PLAN.dim} strokeWidth="1" />
          <circle cx="140" cy="100" r="22" fill="none" stroke={PLAN.dim} strokeWidth="0.8" strokeDasharray="3 3" />
          <Figure x={76} y={80} color={PLAN.ink} facing={-90} />
        </g>
      )}
      {(state === 'desarrollo' || state === 'trabado') && (
        <g>
          <Desk color={furniture} screen={state === 'desarrollo'} blink={state === 'desarrollo'} />
          <Sofa color={PLAN.dim} />
          <Back color={PLAN.dim} />
          <Figure x={59} y={state === 'trabado' ? 60 : 66} color={state === 'trabado' ? PLAN.ember : PLAN.ink} slump={state === 'trabado'} />
          {state === 'trabado' && (
            <g stroke={PLAN.ember} strokeWidth="1.6" strokeLinecap="round">
              <line x1="108" y1="20" x2="108" y2="34" />
              <line x1="108" y1="40" x2="108" y2="41" />
            </g>
          )}
        </g>
      )}
      {state === 'pausa' && (
        <g>
          <Desk color={furniture} screen={false} />
          <Sofa color={ink} />
          <Back color={PLAN.dim} />
          <Figure x={163} y={71} color={PLAN.ink} lying />
          <text className="ofi-zz" x="146" y="38" fill={PLAN.ink} fontSize="11" fontFamily="'Space Grotesk', sans-serif">z</text>
          <text className="ofi-zz ofi-zz2" x="155" y="31" fill={PLAN.ink} fontSize="8" fontFamily="'Space Grotesk', sans-serif">z</text>
        </g>
      )}
      {state === 'lanzado' && (
        <g>
          <Desk color={furniture} screen />
          <Sofa color={PLAN.dim} />
          <Back color={PLAN.dim} />
          <Figure x={DOOR_X + 4} y={H - 30} color={PLAN.ink} facing={180} />
        </g>
      )}
      {/* el agente: una segunda figura dorada, punteada, trabajando en el sillón con una pantalla */}
      {agent && state !== 'archivado' && (
        <g>
          <g transform="translate(106 98) scale(1.15)">
            <ellipse cx="0" cy="0" rx="12" ry="7" fill={PLAN.bg} stroke={PLAN.wall} strokeWidth="1.3" strokeDasharray="3 2" />
            <circle cx="0" cy="-3" r="6" fill={PLAN.bg} stroke={PLAN.wall} strokeWidth="1.3" />
          </g>
          <rect x="98" y="78" width="16" height="6" fill="none" stroke={PLAN.wall} strokeWidth="1" />
          <rect className="ofi-blink" x="104" y="80" width="4" height="1.6" fill={PLAN.wall} />
        </g>
      )}
      {state === 'archivado' && (
        <g fill={PLAN.bg} stroke={PLAN.dim} strokeWidth="1">
          {[[30, 30], [58, 30], [30, 58], [120, 90]].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <rect x={x} y={y} width="24" height="24" />
              <path d={`M${x} ${y}l24 24M${x + 24} ${y}l-24 24`} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
