import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATES } from '../../../api/_lib/oficinaCore.js';

// La oficina de Rigel Studio en 3D: un piso de oficina en corte, de noche.
// Cubículos en el centro (un puesto por proyecto, agrupados por ala), tu despacho en la esquina del fondo,
// recepción con Juli (Prospección), cocina, sala de reuniones y living. Cada personaje hace lo que dice
// el estado de su proyecto; las líneas de luz llevan el trabajo de cada puesto hasta tu despacho.
// Se gira, se acerca y se arrastra; tocar un puesto acerca la cámara y abre la ficha.

const C = {
  night: 0x070b16,
  floor: 0x26355e, floorOffice: 0x2c3c6a, floorKitchen: 0x2e3658, floorMeet: 0x29365f,
  wall: 0x1f3264, wallIn: 0x263c74, wainscot: 0x121c3a, trim: 0xd4af37,
  wood: 0x5a4332, woodDark: 0x3e2e22, panel: 0x2a3d70, panelTop: 0x3c5290,
  chair: 0x1f2842, metal: 0x3a4566, screenOff: 0x0d1424,
  gold: 0xd4af37, goldHi: 0xf1d67a, ember: 0xe8806e, cream: 0xefe6d2, leaf: 0x5f8a6c, pot: 0x3a3328,
};
const SHIRTS = [0x2e4a8c, 0xd4af37, 0xefe6d2, 0x6c7fa8, 0x8c6a2e, 0x3c5a7a, 0x7a3b45, 0x4a6b5c];
const SKINS = [0xe8c4a0, 0xc99e78, 0x8d6347, 0xf1d2b6, 0xb07f5c];
const HAIRS = [0x1c1612, 0x4a3324, 0x2a2a2a, 0x6b4a2e, 0xc9a26a];
const EMB = {
  ancla: 'M12 3v18M8 7h8M12 3a2 2 0 100 4M5 14a7 7 0 0014 0M5 14l-2 2M19 14l2 2',
  caja: 'M3 8h18v12H3zM3 8l2-4h14l2 4M9 12h6',
  cuaderno: 'M6 3h12v18H6zM9 3v18M12 8h4M12 12h4',
  estrella: 'M12 3l2.6 5.8 6.4.7-4.8 4.3 1.4 6.2L12 17l-5.6 3 1.4-6.2L3 9.5l6.4-.7z',
};
const hashOf = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const POD = { w: 2.6, d: 2.6 };
const POD_ORIGINS = { producto: [10.2, 6.6], cliente: [20.6, 6.6], interno: [10.2, 14.6], idea: [20.6, 14.6] };
const POD_TITLES = { producto: 'Productos', cliente: 'Clientes', interno: 'Taller interno', idea: 'Proyectos propios' };
const OFFICE_DOOR = new THREE.Vector3(8, 0, 4.6);
const FLOOR_W = 37;
const FLOOR_D = 24;

// ── texturas dibujadas en canvas ──
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function cityTexture(seed = 1) {
  const t = canvasTex(1024, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#081233'); sky.addColorStop(0.55, '#14275A'); sky.addColorStop(1, '#2A3F7A');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    let r = seed * 7919;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    // estrellas y luna
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(239,230,210,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * w, rnd() * h * 0.45, 1.6, 1.6); }
    const mx = 120 + rnd() * (w - 240); const my = 70 + rnd() * 40;
    const moon = g.createRadialGradient(mx, my, 0, mx, my, 90);
    moon.addColorStop(0, 'rgba(241,214,122,0.55)'); moon.addColorStop(0.25, 'rgba(241,214,122,0.12)'); moon.addColorStop(1, 'rgba(241,214,122,0)');
    g.fillStyle = moon; g.fillRect(mx - 90, my - 90, 180, 180);
    g.fillStyle = '#F6E7B8'; g.beginPath(); g.arc(mx, my, 16, 0, Math.PI * 2); g.fill();
    // tres capas de edificios, de lejos a cerca
    const layers = [
      { color: '#1A2C5E', min: 140, max: 260, win: 0.10, light: 'rgba(241,214,122,0.55)' },
      { color: '#111F48', min: 190, max: 330, win: 0.18, light: 'rgba(241,214,122,0.8)' },
      { color: '#0A1430', min: 120, max: 240, win: 0.26, light: '#F1D67A' },
    ];
    layers.forEach((L, li) => {
      let x = -10;
      while (x < w) {
        const bw = 50 + rnd() * 90;
        const bh = L.min + rnd() * (L.max - L.min);
        const top = h - bh;
        g.fillStyle = L.color; g.fillRect(x, top, bw - 4, bh);
        if (rnd() < 0.3) { g.fillRect(x + bw * 0.4, top - 26, 4, 26); }
        for (let wy = top + 12; wy < h - 10; wy += 16) {
          for (let wx = x + 8; wx < x + bw - 14; wx += 12) {
            if (rnd() < L.win) { g.fillStyle = rnd() < 0.85 ? L.light : 'rgba(239,230,210,0.85)'; g.fillRect(wx, wy, 6, 8); }
          }
        }
        if (li === 2 && rnd() < 0.22) {
          // cartel de neón dorado
          g.save(); g.shadowColor = '#F1D67A'; g.shadowBlur = 18; g.strokeStyle = '#F1D67A'; g.lineWidth = 3;
          g.strokeRect(x + 10, top + 18, Math.min(bw - 24, 70), 22); g.restore();
        }
        x += bw;
      }
    });
    // bruma abajo
    const haze = g.createLinearGradient(0, h * 0.75, 0, h);
    haze.addColorStop(0, 'rgba(212,175,55,0)'); haze.addColorStop(1, 'rgba(212,175,55,0.18)');
    g.fillStyle = haze; g.fillRect(0, h * 0.75, w, h * 0.25);
  });
  return t;
}
function coneTexture() {
  return canvasTex(128, 192, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h);
    gr.addColorStop(0, 'rgba(255,214,140,0.65)'); gr.addColorStop(0.5, 'rgba(255,214,140,0.16)'); gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(w * 0.42, 0); g.lineTo(w * 0.58, 0); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  });
}
function woodTexture() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3B2A1E'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      const off = (y / 32) % 2 ? 0 : 128;
      for (let x = -off; x < w; x += 256) {
        const shade = 40 + ((x * 7 + y * 13) % 24);
        g.fillStyle = `rgb(${shade + 20},${shade},${shade - 12})`;
        g.fillRect(x + 1, y + 1, 254, 30);
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + 6, y + 6 + k * 6); g.bezierCurveTo(x + 80, y + 4 + k * 6, x + 160, y + 10 + k * 6, x + 250, y + 6 + k * 6); g.stroke(); }
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function posterTexture(kind) {
  return canvasTex(256, 320, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#13234A'); bg.addColorStop(1, '#0A1330');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#D4AF37'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = '#F1D67A'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
    g.save(); g.translate(w / 2, h / 2 - 20); g.scale(5, 5); g.translate(-12, -12);
    g.stroke(new Path2D(kind));
    g.restore();
  });
}
function dashboardTexture() {
  return canvasTex(512, 280, (g, w, h) => {
    g.fillStyle = '#0B1430'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#D4AF37'; g.font = '600 26px "Space Grotesk", sans-serif'; g.fillText('Rigel Studio', 24, 42);
    g.fillStyle = 'rgba(239,230,210,0.6)'; g.font = '16px Inter, sans-serif'; g.fillText('Actividad del mes', 24, 68);
    const bars = [40, 62, 55, 80, 70, 96, 88, 120, 104, 140];
    bars.forEach((v, i) => { g.fillStyle = i === bars.length - 1 ? '#F1D67A' : 'rgba(212,175,55,0.55)'; g.fillRect(28 + i * 44, h - 30 - v, 26, v); });
    g.strokeStyle = 'rgba(239,230,210,0.2)'; g.beginPath(); g.moveTo(24, h - 30); g.lineTo(w - 24, h - 30); g.stroke();
  });
}
function codeTexture(color) {
  return canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#0B1222'; g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    for (let y = 14; y < h - 8; y += 12) {
      const indent = (y * 7) % 40;
      const len = 40 + ((y * 13) % 140);
      g.globalAlpha = 0.85; g.fillRect(14 + indent, y, len, 4);
      if (y % 36 === 2) { g.globalAlpha = 0.5; g.fillRect(24 + indent + len, y, 30, 4); }
    }
    g.globalAlpha = 1;
  });
}
function carpetTexture(base, line) {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = line; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function glowTexture(rgb) {
  return canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, `rgba(${rgb},0.55)`); gr.addColorStop(0.5, `rgba(${rgb},0.18)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
}
function dashTexture() {
  const t = canvasTex(64, 8, (g, w, h) => {
    g.fillStyle = 'rgba(241,214,122,0.25)'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#F1D67A'; g.fillRect(0, 0, w * 0.35, h);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
function logoTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#0E1834'; g.fillRect(0, 0, w, h);
    g.translate(110, h / 2);
    g.fillStyle = '#F1D67A';
    g.beginPath();
    [[0, -60], [12, -12], [60, 0], [12, 12], [0, 60], [-12, 12], [-60, 0], [-12, -12]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath(); g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = '700 64px "Space Grotesk", sans-serif';
    g.fillText('Rigel', 200, 120);
    g.font = '500 40px "Space Grotesk", sans-serif';
    g.fillStyle = '#D4AF37';
    g.fillText('Studio', 202, 170);
  });
}

// ── piezas ──
function makeKit() {
  const geoCache = new Map();
  const matCache = new Map();
  const mat = (color, opts = {}) => {
    const key = `${color}|${JSON.stringify(opts)}`;
    if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.05, ...opts }));
    return matCache.get(key);
  };
  const boxGeo = (w, h, d, round) => {
    const key = `${w}|${h}|${d}|${round}`;
    if (!geoCache.has(key)) geoCache.set(key, round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d));
    return geoCache.get(key);
  };
  const box = (parent, w, h, d, color, x, y, z, { round = 0, opts, shadow = true } = {}) => {
    const m = new THREE.Mesh(boxGeo(w, h, d, round), typeof color === 'number' ? mat(color, opts) : color);
    m.position.set(x, y + h / 2, z);
    m.castShadow = shadow; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  return { mat, box, boxGeo };
}

// Persona estilo muñeco: torso redondeado, cabeza, pelo, brazos y piernas.
function makePerson(kit, { shirt, skin, hair, pose = 'sit', scale = 1 }) {
  const g = new THREE.Group();
  const { box, mat } = kit;
  const sphere = (r, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), mat(color));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
    g.add(m); return m;
  };
  const seated = pose !== 'stand' && pose !== 'cheer';
  const hipY = seated ? 0.52 : 0.82;
  // piernas
  if (seated) {
    box(g, 0.14, 0.14, 0.42, 0x1b2236, -0.1, hipY - 0.07, 0.2, { round: 0.06 });
    box(g, 0.14, 0.14, 0.42, 0x1b2236, 0.1, hipY - 0.07, 0.2, { round: 0.06 });
    box(g, 0.13, 0.42, 0.14, 0x1b2236, -0.1, 0.05, 0.38, { round: 0.06 });
    box(g, 0.13, 0.42, 0.14, 0x1b2236, 0.1, 0.05, 0.38, { round: 0.06 });
  } else {
    box(g, 0.15, hipY, 0.16, 0x1b2236, -0.1, 0, 0, { round: 0.06 });
    box(g, 0.15, hipY, 0.16, 0x1b2236, 0.1, 0, 0, { round: 0.06 });
  }
  const torso = new THREE.Group();
  torso.position.set(0, hipY, 0);
  g.add(torso);
  const tb = box(torso, 0.42, 0.5, 0.26, shirt, 0, 0, 0, { round: 0.1 });
  tb.position.y = 0.25;
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  torso.add(head);
  const hs = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), mat(skin));
  hs.castShadow = true; head.add(hs);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(hair));
  hr.position.set(0, 0.02, 0.01); hr.castShadow = true; head.add(hr);
  // brazos
  const armL = new THREE.Group(); const armR = new THREE.Group();
  armL.position.set(-0.27, 0.45, 0); armR.position.set(0.27, 0.45, 0);
  [armL, armR].forEach(a => { box(a, 0.11, 0.42, 0.11, shirt, 0, -0.42, 0, { round: 0.05 }); torso.add(a); });
  const hand = (a) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), mat(skin)); s.position.set(0, -0.44, 0); a.add(s); };
  hand(armL); hand(armR);

  const parts = { torso, head, armL, armR };
  if (pose === 'sit') { armL.rotation.x = -1.15; armR.rotation.x = -1.15; }
  if (pose === 'slump') { torso.rotation.x = 0.75; head.rotation.x = 0.3; armL.rotation.x = -1.5; armR.rotation.x = -1.5; armL.rotation.z = 0.5; armR.rotation.z = -0.5; }
  if (pose === 'sleep') { torso.rotation.x = -0.28; head.rotation.z = 0.45; head.rotation.x = -0.25; armL.rotation.z = 0.15; armR.rotation.z = -0.15; }
  if (pose === 'cheer') { armL.rotation.z = -2.6; armR.rotation.z = 2.6; }
  g.scale.setScalar(scale);
  g.userData.parts = parts;
  return g;
}

function makeRobot(kit) {
  const g = new THREE.Group();
  kit.box(g, 0.34, 0.3, 0.28, C.gold, 0, 0.2, 0, { round: 0.08, opts: { emissive: 0x6e5a1c, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.4 } });
  kit.box(g, 0.28, 0.24, 0.24, C.cream, 0, 0.52, 0, { round: 0.08 });
  const eye = kit.mat(C.goldHi, { emissive: C.goldHi, emissiveIntensity: 2.5 });
  [-0.06, 0.06].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eye); e.position.set(x, 0.65, 0.12); g.add(e); });
  return g;
}

function makePlant(kit, parent, x, z, size = 1) {
  kit.box(parent, 0.34 * size, 0.36 * size, 0.34 * size, C.pot, x, 0, z, { round: 0.05 });
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 * size, 1), kit.mat(C.leaf, { flatShading: true }));
  leaves.position.set(x, 0.62 * size, z); leaves.castShadow = true;
  parent.add(leaves);
}

function makeChair(kit, parent, x, z, rotY = 0) {
  const g = new THREE.Group();
  kit.box(g, 0.5, 0.08, 0.5, C.chair, 0, 0.42, 0, { round: 0.03 });
  kit.box(g, 0.5, 0.55, 0.08, C.chair, 0, 0.5, 0.23, { round: 0.03 });
  kit.box(g, 0.06, 0.42, 0.06, C.metal, 0, 0, 0);
  g.position.set(x, 0, z); g.rotation.y = rotY;
  parent.add(g);
  return g;
}

function makeLabel(text, sub, kind, onClick) {
  // CSS2DRenderer mueve el contenedor con transform: el estilo va en el elemento de adentro.
  const wrap = document.createElement('div');
  wrap.className = 'o3-anchor';
  const el = document.createElement(onClick ? 'button' : 'div');
  if (onClick) el.type = 'button';
  el.className = `o3-tag o3-${kind}`;
  wrap.append(el);
  const a = document.createElement('span'); a.className = 'o3-tag-name'; a.textContent = text;
  el.append(a);
  if (sub) { const b = document.createElement('span'); b.className = 'o3-tag-sub'; b.textContent = sub; el.append(b); }
  if (onClick) el.addEventListener('click', onClick);
  return new CSS2DObject(wrap);
}

// ── escena fija: piso, paredes, despacho, cocina, sala, recepción, living ──
function buildStatic(kit, scene, tex, update) {
  const { box, mat } = kit;
  const root = new THREE.Group();
  scene.add(root);

  // piso y zócalo
  const carpet = tex.carpet; carpet.repeat.set(FLOOR_W / 2, FLOOR_D / 2);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W, 0.3, FLOOR_D), [mat(C.wall), mat(C.wall), new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.42, metalness: 0.1 }), mat(C.wall), mat(C.wall), mat(C.wall)]);
  floor.position.set(FLOOR_W / 2, -0.15, FLOOR_D / 2); floor.receiveShadow = true;
  root.add(floor);
  const trimMat = mat(C.trim, { emissive: C.trim, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.3 });
  box(root, FLOOR_W + 0.1, 0.04, 0.06, trimMat, FLOOR_W / 2, -0.02, FLOOR_D + 0.02, { shadow: false });
  box(root, 0.06, 0.04, FLOOR_D + 0.1, trimMat, FLOOR_W + 0.02, -0.02, FLOOR_D / 2, { shadow: false });
  const zone = (x0, z0, x1, z1, color) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat(color, { roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.005, (z0 + z1) / 2); m.receiveShadow = true;
    root.add(m);
  };
  const wood = tex.wood; wood.repeat.set(2, 2);
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.05 });
  const woodZone = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), woodMat);
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.006, (z0 + z1) / 2); m.receiveShadow = true; root.add(m);
  };
  woodZone(0, 0, 8, 6);
  woodZone(0, 16.2, 8, 24);
  // alfombras con borde dorado bajo cada grupo de cubículos
  Object.values(POD_ORIGINS).forEach(([px, pz]) => {
    const w = POD.w * 3 + 0.8; const d = POD.d * 2 + 0.8;
    const rugM = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0x24346a, { roughness: 1 }));
    rugM.rotation.x = -Math.PI / 2; rugM.position.set(px + w / 2 - 0.4, 0.008, pz + d / 2 - 0.4); rugM.receiveShadow = true; root.add(rugM);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)), new THREE.LineBasicMaterial({ color: C.goldHi, toneMapped: false }));
    edge.rotation.x = -Math.PI / 2; edge.position.set(rugM.position.x, 0.012, rugM.position.z); root.add(edge);
  });
  zone(30, 0, 37, 5.5, C.floorKitchen);
  zone(30, 13, 37, 24, C.floorMeet);


  const WALL_H = 3.0;
  const wall = (x0, z0, x1, z1, h = WALL_H, color = C.wall) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = box(root, len, h, 0.16, color, 0, 0, 0);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    const t = box(root, len + 0.02, 0.04, 0.18, trimMat, 0, 0, 0, { shadow: false });
    t.position.set((x0 + x1) / 2, h + 0.02, (z0 + z1) / 2); t.rotation.y = m.rotation.y;
    // zócalo oscuro y moldura dorada a la altura de la mano
    const low = box(root, len, 1.0, 0.2, C.wainscot, 0, 0, 0);
    low.position.set((x0 + x1) / 2, 0.5, (z0 + z1) / 2); low.rotation.y = m.rotation.y;
    const rail = box(root, len, 0.035, 0.24, trimMat, 0, 0, 0, { shadow: false });
    rail.position.set((x0 + x1) / 2, 1.02, (z0 + z1) / 2); rail.rotation.y = m.rotation.y;
    return m;
  };
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x6f8fd0, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.2, depthWrite: false });
  const glass = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, WALL_H, 0.05), glassMat);
    m.position.set((x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    root.add(m);
    const t = box(root, len, 0.06, 0.08, trimMat, 0, 0, 0, { shadow: false });
    t.position.set(m.position.x, WALL_H, m.position.z); t.rotation.y = m.rotation.y;
    // persianas
    for (let y = 1.2; y < WALL_H - 0.2; y += 0.18) {
      const b = box(root, len * 0.94, 0.02, 0.06, 0x8c96b4, 0, 0, 0, { shadow: false });
      b.position.set(m.position.x, y, m.position.z); b.rotation.y = m.rotation.y;
    }
  };
  const windowOn = (x, z, w, rotY, seed) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), new THREE.MeshBasicMaterial({ map: cityTexture(seed), toneMapped: false }));
    win.position.set(x, 1.65, z); win.rotation.y = rotY;
    root.add(win);
    const frame = mat(0x0b1020, { metalness: 0.5 });
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    box(g, w + 0.12, 0.08, 0.08, frame, 0, 0.86, 0.02); box(g, w + 0.12, 0.08, 0.08, frame, 0, 2.38, 0.02);
    box(g, 0.06, 1.5, 0.06, frame, 0, 0.9, 0.03);
  };

  // paredes exteriores del fondo, con ventanas a la ciudad
  wall(0, 0, FLOOR_W, 0);
  wall(0, 0, 0, FLOOR_D);
  [[3, 1], [12, 2], [17, 3], [22, 4], [27, 8], [33.5, 5]].forEach(([x, s]) => windowOn(x, 0.1, 3.2, 0, s));
  [[3, 6], [10.5, 7], [13.6, 9]].forEach(([z, s]) => windowOn(0.1, z, 2.6, Math.PI / 2, s));

  // apliques de pared con su cono de luz
  const coneTex = tex.cone;
  const sconce = (x, z, rotY) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    box(g, 0.22, 0.12, 0.12, mat(C.goldHi, { emissive: C.goldHi, emissiveIntensity: 2.2 }), 0, 2.35, 0.12, { shadow: false });
    const cone = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    cone.position.set(0, 1.45, 0.11); g.add(cone);
  };
  [6.8, 14.5, 19.6, 24.6, 30.6, 36].forEach(x => sconce(x, 0.08, 0));
  [8.6, 12.1, 15.4, 22.5].forEach(z => sconce(0.08, z, Math.PI / 2));
  // guirnalda de lucecitas sobre las paredes del fondo
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe4a0, toneMapped: false }), 260);
  let bi = 0;
  const dummy = new THREE.Object3D();
  const garland = (x0, z0, x1, z1, n) => {
    for (let i = 0; i < n && bi < 260; i++) {
      const k = i / (n - 1);
      dummy.position.set(x0 + (x1 - x0) * k, 2.82 - Math.abs(Math.sin(k * Math.PI * (n / 9))) * 0.22, z0 + (z1 - z0) * k);
      dummy.updateMatrix(); bulbs.setMatrixAt(bi++, dummy.matrix);
    }
  };
  garland(0.3, 0.25, FLOOR_W - 0.3, 0.25, 150);
  garland(0.25, 0.3, 0.25, FLOOR_D - 0.3, 100);
  bulbs.count = bi;
  root.add(bulbs);
  update.push(t => { bulbs.material.color.setHSL(0.12, 0.9, 0.68 + Math.sin(t * 1.5) * 0.05); });
  // cuadros con los emblemas de los productos
  const posters = [[EMB.ancla, 9.8, 0.12, 0], [EMB.caja, 34.6, 0.12, 0], [EMB.cuaderno, 0.12, 18.6, Math.PI / 2], [EMB.estrella, 0.12, 6.8, Math.PI / 2]];
  posters.forEach(([path, x, z, r]) => {
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.12), new THREE.MeshBasicMaterial({ map: posterTexture(path), toneMapped: false }));
    pm.position.set(x, 1.85, z); pm.rotation.y = r; root.add(pm);
  });

  // lámparas cálidas sobre las zonas de trabajo
  [[13.9, 9.2], [24.3, 9.2], [13.9, 17.2], [24.3, 17.2], [4, 3], [3.5, 20], [33.5, 18.5]].forEach(([x, z]) => {
    const l = new THREE.PointLight(0xffd38a, 9, 9, 1.6);
    l.position.set(x, 2.9, z); root.add(l);
  });

  // tu despacho (fondo izquierda), con vidrio y persianas
  glass(0, 6, 6.6, 6);
  glass(8, 0, 8, 3.6);
  wall(8, 5.4, 8, 6, WALL_H, C.wallIn);
  wall(6.6, 6, 8, 6, WALL_H, C.wallIn);
  // escritorio en L, sillón, biblioteca, cartel de Rigel
  box(root, 2.6, 0.06, 1.0, C.wood, 3.6, 0.74, 2.2, { round: 0.02 });
  box(root, 1.0, 0.06, 1.6, C.wood, 2.3, 0.74, 3.3, { round: 0.02 });
  box(root, 2.5, 0.72, 0.06, C.woodDark, 3.6, 0, 1.75);
  box(root, 0.06, 0.72, 1.5, C.woodDark, 1.85, 0, 3.3);
  const bossScreen = mat(C.screenOff, { emissive: 0xffffff, emissiveIntensity: 1.1, map: tex.codeGold, emissiveMap: tex.codeGold });
  [[3.0, 2.0], [4.1, 2.0]].forEach(([x, z]) => { box(root, 0.9, 0.56, 0.05, C.metal, x, 0.95, z); const s = box(root, 0.84, 0.5, 0.01, bossScreen, x, 0.98, z + 0.035, { shadow: false }); s.userData.noShadow = true; box(root, 0.08, 0.18, 0.08, C.metal, x, 0.78, z); });
  box(root, 0.5, 0.02, 0.18, 0x10141f, 3.55, 0.8, 2.55);
  makeChair(kit, root, 3.55, 3.05, 0);
  const boss = makePerson(kit, { shirt: 0x14203f, skin: 0xd9b08c, hair: 0x2a1c12, pose: 'sit' });
  boss.position.set(3.55, 0, 3.05); boss.rotation.y = Math.PI;
  box(boss.userData.parts.torso, 0.44, 0.04, 0.28, trimMat, 0, 0.47, 0); // detalle dorado
  root.add(boss);
  update.push(t => { boss.userData.parts.armL.rotation.x = -1.15 + Math.sin(t * 9) * 0.06; boss.userData.parts.armR.rotation.x = -1.15 + Math.sin(t * 9 + 1.7) * 0.06; });
  // biblioteca con libros
  box(root, 0.4, 2.2, 1.8, C.woodDark, 0.35, 0, 4.4);
  for (let i = 0; i < 4; i++) {
    box(root, 0.36, 0.04, 1.7, C.wood, 0.37, 0.45 + i * 0.48, 4.4, { shadow: false });
    for (let k = 0; k < 7; k++) box(root, 0.26, 0.32, 0.12, [C.gold, 0x3a5080, C.cream, 0x7a3b45][(i + k) % 4], 0.38, 0.49 + i * 0.48, 3.7 + k * 0.2, { shadow: false });
  }
  // cartel de Rigel en la pared del despacho
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: tex.logo, toneMapped: false }));
  logo.position.set(6.2, 1.9, 0.1); root.add(logo);
  makePlant(kit, root, 6.9, 0.7, 1.4);
  makePlant(kit, root, 0.7, 5.5, 1.1);
  // sillón y mesa baja
  box(root, 1.6, 0.4, 0.7, 0x2b3d65, 5.6, 0, 4.9, { round: 0.12 });
  box(root, 1.6, 0.5, 0.2, 0x2b3d65, 5.6, 0.25, 5.25, { round: 0.08 });
  const tag = makeLabel('Vos', 'tu despacho', 'boss');
  tag.position.set(3.55, 2.2, 3.05); root.add(tag);

  // cocina (fondo derecha)
  wall(30.0, 0.0, 30.0, 3.2, WALL_H, C.wallIn);
  box(root, 6.2, 0.9, 0.6, 0x2a3556, 33.2, 0, 0.45, { round: 0.03 });
  box(root, 6.2, 0.05, 0.64, 0x8c96b4, 33.2, 0.9, 0.45, { opts: { metalness: 0.6, roughness: 0.3 } });
  box(root, 0.9, 2.1, 0.75, 0xbcc3d6, 35.8, 0, 1.6, { round: 0.05, opts: { metalness: 0.5, roughness: 0.35 } });
  const vend = box(root, 1.0, 2.1, 0.8, 0x10141f, 35.8, 0, 3.2, { round: 0.04 });
  const vendFront = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.4), new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, (g) => { g.fillStyle = '#0D1530'; g.fillRect(0, 0, 64, 128); const cs = ['#D4AF37', '#E8806E', '#EFE6D2', '#6C7FA8']; for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { g.fillStyle = cs[(r + c) % 4]; g.fillRect(6 + c * 14, 8 + r * 20, 9, 12); } }), toneMapped: false }));
  vendFront.position.set(35.29, 1.25, 3.2); vendFront.rotation.y = -Math.PI / 2; root.add(vendFront);
  void vend;
  box(root, 0.3, 0.38, 0.3, 0x101420, 31.7, 0.95, 0.45, { round: 0.04 });
  box(root, 1.2, 0.04, 1.2, C.wood, 32.5, 0.74, 3.4, { round: 0.02 });
  box(root, 0.1, 0.72, 0.1, C.metal, 32.5, 0, 3.4);
  makeChair(kit, root, 31.9, 3.9, Math.PI / 4);
  makeChair(kit, root, 33.2, 2.8, -Math.PI / 1.3);

  // sala de reuniones (adelante derecha)
  wall(30.0, 14.0, 36.5, 14.0, WALL_H, C.wallIn);
  wall(30.0, 14.0, 30.0, 16.2, WALL_H, C.wallIn);
  wall(30.0, 17.6, 30.0, 23.0, WALL_H, C.wallIn);
  box(root, 4.6, 0.07, 1.7, C.wood, 33.5, 0.74, 18.6, { round: 0.04 });
  box(root, 4.2, 0.7, 0.2, C.woodDark, 33.5, 0, 18.6);
  for (let i = 0; i < 4; i++) {
    makeChair(kit, root, 31.9 + i * 1.1, 17.4, Math.PI);
    makeChair(kit, root, 31.9 + i * 1.1, 19.8, 0);
  }
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshBasicMaterial({ map: tex.dashboard, toneMapped: false }));
  tv.position.set(33.5, 1.8, 14.1); root.add(tv);
  box(root, 2.5, 1.4, 0.05, 0x0b1020, 33.5, 1.15, 14.06);
  makePlant(kit, root, 35.9, 22.3, 1.3);
  const meet = makeLabel('Sala de reuniones', '', 'room');
  meet.position.set(33.5, 2.6, 18.6); root.add(meet);

  // living (adelante centro)
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), mat(0x2a2a52, { roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(19.5, 0.01, 21.2); rug.receiveShadow = true; root.add(rug);
  box(root, 3.2, 0.42, 0.9, 0x34477a, 19.5, 0, 22.6, { round: 0.14 });
  box(root, 3.2, 0.6, 0.25, 0x34477a, 19.5, 0.3, 23.0, { round: 0.1 });
  box(root, 0.9, 0.42, 1.8, 0x34477a, 17.4, 0, 21.3, { round: 0.14 });
  box(root, 1.4, 0.3, 0.8, C.wood, 19.6, 0, 21.0, { round: 0.06 });
  makePlant(kit, root, 22.5, 22.9, 1.5);
  makePlant(kit, root, 15.6, 22.9, 1.2);

  // lámparas de pie
  const floorLamp = (x, z) => {
    box(root, 0.36, 0.04, 0.36, C.metal, x, 0, z);
    box(root, 0.04, 1.6, 0.04, C.gold, x, 0, z, { opts: { metalness: 0.7, roughness: 0.3 } });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.34, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc860, emissiveIntensity: 1.6, side: THREE.DoubleSide }));
    shade.position.set(x, 1.72, z); root.add(shade);
    const l = new THREE.PointLight(0xffc870, 4, 5, 1.8); l.position.set(x, 1.6, z); root.add(l);
  };
  floorLamp(17.6, 22.7);
  floorLamp(10.9, 20.5);
  floorLamp(6.6, 22.6);
  floorLamp(31, 23.3);

  // recepción con el logo en la pared (adelante izquierda)
  wall(0.5, 16.2, 7.5, 16.2, WALL_H, C.wallIn);
  const logoWall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: tex.logo, toneMapped: false }));
  logoWall.position.set(0.6, 1.7, 19.7); logoWall.rotation.y = Math.PI / 2; root.add(logoWall);
  const counter = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.05, 32, 1, true, Math.PI * 0.05, Math.PI * 0.9), mat(C.wood, { side: THREE.DoubleSide }));
  counter.position.set(2.7, 0.525, 19.8); counter.rotation.y = Math.PI * 0.05; counter.castShadow = true; counter.receiveShadow = true;
  root.add(counter);
  const top = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.85, 32, 1, Math.PI * 0.05, Math.PI * 0.9), trimMat);
  top.rotation.x = -Math.PI / 2; top.rotation.z = Math.PI * 0.05; top.position.set(2.7, 1.06, 19.8); root.add(top);
  makePlant(kit, root, 6.8, 22.5, 1.2);
  makePlant(kit, root, 1.1, 16.8, 1.0);

  // rincón oeste: impresora, dispenser, archivo
  box(root, 0.7, 0.9, 0.6, 0xbcc3d6, 0.6, 0, 8.8, { round: 0.04 });
  box(root, 0.5, 0.25, 0.4, 0x2a3350, 0.6, 0.9, 8.8, { round: 0.03 });
  box(root, 0.4, 1.1, 0.4, 0xbcc3d6, 0.5, 0, 10.0, { round: 0.06 });
  box(root, 0.32, 0.5, 0.32, 0x6f9fd8, 0.5, 1.1, 10.0, { round: 0.1, opts: { transparent: true, opacity: 0.7 } });
  for (let i = 0; i < 3; i++) box(root, 0.5, 1.3, 0.6, 0x5c6684, 0.45, 0, 11.6 + i * 0.62, { round: 0.03 });
  makePlant(kit, root, 0.6, 14.5, 1.3);
  makePlant(kit, root, 22.8, 1.3, 1.3);
  return root;
}

// ── puestos (dinámicos) ──
function buildDesks(kit, group, rooms, tex, update, onOpen) {
  const { box, mat } = kit;
  const picks = [];
  const lines = [];
  const byWing = {};
  for (const r of rooms) (byWing[r.o.wing] ||= []).push(r);

  const place = (r, x, z, facing, reception = false) => {
    const st = r.eff.state;
    const h = hashOf(r.o.slug);
    const cell = new THREE.Group();
    cell.position.set(x, 0, z);
    cell.rotation.y = facing;
    group.add(cell);
    const tagMeshes = [];
    const own = m => { m.userData.slug = r.o.slug; tagMeshes.push(m); return m; };

    // paneles del cubículo (atrás y a la izquierda); en la recepción, el mostrador hace de escritorio
    if (!reception) own(box(cell, POD.w, 1.25, 0.07, C.panel, 0, 0, -POD.d / 2 + 0.04, { round: 0.02 }));
    if (!reception) {
      own(box(cell, 0.07, 1.25, POD.d, C.panel, -POD.w / 2 + 0.04, 0, 0, { round: 0.02 }));
      box(cell, POD.w, 0.04, 0.09, ledMat(mat, st), 0, 1.25, -POD.d / 2 + 0.04, { shadow: false });
      box(cell, 0.09, 0.04, POD.d, ledMat(mat, st), -POD.w / 2 + 0.04, 1.25, 0, { shadow: false });
    }

    if (st !== 'idea' && !reception) {
      own(box(cell, 1.9, 0.06, 0.75, C.wood, 0, 0.72, -0.6, { round: 0.02 }));
      box(cell, 0.06, 0.72, 0.7, C.woodDark, -0.9, 0, -0.6);
      box(cell, 0.06, 0.72, 0.7, C.woodDark, 0.9, 0, -0.6);
    }
    const screenMat = st === 'desarrollo' || st === 'lanzado'
      ? mat(0xffffff, { map: tex.codeGold, emissive: 0xffffff, emissiveMap: tex.codeGold, emissiveIntensity: 1.05 })
      : st === 'trabado'
        ? mat(0xffffff, { map: tex.codeRed, emissive: 0xffffff, emissiveMap: tex.codeRed, emissiveIntensity: 1.2 })
        : mat(C.screenOff);
    const monitor = (mx, rot = 0) => {
      const m = new THREE.Group(); m.position.set(mx, 0, -0.78); m.rotation.y = rot; cell.add(m);
      box(m, 0.72, 0.46, 0.05, C.metal, 0, 0.9, 0);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.4), screenMat); s.position.set(0, 1.13, 0.028); m.add(s);
      box(m, 0.06, 0.16, 0.06, C.metal, 0, 0.76, 0);
    };
    if (st !== 'idea' && st !== 'archivado') {
      monitor(-0.38, 0.12);
      monitor(0.38, -0.12);
      box(cell, 0.5, 0.02, 0.16, 0x10141f, 0, 0.78, -0.4);
      box(cell, 0.1, 0.1, 0.1, [C.cream, C.gold, 0x6c7fa8][h % 3], 0.75, 0.78, -0.45, { round: 0.03 });
    }
    // planta chica o casillero con notas
    if (r.notes && r.notes.length) {
      own(box(cell, 0.45, 0.68, 0.5, 0x3c4d78, 0.75, 0, 0.55, { round: 0.03 }));
      box(cell, 0.47, 0.03, 0.03, trimOf(mat), 0.75, 0.25, 0.81, { shadow: false });
      box(cell, 0.47, 0.03, 0.03, trimOf(mat), 0.75, 0.5, 0.81, { shadow: false });
    } else if (st !== 'archivado') {
      makePlant(kit, cell, 0.8, 0.75, 0.8);
    }

    const look = { shirt: SHIRTS[h % SHIRTS.length], skin: SKINS[(h >> 3) % SKINS.length], hair: HAIRS[(h >> 5) % HAIRS.length] };
    if (st === 'desarrollo' || st === 'trabado' || st === 'pausa') {
      makeChair(kit, cell, 0, 0.15, 0);
      const p = makePerson(kit, { ...look, pose: st === 'desarrollo' ? 'sit' : st === 'trabado' ? 'slump' : 'sleep' });
      p.position.set(0, 0, 0.15); p.rotation.y = Math.PI; cell.add(p);
      p.traverse(own);
      const ph = h % 10;
      if (st === 'desarrollo') update.push(t => { p.userData.parts.armL.rotation.x = -1.15 + Math.sin(t * 10 + ph) * 0.07; p.userData.parts.armR.rotation.x = -1.15 + Math.sin(t * 10 + ph + 1.6) * 0.07; p.userData.parts.head.rotation.y = Math.sin(t * 0.7 + ph) * 0.15; });
      if (st === 'pausa') update.push(t => { p.userData.parts.torso.position.y = 0.52 + Math.sin(t * 1.6 + ph) * 0.012; });
    }
    if (st === 'lanzado') {
      makeChair(kit, cell, 0.55, 0.35, -0.6);
      const p = makePerson(kit, { ...look, pose: 'cheer' });
      p.position.set(-0.35, 0, 0.35); p.rotation.y = Math.PI / 4 - facing; cell.add(p);
      p.traverse(own);
      const ph = h % 10;
      update.push(t => { p.position.y = Math.max(0, Math.sin(t * 4 + ph)) * 0.08; });
      // trofeo
      box(cell, 0.12, 0.05, 0.12, C.woodDark, -0.6, 0.78, -0.55);
      box(cell, 0.08, 0.2, 0.08, mat(C.gold, { metalness: 0.8, roughness: 0.25, emissive: 0x5e4a12, emissiveIntensity: 0.5 }), -0.6, 0.83, -0.55);
    }
    if (st === 'idea') {
      // pizarra con ideas y la persona pensando
      const board = new THREE.Group(); board.position.set(0, 0, -0.75); cell.add(board);
      box(board, 1.3, 0.8, 0.05, 0xe9e4d6, 0, 0.75, 0);
      box(board, 1.36, 0.04, 0.08, C.gold, 0, 0.73, 0.02, { shadow: false });
      [[-0.35, 1.25, 0x2e4a8c], [0.1, 1.15, 0xd4af37], [0.4, 1.35, 0xe8806e], [-0.2, 0.95, 0xd4af37]].forEach(([bx, by, c]) => box(board, 0.22, 0.16, 0.01, c, bx, by, 0.035, { shadow: false }));
      box(board, 0.05, 0.75, 0.05, C.metal, -0.6, 0, 0.05); box(board, 0.05, 0.75, 0.05, C.metal, 0.6, 0, 0.05);
      const p = makePerson(kit, { ...look, pose: 'stand' });
      p.position.set(0.25, 0, 0.25); p.rotation.y = Math.PI * 1.1; cell.add(p);
      p.userData.parts.armR.rotation.x = -2.2;
      p.traverse(own);
    }
    if (st === 'archivado') {
      [[-0.5, -0.55, 0], [0.1, -0.55, 0], [-0.2, -0.55, 0.42], [0.55, 0.4, 0]].forEach(([bx, bz, by]) => box(cell, 0.5, 0.4, 0.45, 0x6b5a44, bx, by + (bz < 0 ? 0.78 : 0), bz, { round: 0.02 }));
      makeChair(kit, cell, 0.3, 0.6, 0.9);
    }
    if (r.agent) {
      const bot = makeRobot(kit);
      bot.position.set(0.7, 0.78, -0.45); bot.scale.setScalar(0.7); cell.add(bot);
      update.push(t => { bot.position.y = 0.8 + Math.sin(t * 3) * 0.03; bot.rotation.y = Math.sin(t * 1.3) * 0.4; });
    }
    // luz sobre el puesto
    const lit = st === 'desarrollo' || st === 'lanzado' || st === 'trabado';
    if (lit && !reception) {
      // lámpara de escritorio
      box(cell, 0.14, 0.02, 0.14, C.metal, -0.78, 0.75, -0.8);
      const arm = box(cell, 0.03, 0.42, 0.03, C.gold, -0.78, 0.76, -0.8, { opts: { metalness: 0.7, roughness: 0.3 } });
      arm.rotation.z = 0.25;
      box(cell, 0.2, 0.08, 0.14, mat(st === 'trabado' ? C.ember : C.goldHi, { emissive: st === 'trabado' ? C.ember : C.goldHi, emissiveIntensity: 2 }), -0.66, 1.16, -0.8, { shadow: false });
    }
    if (lit) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: st === 'trabado' ? tex.glowRed : tex.glowGold, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02, -0.2); cell.add(pool);
    }
    if (st === 'trabado') {
      const warn = makeLabel('!', '', 'alert');
      warn.position.set(0, 2.55, 0.2); cell.add(warn);
    }
    if (st === 'pausa') {
      const z = makeLabel('z z', '', 'zz');
      z.position.set(0.5, 2.45, 0.2); cell.add(z);
    }
    // cartel con el nombre
    const label = STATES.find(s => s.id === st).label.toLowerCase();
    const tag = makeLabel(r.o.name, `${r.o.char_name ? `${r.o.char_name}, ` : ''}${label}${r.agent ? ', con agente' : ''}${r.notes && r.notes.length ? `, ${r.notes.length} notas` : ''}`, st, () => onOpen(r.o.slug));
    tag.position.set(0, 1.75, 0.2); cell.add(tag);
    cell.userData = { slug: r.o.slug, tag, state: st };
    picks.push(...tagMeshes);

    // línea de luz hasta el despacho
    cell.updateMatrixWorld(true);
    const world = new THREE.Vector3(); cell.localToWorld(world.set(0, 0, 0.2));
    lines.push({ from: world.clone(), state: st, slug: r.o.slug });
    return cell;
  };

  const cells = [];
  for (const wing of Object.keys(POD_ORIGINS)) {
    let list = byWing[wing] || [];
    if (wing === 'interno') {
      const juli = list.find(r => r.o.slug === 'prospeccion');
      if (juli) {
        list = list.filter(r => r !== juli);
        cells.push(place(juli, 2.9, 20.1, Math.PI * 0.75, true));
      }
    }
    const [px, pz] = POD_ORIGINS[wing];
    const cols = Math.max(3, Math.ceil(list.length / 2));
    list.forEach((r, i) => {
      const col = i % cols; const row = Math.floor(i / cols);
      const x = px + POD.w / 2 + col * POD.w;
      const z = pz + POD.d / 2 + row * POD.d;
      cells.push(place(r, x, z, row === 0 ? 0 : Math.PI));
    });

  }

  // líneas de luz: puesto → pasillo → pasillo oeste → puerta del despacho
  const flowMat = { live: [], dim: null };
  const ribbon = (a, b, live, color) => {
    const len = a.distanceTo(b);
    if (len < 0.01) return;
    const m = new THREE.MeshBasicMaterial({ color, map: live ? tex.dash.clone() : null, transparent: true, opacity: live ? 1 : 0.25, toneMapped: false, depthWrite: false });
    if (live) { m.map.needsUpdate = true; m.map.repeat.set(len * 2, 1); flowMat.live.push(m); }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.07), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -Math.atan2(b.z - a.z, b.x - a.x);
    mesh.position.set((a.x + b.x) / 2, 0.03, (a.z + b.z) / 2);
    group.add(mesh);
  };
  for (const l of lines) {
    if (l.state === 'archivado') continue;
    const live = l.state === 'desarrollo' || l.state === 'lanzado' || l.state === 'trabado';
    const color = l.state === 'trabado' ? C.ember : C.goldHi;
    const isJuli = l.slug === 'prospeccion';
    const aisleZ = isJuli ? 16.2 : Math.round((l.from.z - 0.5) / POD.d) * POD.d + 0.4;
    const pts = isJuli
      ? [l.from, new THREE.Vector3(l.from.x, 0, 16.9), new THREE.Vector3(9.2, 0, 16.9), new THREE.Vector3(9.2, 0, OFFICE_DOOR.z), OFFICE_DOOR]
      : [l.from, new THREE.Vector3(l.from.x, 0, nearestAisle(l.from.z)), new THREE.Vector3(9.2, 0, nearestAisle(l.from.z)), new THREE.Vector3(9.2, 0, OFFICE_DOOR.z), OFFICE_DOOR];
    void aisleZ;
    for (let i = 0; i < pts.length - 1; i++) ribbon(pts[i], pts[i + 1], live, color);
  }
  update.push((t, dt) => { for (const m of flowMat.live) m.map.offset.x -= dt * 1.4; });
  return { picks, cells };
}

const ledMat = (mat, st) => (st === 'desarrollo' || st === 'lanzado' ? mat(C.goldHi, { emissive: C.goldHi, emissiveIntensity: 0.9 }) : st === 'trabado' ? mat(C.ember, { emissive: C.ember, emissiveIntensity: 0.9 }) : mat(0x5266a0));
const trimOf = mat => mat(C.trim, { emissive: C.trim, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.3 });
// pasillos que no pisan puestos: delante y detrás de cada grupo
const AISLES = [5.9, 13.1, 20.4];
const nearestAisle = z => AISLES.reduce((best, a) => (Math.abs(a - z) < Math.abs(best - z) ? a : best), AISLES[0]);


export default function Oficina3D({ rooms, onOpen, open, filter }) {
  const host = useRef(null);
  const api = useRef(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  // Escena, cámara, controles y render: una sola vez.
  useEffect(() => {
    const el = host.current;
    let gl;
    try {
      gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      el.innerHTML = '<p class="o3-fallback">Este navegador no puede mostrar la oficina en 3D.</p>';
      return undefined;
    }
    const small = window.matchMedia('(max-width: 640px)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gl.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.6 : 2));
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.VSMShadowMap;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 0.92;
    el.appendChild(gl.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.className = 'o3-labels';
    el.appendChild(labels.domElement);

    const scene = new THREE.Scene();
    scene.background = canvasTex(64, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#0D1838'); gr.addColorStop(1, '#05080F');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.12;
    const center = new THREE.Vector3(FLOOR_W / 2, 0, FLOOR_D / 2);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    cam.userData.host = el;
    cam.position.set(center.x + 30, 30, center.z + 30);
    const controls = new OrbitControls(cam, gl.domElement);
    controls.target.copy(center);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = true;
    controls.minZoom = 0.6; controls.maxZoom = 5;
    controls.minPolarAngle = 0.55; controls.maxPolarAngle = 1.2;
    controls.minAzimuthAngle = 0.05; controls.maxAzimuthAngle = Math.PI / 2 - 0.05;
    controls.update();

    // luces: noche azul, luz cálida desde arriba
    scene.add(new THREE.HemisphereLight(0x6f8ee0, 0x0c1228, 0.85));
    const sun = new THREE.DirectionalLight(0xffdcae, 1.5);
    sun.position.set(center.x + 10, 26, center.z + 18);
    sun.target.position.copy(center);
    sun.castShadow = true;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 6;
    sun.shadow.blurSamples = 12;
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0x5f7fe0, 0.5);
    fill.position.set(center.x - 20, 12, center.z + 30);
    scene.add(fill);

    const tex = {
      carpet: carpetTexture('#1B2850', '#22325F'),
      codeGold: codeTexture('#F1D67A'),
      codeRed: codeTexture('#E8806E'),
      glowGold: glowTexture('241,214,122'),
      glowRed: glowTexture('232,128,110'),
      dash: dashTexture(),
      logo: logoTexture(),
      wood: woodTexture(),
      cone: coneTexture(),
      dashboard: dashboardTexture(),
    };
    const kit = makeKit();
    const staticUpdates = [];
    buildStatic(kit, scene, tex, staticUpdates);
    const dynamic = new THREE.Group();
    scene.add(dynamic);

    // post: un poco de resplandor en pantallas, líneas y carteles
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, cam));
    if (!small) {
      const ao = new GTAOPass(scene, cam, 256, 256);
      ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1.0, scale: 1.1, samples: 12 });
      ao.blendIntensity = 0.85;
      composer.addPass(ao);
    }
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), small ? 0.5 : 0.62, 0.5, 0.8);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const fit = () => {
      const w = el.clientWidth; const h = el.clientHeight;
      const aspect = w / h;
      const view = small ? 13 : 13.5; // medio alto visible en metros (con zoom 1)
      cam.left = -view * aspect; cam.right = view * aspect; cam.top = view; cam.bottom = -view;
      cam.updateProjectionMatrix();
      gl.setSize(w, h); labels.setSize(w, h); composer.setSize(w, h);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    cam.zoom = small ? 1.1 : 1.0;
    if (small) controls.target.set(14, 0, 10);
    cam.updateProjectionMatrix();

    // click en un puesto (sin contar los arrastres)
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let down = null;
    const onDown = e => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
      down = null;
      const r = gl.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, cam);
      const hit = ray.intersectObjects(state.picks, false)[0];
      if (hit && hit.object.userData.slug) onOpenRef.current(hit.object.userData.slug);
    };
    const onMove = e => {
      const r = gl.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, cam);
      gl.domElement.style.cursor = ray.intersectObjects(state.picks, false).length ? 'pointer' : 'grab';
    };
    gl.domElement.addEventListener('pointerdown', onDown);
    gl.domElement.addEventListener('pointerup', onUp);
    if (!small) gl.domElement.addEventListener('pointermove', onMove);

    // movimientos de cámara suaves (acercarse a un puesto, volver a la vista general)
    let fly = null;
    const flyTo = (target, zoom) => {
      fly = { t0: performance.now(), from: controls.target.clone(), to: target.clone(), z0: cam.zoom, z1: zoom };
    };

    const state = { picks: [], cells: [], updates: [] };
    const clock = new THREE.Clock();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      if (!reduced) { for (const u of staticUpdates) u(t, dt); for (const u of state.updates) u(t, dt); }
      if (fly) {
        const k = Math.min(1, (performance.now() - fly.t0) / 700);
        const e = 1 - (1 - k) ** 3;
        controls.target.lerpVectors(fly.from, fly.to, e);
        cam.zoom = fly.z0 + (fly.z1 - fly.z0) * e;
        cam.updateProjectionMatrix();
        if (k === 1) fly = null;
      }
      controls.update();
      labels.domElement.classList.toggle('o3-far', cam.zoom < 1.8);
      composer.render();
      labels.render(scene, cam);
    };
    loop();

    api.current = {
      scene, kit, tex, dynamic, state, flyTo, center, cam, controls,
      home: () => flyTo(small ? new THREE.Vector3(14, 0, 10) : center, small ? 1.1 : 1.0),
      zoomBy: f => { cam.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, cam.zoom * f)); cam.updateProjectionMatrix(); },
    };
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      gl.domElement.removeEventListener('pointerdown', onDown);
      gl.domElement.removeEventListener('pointerup', onUp);
      gl.domElement.removeEventListener('pointermove', onMove);
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      composer.dispose();
      gl.dispose();
      el.innerHTML = '';
      api.current = null;
    };
  }, []);

  // Puestos: se rearman cuando cambian los datos.
  const sig = JSON.stringify(rooms.map(r => [r.o.slug, r.o.name, r.o.char_name, r.o.wing, r.eff.state, r.agent, r.notes ? r.notes.length : 0, r.eff.auto]));
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    a.dynamic.traverse(o => { if (o.isCSS2DObject && o.element) o.element.remove(); });
    a.dynamic.clear();
    const updates = [];
    const { picks, cells } = buildDesks(a.kit, a.dynamic, rooms, a.tex, updates, slug => onOpenRef.current(slug));
    a.state.picks = picks;
    a.state.cells = cells;
    a.state.updates = updates;
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filtro por estado: atenúa los carteles del resto.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    for (const c of a.state.cells) c.userData.tag.element.classList.toggle('o3-faded', Boolean(filter && filter !== c.userData.state));
  }, [filter, sig]);

  // Al abrir un puesto, la cámara se acerca.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    if (!open) { a.home(); return; }
    const cell = a.state.cells.find(c => c.userData.slug === open);
    if (cell) {
      const p = new THREE.Vector3(); cell.getWorldPosition(p);
      p.y = 0.8;
      // la ficha tapa la derecha en pantallas anchas: el puesto queda centrado en lo que se ve
      const el = a.cam && a.cam.userData.host;
      const width = el ? el.clientWidth : 0;
      const panel = Math.min(520, window.innerWidth);
      if (width > 700) {
        const zoom = 3.2;
        const unitsPerPx = (a.cam.right - a.cam.left) / zoom / width;
        const covered = Math.max(0, panel - (window.innerWidth - el.getBoundingClientRect().right));
        const right = new THREE.Vector3().setFromMatrixColumn(a.cam.matrixWorld, 0);
        p.addScaledVector(right, (covered / 2) * unitsPerPx);
      }
      a.flyTo(p, 3.2);
    }
  }, [open, sig]);

  return (
    <div>
      <div className="o3" role="img" aria-label="La oficina de Rigel Studio en 3D. Los puestos también están en la lista de estados de arriba.">
        <div className="o3-stage" ref={host} />
        <div className="o3-tools">
          <button type="button" aria-label="Acercar" onClick={() => api.current && api.current.zoomBy(1.25)}>+</button>
          <button type="button" aria-label="Alejar" onClick={() => api.current && api.current.zoomBy(0.8)}>−</button>
          <button type="button" onClick={() => api.current && api.current.home()}>Toda la oficina</button>
        </div>
        <p className="o3-hint">Arrastrá para girar, con dos dedos o la rueda acercás. Tocá un puesto para abrirlo.</p>
      </div>
    </div>
  );
}
