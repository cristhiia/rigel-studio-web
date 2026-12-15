// Estilos de la oficina 3D (carteles, controles), separados para no cargar three.js antes de tiempo.
export const O3_CSS = `
.o3 { position: relative; width: 100%; height: min(82vh, 860px); min-height: 520px; border-radius: 18px; overflow: hidden; border: 1px solid rgba(212,175,55,0.3); background: #070B16; touch-action: none; }
.o3-stage { position: absolute; inset: 0; }
.o3 canvas { display: block; }
.o3-labels { position: absolute; inset: 0; pointer-events: none; }
.o3-anchor { pointer-events: none; }
.o3-tag { all: unset; pointer-events: auto; cursor: pointer; display: flex; flex-direction: column; align-items: center; padding: 5px 10px 6px; border-radius: 10px; background: rgba(8,13,28,0.86); border: 1px solid rgba(212,175,55,0.55); color: #EFE6D2; font-family: 'Space Grotesk', sans-serif; white-space: nowrap; transform: translateY(-50%); box-shadow: 0 6px 18px rgba(0,0,0,0.35); }
.o3-tag:hover, .o3-tag:focus-visible { border-color: #F1D67A; outline: none; }
.o3-tag-name { font-weight: 500; font-size: 12.5px; line-height: 1.2; }
.o3-far .o3-tag-sub { display: none; }
.o3-far .o3-tag { padding: 3px 8px; }
.o3-tag-sub { font-family: Inter, sans-serif; font-size: 11px; color: rgba(240,231,213,0.75); margin-top: 1px; }
.o3-trabado { border-color: #E8806E; } .o3-trabado .o3-tag-sub { color: #E8806E; }
.o3-pausa, .o3-archivado { opacity: 0.78; }
.o3-idea { border-style: dashed; }
.o3-boss { border-color: #F1D67A; background: rgba(212,175,55,0.18); }
.o3-room { cursor: default; border-color: rgba(212,175,55,0.3); }
.o3-pod { cursor: default; border: 0; background: transparent; box-shadow: none; color: #D4AF37; } .o3-pod .o3-tag-name { font-size: 14px; }
.o3-alert { cursor: default; border: 0; background: #E8806E; color: #0A0E1A; width: 26px; height: 26px; padding: 0; justify-content: center; border-radius: 50%; animation: o3-pulse 1.2s ease-in-out infinite; } .o3-alert .o3-tag-name { font-weight: 700; font-size: 16px; }
.o3-zz { cursor: default; border: 0; background: transparent; box-shadow: none; color: #EFE6D2; animation: o3-float 2.6s ease-in-out infinite; } .o3-zz .o3-tag-name { font-style: italic; font-size: 15px; }
.o3-hidden .o3-tag-sub { display: none; }
.o3-faded { opacity: 0.22 !important; }
.o3-tools { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 6px; z-index: 2; }
.o3-tools button { all: unset; cursor: pointer; min-width: 40px; height: 40px; padding: 0 12px; display: grid; place-items: center; border-radius: 100px; background: rgba(8,13,28,0.85); border: 1px solid rgba(212,175,55,0.5); color: #EFE6D2; font-family: 'Space Grotesk', sans-serif; font-size: 15px; }
.o3-tools button:hover, .o3-tools button:focus-visible { border-color: #F1D67A; }
.o3-hint { position: absolute; left: 14px; bottom: 14px; z-index: 2; color: rgba(240,231,213,0.6); font-size: 12px; pointer-events: none; }
.o3-fallback { padding: 24px; color: #EFE6D2; }
@keyframes o3-pulse { 0%,100% { transform: translateY(-50%) scale(1) } 50% { transform: translateY(-50%) scale(1.15) } }
@keyframes o3-float { 0%,100% { transform: translateY(-50%) } 50% { transform: translateY(-80%) } }
@media (max-width: 640px) { .o3 { height: 72vh; min-height: 440px; } .o3-tag-sub { display: none; } .o3-tag-name { font-size: 12px; } .o3-hint { display: none; } }
@media (prefers-reduced-motion: reduce) { .o3-alert, .o3-zz { animation: none; } }
`;
