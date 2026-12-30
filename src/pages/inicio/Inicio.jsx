import React from 'react';
import './inicio.css';
import { Link } from 'react-router-dom';
import Contact from '../../components/sections/Contact';
import { products } from '../../data/products';

// El prototipo escribe los estilos como texto CSS; React necesita objetos.
const cache = new Map();
function css(text) {
  if (typeof text !== 'string') return text;
  let out = cache.get(text);
  if (out) return out;
  out = {};
  for (const part of text.split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const name = part.slice(0, i).trim();
    const key = name.startsWith('--') ? name : name.replace(/^-webkit-/, 'Webkit-').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = part.slice(i + 1).trim();
  }
  if (cache.size > 2000) cache.clear();
  cache.set(text, out);
  return out;
}

function OpenCta({ id, color, close }) {
  const cta = products.find(p => p.id === { keel: 'keelwise', kiosco: 'kioscopro', gestion: 'gestionpro' }[id])?.cta
    || { label: 'Contanos tu problema', href: '#contacto' };
  const style = css(`align-self: flex-start; border: 1px solid ${color}; color: ${color}; padding: 18px 30px; border-radius: 999px; font-size: 16px`);
  if (cta.href === '/keelwise') return <Link to={cta.href} style={style}>{cta.label}</Link>;
  if (cta.href.startsWith('#')) return <a href={cta.href} style={style} onClick={close}>{cta.label}</a>;
  return <a href={cta.href} target="_blank" rel="noopener noreferrer" style={style}>{cta.label}</a>;
}

export default class Inicio extends React.Component {
  constructor(props) {
    super(props);
    this.state = { shown: {}, flip: 0, cursor: '', openId: null };
    this.setRoot = (el) => { this.root = el; };
    this.setCanvas = (el) => { this.cv = el; };
    this.setCursor = (el) => { this.cur = el; };
    this.setFlip = (el) => { this.flipEl = el; };
    this.setTilt = (el) => { this.tiltEl = el; };
    this.setWork = (el) => { this.workEl = el; };
    this.setHud = (el) => { this.hud = el; };
  }
  componentDidMount() {
    if (window.location.hash) this.hashT = setTimeout(() => document.querySelector(window.location.hash.replace(/[^#\w-]/g, ''))?.scrollIntoView(), 120);
    this.onKey = (e) => { if (e.key === 'Escape' && this.state.openId) { this.root?.classList.remove('rg-open'); this.setState({ openId: null }); } };
    window.addEventListener('keydown', this.onKey);
    const c = this.cv;
    if (!c || !c.getContext) { if (this.root) for (let i = 0; i < 8; i++) { this.root.style.setProperty('--o' + i, '1'); this.root.style.setProperty('--f' + i, '0px'); } return; }
    const ctx = c.getContext('2d');
    const stars = [];
    for (let i = 0; i < 560; i++) stars.push({ x: Math.random(), y: Math.random(), z: 0.15 + Math.random() * 0.85, p: Math.random() * 6.28 });
    this.mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, px: -999, py: -999 };
    this.d = 1; this.td = 1; this.cons = 0; this.tc = 0; this.fan = 0; this.tf = 0; this.sv = 0; this.ly = 0; this.sparks = []; this.rings = [];
    this.prog = 0; this.progT = 0; this.ts = 1; this.hold = false; this.tt = 0; this.last = 0; this.tilt = { x: 0, y: 0 };
    const mob = window.innerWidth < 760;
    const gal = [[], [], []];
    const NG = mob ? 1800 : 5000;
    for (let i = 0; i < NG; i++) {
      const arm = i % 3, bulge = i < NG * 0.12;
      const r = bulge ? Math.pow(Math.random(), 1.6) * 0.22 : 0.1 + Math.pow(Math.random(), 0.75) * 0.9;
      const a = bulge ? Math.random() * 6.283 : arm * 2.094 + r * 5.6 + (Math.random() - 0.5) * 0.7 * (1.2 - r);
      gal[r < 0.2 ? 0 : (r < 0.6 ? 1 : 2)].push({ r, a, h: (Math.random() - 0.5) * (bulge ? 0.3 : 0.12) * (1.25 - r) });
    }
    const disk = [[], [], []];
    const ND = mob ? 1800 : 5500;
    for (let i = 0; i < ND; i++) {
      const r = 1.7 + Math.pow(Math.random(), 1.9) * 3.8;
      disk[r < 2.4 ? 0 : (r < 3.6 ? 1 : 2)].push({ r, a: Math.random() * 6.283, j: Math.random() });
    }
    this.litAt = [-1, -1, -1, -1, -1, -1, -1];
    const ORION = [[0.275, 0.171], [0.75, 0.207], [0.42, 0.486], [0.51, 0.468], [0.6, 0.454], [0.32, 0.836], [0.765, 0.875]];
    const EDGES = [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]];
    const fit = () => { c.width = window.innerWidth; c.height = Math.min(window.innerHeight, 1400); };
    fit();
    const frame = (t) => {
      const W = c.width, H = c.height, m = this.mouse;
      m.x += (m.tx - m.x) * 0.06; m.y += (m.ty - m.y) * 0.06; this.d += (this.td - this.d) * 0.04;
      ctx.clearRect(0, 0, W, H);
      this.sv *= 0.93;
      const n = Math.floor(stars.length * this.d);
      for (let i = 0; i < n; i++) {
        const s = stars[i];
        let x = s.x * W - (m.x - 0.5) * 60 * s.z, y = s.y * H - (m.y - 0.5) * 60 * s.z;
        const dx = x - m.px, dy = y - m.py, dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist < 150) { const f = (150 - dist) / 150 * 26 * s.z; x += dx / dist * f; y += dy / dist * f; }
        ctx.globalAlpha = (0.3 + 0.7 * Math.abs(Math.sin(t * 0.0011 * (0.4 + s.z) + s.p))) * s.z / (1 + Math.min(this.sv, 60) * 0.03);
        ctx.fillStyle = '#F0E7D5';
        const sz = 0.6 + s.z * 1.6, wv = this.sv > 4 ? Math.min(sz, 1) : sz; ctx.fillRect(x, y, wv, sz * (1 + Math.min(this.sv, 60) * 0.3 * s.z));
      }
      this.fan += (this.tf - this.fan) * 0.05;
      this.prog += (this.progT - this.prog) * 0.06;
      const dt = Math.min(60, t - (this.last || t)); this.last = t;
      this.ts += ((this.hold ? 0.06 : 1 + Math.min(this.sv, 40) * 0.12) - this.ts) * 0.08;
      this.tt += dt * this.ts;
      const tt = this.tt, pr = this.prog, pe = pr * pr * (3 - 2 * pr);
      if (this.flipEl) { const fr = this.flipEl.getBoundingClientRect(), fspan = fr.height - Math.min(window.innerHeight, 900); let fp0 = fspan > 120 ? -fr.top / (fspan - 120) : 0; this.fpT = Math.max(0, Math.min(1, fp0)); }
      this.fps = (this.fps || 0) + ((this.fpT || 0) - (this.fps || 0)) * (1 - Math.pow(0.8, (dt || 16.7) / 16.7));
      if (Math.abs((this.fpT || 0) - this.fps) < 0.002) this.fps = this.fpT || 0;
      if (Math.abs(this.fps - this.state.flip) > 0.003 || (this.fps === this.fpT && this.fps !== this.state.flip)) this.setState({ flip: this.fps });
      const fpv = this.fps, sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      let hw = 0, htx = 0, hty = 0, fq = null;
      if (this.tiltEl && fpv > 0.02 && fpv < 0.99) { fq = this.tiltEl.getBoundingClientRect(); if (fq.width) { htx = fq.left + fq.width * 0.5; hty = fq.top + fq.height * 0.5; hw = sm((fpv - 0.08) / 0.2) * (1 - sm((fpv - 0.6) / 0.2)); } }
      const gv = (0.5 + 0.5 * this.d) * (1 - 0.5 * this.cons) * (1 - 0.45 * this.fan) * (W < 760 ? 0.75 : 1) * (1 - 0.3 * hw);
      const mn = Math.min(W, H), zoom = (1 + 0.12 * pe) * (1 - 0.2 * hw);
      let cx = (W >= 900 ? W * 0.79 : W * 0.5) - (m.x - 0.5) * 40, cy = H * (W >= 900 ? 0.28 : 0.2) - (m.y - 0.5) * 30;
      if (hw > 0) { cx += (htx - cx) * hw; cy += (hty - cy) * hw; } this.hpos = [cx, cy];
      const gr = mn * 0.55 * zoom, Rs = mn * 0.052 * zoom * (1 + 0.6 * hw);
      const qq = this.q || 1;
      ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(cx, cy, Rs * 0.8, cx, cy, Rs * 7);
      gl.addColorStop(0, 'rgba(255,230,170,0.3)'); gl.addColorStop(0.4, 'rgba(212,175,55,0.08)'); gl.addColorStop(1, 'rgba(212,175,55,0)');
      ctx.globalAlpha = gv; ctx.fillStyle = gl; ctx.fillRect(cx - Rs * 7, cy - Rs * 7, Rs * 14, Rs * 14);
      const rot = tt * 0.00005, tlt = 0.95 + (m.y - 0.5) * 0.3, cs = Math.cos(tlt), sn = Math.sin(tlt), roll = -0.35 + (m.x - 0.5) * 0.2, cr = Math.cos(roll), sr = Math.sin(roll);
      const gcols = ['#FFF1C4', '#D4AF37', '#5F7BFF'];
      for (let c3 = 0; c3 < 3; c3++) {
        ctx.fillStyle = gcols[c3];
        const arr = gal[c3];
        for (let i = 0, ni = Math.floor(arr.length * qq); i < ni; i++) {
          const q = arr[i], ang = q.a + rot / (0.25 + q.r), x0 = Math.cos(ang) * q.r * gr, z0 = Math.sin(ang) * q.r * gr, y0 = q.h * gr;
          const y1 = y0 * cs - z0 * sn, z1 = y0 * sn + z0 * cs, pp = 1 / (1 - z1 / (gr * 3));
          const px = x0 * pp, py = y1 * pp;
          ctx.globalAlpha = (0.14 + 0.5 * (1 - q.r)) * gv * Math.min(1, pp);
          const sz = 0.8 + (1 - q.r) * 1.2 * pp;
          ctx.fillRect(cx + px * cr - py * sr, cy + px * sr + py * cr, sz, sz);
        }
      }
      const sinI = 0.07 + (m.y - 0.5) * 0.03, dcols = ['#FFF4D6', '#F4C842', '#C98A14'], PI = Math.PI;
      for (let c3 = 0; c3 < 3; c3++) {
        ctx.fillStyle = dcols[c3];
        const arr = disk[c3];
        for (let i = 0, ni = Math.floor(arr.length * qq); i < ni; i++) {
          const q = arr[i], th = (q.a + tt * 0.0014 / Math.pow(q.r, 1.5)) % 6.2832, sn2 = Math.sin(th);
          if (sn2 >= 0) continue;
          const co = Math.cos(th), br = 0.55 + 0.45 * co, sz = 0.6 + q.j * 1.0;
          ctx.globalAlpha = 0.6 * br * gv; ctx.fillRect(cx + q.r * Rs * co, cy + q.r * Rs * sn2 * sinI, sz, sz);
          const psi = th - PI, rho = Rs * (1.05 + (q.r - 1.7) * 0.085);
          ctx.globalAlpha = 0.9 * br * gv; ctx.fillRect(cx + rho * Math.cos(psi), cy - rho * Math.sin(psi), sz, sz);
          if (q.j < 0.45) { const rho2 = Rs * (1.03 + (q.r - 1.7) * 0.04); ctx.globalAlpha = 0.5 * br * gv; ctx.fillRect(cx + rho2 * Math.cos(psi), cy + rho2 * Math.sin(psi), sz, sz); }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      const sh = ctx.createRadialGradient(cx, cy, Rs * 0.97, cx, cy, Rs * 1.07);
      sh.addColorStop(0, 'rgba(4,6,12,1)'); sh.addColorStop(1, 'rgba(4,6,12,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = sh; ctx.fillRect(cx - Rs * 1.1, cy - Rs * 1.1, Rs * 2.2, Rs * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,244,214,1)'; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.9 * gv;
      ctx.beginPath(); ctx.arc(cx, cy, Rs * 1.035, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,200,66,1)'; ctx.lineWidth = Rs * 0.14; ctx.globalAlpha = 0.09 * gv; ctx.stroke();
      ctx.lineWidth = Rs * 0.34; ctx.globalAlpha = 0.04 * gv; ctx.stroke();
      for (let c3 = 0; c3 < 3; c3++) {
        ctx.fillStyle = dcols[c3];
        const arr = disk[c3];
        for (let i = 0, ni = Math.floor(arr.length * qq); i < ni; i++) {
          const q = arr[i], th = (q.a + tt * 0.0014 / Math.pow(q.r, 1.5)) % 6.2832, sn2 = Math.sin(th);
          if (sn2 < 0) continue;
          const co = Math.cos(th), br = 0.55 + 0.45 * co, sz = 0.6 + q.j * 1.0;
          ctx.globalAlpha = 0.8 * br * gv; ctx.fillRect(cx + q.r * Rs * co, cy + q.r * Rs * sn2 * sinI, sz, sz);
        }
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      {
        const dd = this.dust = this.dust || [];
        if (fq && fq.width) {
          const nn = W < 760 ? 3 : 6;
          if (fpv > 0.3 && fpv < 0.58 && dd.length < 2400) for (let i = 0; i < nn * 4; i++) dd.push({ x: fq.left + fq.width * (0.02 + Math.random() * 0.96), y: fq.top + fq.height * (0.06 + Math.random() * 0.88), vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, l: 1, d: 0.006 + Math.random() * 0.006, s: 1 + Math.random() * 2, b: Math.random() < 0.7, p: 1 });
          if (fpv > 0.56 && !this.absDone) {
            this.absDone = true; this.flashT = t;
            this.rings.push({ x: cx, y: cy, t0: t, k: 0.7 }, { x: cx, y: cy, t0: t, k: 1.3 }, { x: cx, y: cy, t0: t, k: 2.1 });
            for (let i = 0; i < 520; i++) { const a = Math.random() * 6.283, v = (2 + 12 * Math.sqrt(Math.random())); dd.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 1, d: 0.004 + Math.random() * 0.005, s: 1 + Math.random() * 2.4, b: Math.random() < 0.45, g: 0.05 + Math.random() * 0.04 }); }
            for (let i = 0; i < 110; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 6; this.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.01 + Math.random() * 0.01, s: 1 + Math.random() * 2.2 }); }
          }
          if (fpv > 0.56 && dd.length < 1400) for (let i = 0; i < nn; i++) dd.push({ x: cx + (Math.random() - 0.5) * Rs * 3, y: cy + Rs * 0.7, vx: (Math.random() - 0.5) * 0.6, vy: 2 + Math.random() * 3, l: 1, d: 0.003 + Math.random() * 0.004, s: 1 + Math.random() * 1.8, b: Math.random() < 0.35, r: 1, ph: Math.random() * 6.283 });
        }
        if (fpv < 0.3) this.absDone = false;
        {
          const ab = sm((fpv - 0.34) / 0.2) * (1 - sm((fpv - 0.565) / 0.02));
          if (ab > 0.01 && this.hpos) {
            const bx = this.hpos[0], by = this.hpos[1], br = Rs * (5 + 6 * ab), bgr = ctx.createRadialGradient(bx, by, Rs * 0.6, bx, by, br);
            bgr.addColorStop(0, 'rgba(140,165,255,' + (0.45 * ab).toFixed(3) + ')'); bgr.addColorStop(0.5, 'rgba(26,58,255,' + (0.25 * ab).toFixed(3) + ')'); bgr.addColorStop(1, 'rgba(26,58,255,0)');
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.fillStyle = bgr; ctx.fillRect(bx - br, by - br, br * 2, br * 2); ctx.globalCompositeOperation = 'source-over';
          }
          if (this.flashT && this.hpos && t - this.flashT < 800) {
            const fa2 = 1 - (t - this.flashT) / 800, fx = this.hpos[0], fy = this.hpos[1], fr = 120 + 720 * (1 - fa2), fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
            fg.addColorStop(0, 'rgba(255,246,222,' + (0.95 * fa2).toFixed(3) + ')'); fg.addColorStop(0.35, 'rgba(244,200,66,' + (0.4 * fa2).toFixed(3) + ')'); fg.addColorStop(1, 'rgba(26,58,255,0)');
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.fillStyle = fg; ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2); ctx.globalCompositeOperation = 'source-over';
          }
        }
        if (dd.length) {
          ctx.globalCompositeOperation = 'lighter';
          const keep = [], hp = this.hpos || [0, 0];
          for (const q of dd) {
            if (q.p) { const dx = hp[0] - q.x, dy = hp[1] - q.y, ds = Math.hypot(dx, dy) || 1; q.vx += dx / ds * 0.32 - dy / ds * 0.22; q.vy += dy / ds * 0.32 + dx / ds * 0.22; q.vx *= 0.95; q.vy *= 0.95; if (ds < 16) continue; }
            else if (q.r) { q.vx += Math.sin(q.y * 0.008 + tt * 0.0015 + q.ph) * 0.09; q.vx *= 0.985; }
            else { q.vy += q.g || 0.035; q.vx *= 0.992; }
            q.x += q.vx; q.y += q.vy; q.l -= q.d;
            if (q.l <= 0 || q.y > H + 20) continue;
            ctx.globalAlpha = Math.min(1, q.l * 1.2); ctx.fillStyle = q.b ? '#8EA5FF' : (q.p ? '#FFF1C4' : '#F4C842');
            ctx.fillRect(q.x, q.y, q.s * 0.8, q.s * 0.8 + (q.r ? q.vy * 0.4 : 0)); keep.push(q);
          }
          this.dust = keep; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
      }
      {
        // ---- las partículas construyen lo que viene (palabra por palabra y tarjeta por tarjeta)
        if (this.workEl && this.root) {
          if (!this.bwItems || ((this.fc2 = (this.fc2 || 0) + 1) % 90 === 0)) this.bwItems = Array.from(this.workEl.querySelectorAll('[data-bw]')).sort((a, b) => a.getAttribute('data-bw') - b.getAttribute('data-bw'));
          const hp2 = this.hpos || [W * 0.79, H * 0.28]; this.bwPts = this.bwPts || {};
          ctx.globalCompositeOperation = 'lighter';
          for (let ii = 0; ii < this.bwItems.length; ii++) {
            const el = this.bwItems[ii], r = el.getBoundingClientRect(), idx = +el.getAttribute('data-bw');
            const ip = Math.max(0, Math.min(1, (H * 0.98 - r.top) / (H * 0.6) - (idx < 4 ? idx * 0.05 : (idx - 4) * 0.07)));
            const o = sm((ip - 0.62) / 0.38);
            const ov = o.toFixed(2); this.lastO = this.lastO || {}; if (this.lastO[idx] !== ov) { this.lastO[idx] = ov; this.root.style.setProperty('--o' + idx, ov); this.root.style.setProperty('--f' + idx, (window.innerWidth < 760 ? 0 : (1 - o) * 10).toFixed(1) + 'px'); }
            if (ip <= 0 || o >= 0.99 || !r.width) continue;
            let P = this.bwPts[idx];
            if (!P || Math.abs(P.w - r.width) > 2 || Math.abs(P.h - r.height) > 2) P = this.bwPts[idx] = this.mkPts(el, r, idx >= 4);
            for (const q of P.pts) {
              const tl = Math.max(0, Math.min(1, (ip - q.d * 0.4) / 0.6));
              if (tl <= 0) continue;
              const e = 1 - Math.pow(1 - tl, 3), tx = r.left + q.x, ty = r.top + q.y, dx = tx - hp2[0], dy = ty - hp2[1], dl = Math.hypot(dx, dy) || 1, arc = Math.sin(e * Math.PI) * (40 + q.d * 90) * q.a;
              ctx.globalAlpha = Math.min(1, tl * 2.5) * (1 - o) * (0.6 + 0.4 * Math.sin(t * 0.004 + q.d * 20));
              ctx.fillStyle = q.b ? '#8EA5FF' : '#F4C842';
              const sz = 1 + e * 1.3; ctx.fillRect(hp2[0] + dx * e - dy / dl * arc, hp2[1] + dy * e + dx / dl * arc, sz, sz);
            }
          }
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
      }
      {
        // ---- estrellas del manifiesto
        if (this.root && (!this.arts || ((this.fc = (this.fc || 0) + 1) % 45 === 0))) this.arts = Array.from(this.root.querySelectorAll('[data-reveal]'));
        const arts = this.arts || [], PI2 = Math.PI;
        this.starT = this.starT || []; this.starPos = [];
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < arts.length; i++) {
          const r = arts[i].getBoundingClientRect();
          if (r.bottom < -80 || r.top > H + 80) continue;
          const on = !!this.state.shown['m' + (i + 1)], sx2 = r.left + 14, sy2 = r.top + (W < 760 ? 34 : 46);
          if (on && !this.starT[i]) {
            this.starT[i] = t;
            for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, v = 0.6 + Math.random() * 3; this.sparks.push({ x: sx2, y: sy2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.016, s: 1 + Math.random() * 1.8 }); }
            this.rings.push({ x: sx2, y: sy2, t0: t, k: 0.22 });
          }
          const age = on ? Math.min(1, (t - this.starT[i]) / 1400) : 0, grow = 1 - Math.pow(1 - age, 3), flash = on && age < 1 ? Math.sin(age * PI2) : 0;
          const dh = Math.hypot(m.px - sx2, m.py - sy2), near = Math.max(0, 1 - dh / 130);
          const R0 = on ? (3 + 4 * grow + near * 3 + flash * 4) : 1.5, tw = 0.85 + 0.15 * Math.sin(t * 0.003 + i * 1.7);
          const ST = [{ c: '170,200,255', k: 'x', sp: 4 }, { c: '255,120,70', k: 'giant' }, { c: '120,225,255', k: 'bin' }, { c: '244,200,66', k: 'ring' }, { c: '190,160,255', k: 'pulsar' }, { c: '210,225,255', k: 'x', sp: 8 }][i % 6], col = ST.c;
          this.starPos.push([sx2, sy2, on]);
          if (on && near > 0.25 && Math.random() < 0.18) this.sparks.push({ x: sx2, y: sy2, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, l: 1, d: 0.03, s: 1 + Math.random() });
          const gg = ctx.createRadialGradient(sx2, sy2, 0, sx2, sy2, R0 * 6);
          gg.addColorStop(0, 'rgba(255,248,225,' + (on ? 0.95 : 0.4) + ')'); gg.addColorStop(0.18, 'rgba(' + col + ',' + (on ? 0.5 : 0.12) + ')'); gg.addColorStop(1, 'rgba(' + col + ',0)');
          ctx.globalAlpha = tw; ctx.fillStyle = gg; ctx.fillRect(sx2 - R0 * 6, sy2 - R0 * 6, R0 * 12, R0 * 12);
          if (on) {
            const L = R0 * (3.2 + near * 3 + flash * 4), cc = 'rgba(' + col + ',', ln = (ang, len, al) => { ctx.globalAlpha = tw * al * (0.6 + 0.4 * grow); ctx.beginPath(); ctx.moveTo(sx2 - Math.cos(ang) * len, sy2 - Math.sin(ang) * len); ctx.lineTo(sx2 + Math.cos(ang) * len, sy2 + Math.sin(ang) * len); ctx.stroke(); };
            ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,246,222,0.9)';
            if (ST.k === 'x') { for (let k = 0; k < ST.sp; k++) ln(k * PI2 / ST.sp, k % 2 ? L * 0.5 : L, 1); }
            else if (ST.k === 'giant') {
              const pu = 1 + 0.12 * Math.sin(t * 0.0016), gg2 = ctx.createRadialGradient(sx2, sy2, 0, sx2, sy2, R0 * 9 * pu);
              gg2.addColorStop(0, cc + '0.35)'); gg2.addColorStop(1, cc + '0)'); ctx.globalAlpha = 1; ctx.fillStyle = gg2; ctx.fillRect(sx2 - R0 * 9, sy2 - R0 * 9, R0 * 18, R0 * 18);
              ctx.strokeStyle = cc + '0.9)'; for (let k = 0; k < 6; k++) ln(k * PI2 / 6 + 0.3, L * 0.8, 0.8);
            } else if (ST.k === 'bin') {
              const o = t * 0.0021, rr = R0 * 2.6;
              for (let k = 0; k < 2; k++) { const bx = sx2 + Math.cos(o + k * PI2) * rr, by = sy2 + Math.sin(o + k * PI2) * rr * 0.55, bg = ctx.createRadialGradient(bx, by, 0, bx, by, R0 * 1.8); bg.addColorStop(0, k ? 'rgba(255,200,120,0.95)' : 'rgba(200,240,255,0.95)'); bg.addColorStop(1, 'rgba(120,225,255,0)'); ctx.globalAlpha = tw; ctx.fillStyle = bg; ctx.fillRect(bx - R0 * 2, by - R0 * 2, R0 * 4, R0 * 4); }
              ctx.strokeStyle = cc + '0.9)'; ln(0.8, L * 0.6, 0.6); ln(-0.8, L * 0.6, 0.6);
            } else if (ST.k === 'ring') {
              ctx.strokeStyle = cc + '0.7)'; ctx.globalAlpha = tw * 0.8; ctx.beginPath(); ctx.ellipse(sx2, sy2, R0 * 3.4, R0 * 1.3, -0.4, 0, 6.283); ctx.stroke();
              const o = t * 0.0014, px2 = Math.cos(o) * R0 * 3.4, py2 = Math.sin(o) * R0 * 1.3; ctx.fillStyle = '#FFF4D6'; ctx.globalAlpha = 1; ctx.fillRect(sx2 + px2 * Math.cos(-0.4) - py2 * Math.sin(-0.4) - 1.5, sy2 + px2 * Math.sin(-0.4) + py2 * Math.cos(-0.4) - 1.5, 3, 3);
              ctx.strokeStyle = 'rgba(255,246,222,0.9)'; ln(0, L * 0.6, 0.9); ln(PI2 / 2, L * 0.6, 0.9);
            } else {
              const o = t * 0.0035; ctx.strokeStyle = cc + '0.95)'; ctx.lineWidth = 1.4; ln(o, L * (1.5 + 0.5 * Math.sin(t * 0.008)), 0.95); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,246,222,0.7)'; ln(o + PI2 / 2, L * 0.25, 0.6);
            }
          }
        }
        // estrellas fugaces mientras estás en el manifiesto
        this.shoot = this.shoot || [];
        if (this.tc > 0.5 && Math.random() < 0.012 && this.shoot.length < 3) this.shoot.push({ x: W * (0.35 + Math.random() * 0.65), y: Math.random() * H * 0.4, vx: -(7 + Math.random() * 6), vy: 3 + Math.random() * 3, l: 1 });
        this.shoot = this.shoot.filter((q) => q.l > 0);
        for (const q of this.shoot) {
          q.x += q.vx; q.y += q.vy; q.l -= 0.014;
          const tg = ctx.createLinearGradient(q.x, q.y, q.x - q.vx * 9, q.y - q.vy * 9);
          tg.addColorStop(0, 'rgba(255,244,205,0.95)'); tg.addColorStop(1, 'rgba(244,200,66,0)');
          ctx.globalAlpha = Math.max(0, q.l); ctx.strokeStyle = tg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 9, q.y - q.vy * 9); ctx.stroke();
        }
      }
      {
        // ---- ADN: doble hélice que se retuerce con el scroll, se curva hacia el mouse y viaja con pulsos
        const sx = W >= 900 ? W - 30 : W - 14, top = H * 0.1, bot = H * 0.94, hy = top + (bot - top) * this.prog, ns = W < 760 ? 200 : 360, amp = W < 760 ? 6 : 10, PI = Math.PI;
        const shownN = Object.keys(this.state.shown).length;
        if (shownN > (this.lastN || 0)) {
          this.lastN = shownN; this.rings.push({ x: sx, y: hy, t0: t, k: 0.14 });
          for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 2; this.sparks.push({ x: sx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.02, s: 1 + Math.random() * 1.5 }); }
        }
        const ss = Math.min(this.sv, 60), tw = this.prog * 70 + tt * 0.0009, ampE = amp * (1 + ss * 0.035);
        const mnear = Math.max(0, 1 - Math.abs(m.px - sx) / 170);
        this.pulses = (this.pulses || []).filter((p) => t - p.t0 < 2000);
        const pls = this.pulses;
        const disp = (y, v, ph) => {
          const g = mnear * Math.exp(-Math.pow((y - m.py) / 90, 2));
          let pa = 0; for (let k = 0; k < pls.length; k++) { const p = pls[k], py = p.y0 + p.dir * (t - p.t0) * 0.5; pa += Math.exp(-Math.pow((y - py) / 38, 2)) * (1 - (t - p.t0) / 2000); }
          return { x: sx + Math.sin(v * 16 + tw + ph) * ampE * (1 + g * 1.4 + pa * 1.2) - g * 40, g, pa, z: Math.cos(v * 16 + tw + ph) };
        };
        ctx.globalCompositeOperation = 'lighter';
        for (let strand = 0; strand < 2; strand++) {
          ctx.fillStyle = strand ? '#8EA5FF' : '#F4C842';
          for (let i = 0; i < ns; i++) {
            const v = (i / ns + tt * 0.00003) % 1, y = top + (bot - top) * v, d = disp(y, v, strand * PI);
            const depth = 0.7 + 0.3 * d.z, base = (y < hy ? 0.5 : 0.16) + 0.5 * Math.max(0, 1 - Math.abs(y - hy) / 70);
            ctx.globalAlpha = Math.min(1, (base + d.g * 0.5 + d.pa * 0.8) * depth);
            const sz = (1.4 + d.g * 1.2 + d.pa * 1.6) * depth;
            ctx.fillRect(d.x, y, sz, sz);
          }
        }
        const hr = 34 + ss * 0.5, hg = ctx.createRadialGradient(sx, hy, 0, sx, hy, hr);
        hg.addColorStop(0, 'rgba(255,244,205,0.9)'); hg.addColorStop(0.25, 'rgba(244,200,66,0.4)'); hg.addColorStop(1, 'rgba(244,200,66,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = hg; ctx.fillRect(sx - hr, hy - hr, hr * 2, hr * 2);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      if (this.fan > 0.01) {
        const fx = m.x * W, fy = H * (0.35 + m.y * 0.5), N = 64;
        ctx.lineWidth = 0.6; ctx.strokeStyle = '#D4AF37'; ctx.fillStyle = '#F0E7D5';
        for (let i = 0; i < N; i++) {
          const y = H * (0.06 + 0.88 * i / (N - 1));
          for (let s = 0; s < 2; s++) {
            const x = s ? W - 22 - (i % 4) * 10 : 22 + (i % 4) * 10;
            ctx.globalAlpha = 0.17 * this.fan; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(fx, fy); ctx.stroke();
            ctx.globalAlpha = 0.75 * this.fan; ctx.fillRect(x - 1, y - 1, 2, 2);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (this.sparks.length) {
        ctx.fillStyle = '#F4C842';
        const keep = [];
        for (let i = 0; i < this.sparks.length; i++) {
          const q = this.sparks[i]; q.x += q.vx * this.ts; q.y += q.vy * this.ts; q.vx *= 0.975; q.vy *= 0.975; q.l -= q.d * this.ts;
          if (q.l > 0) { ctx.globalAlpha = q.l; ctx.fillRect(q.x, q.y, q.s, q.s); keep.push(q); }
        }
        this.sparks = keep.slice(-700); ctx.globalAlpha = 1;
      }
      if (this.rings.length) {
        const rk = [];
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#D4AF37';
        this.rings.forEach((r) => { const age = t - r.t0; if (age < 1100) { ctx.globalAlpha = 0.8 * (1 - age / 1100); ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(0, age) * (r.k || 0.45), 0, 6.283); ctx.stroke(); rk.push(r); } });
        this.rings = rk; ctx.globalAlpha = 1;
      }
      this.cons += (this.tc - this.cons) * 0.05;
      const rx = W * 0.9 - (m.x - 0.5) * 70, ry = H * 0.14 - (m.y - 0.5) * 60;
      const pulse = 0.85 + 0.15 * Math.sin(t * 0.0016);
      const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, 110 * pulse);
      g.addColorStop(0, 'rgba(235,243,255,0.98)'); g.addColorStop(0.07, 'rgba(120,160,255,0.55)'); g.addColorStop(1, 'rgba(26,58,255,0)');
      ctx.globalAlpha = (0.35 + 0.65 * this.d) * (1 - 0.85 * this.cons); ctx.fillStyle = g;
      ctx.fillRect(rx - 120, ry - 120, 240, 240);
      { const fl = (0.35 + 0.65 * this.d) * (1 - 0.85 * this.cons) * (0.7 + 0.3 * Math.sin(t * 0.002)); ctx.globalAlpha = fl; const hl = ctx.createLinearGradient(rx - 90, ry, rx + 90, ry); hl.addColorStop(0, 'rgba(190,210,255,0)'); hl.addColorStop(0.5, 'rgba(235,243,255,0.9)'); hl.addColorStop(1, 'rgba(190,210,255,0)'); ctx.fillStyle = hl; ctx.fillRect(rx - 90, ry - 0.6, 180, 1.2); const vl = ctx.createLinearGradient(rx, ry - 90, rx, ry + 90); vl.addColorStop(0, 'rgba(190,210,255,0)'); vl.addColorStop(0.5, 'rgba(235,243,255,0.9)'); vl.addColorStop(1, 'rgba(190,210,255,0)'); ctx.fillStyle = vl; ctx.fillRect(rx - 0.6, ry - 90, 1.2, 180); }
      ctx.globalAlpha = 1;
      if (this.hud && t - (this.hudT || 0) > 120) {
        this.hudT = t;
        const sec = Math.floor(tt / 1000), mm = String(Math.floor(sec / 60)).padStart(2, '0'), ss = String(sec % 60).padStart(2, '0');
        this.hud.textContent = this.hold ? 'TIEMPO CASI DETENIDO' : 'AQUÍ ' + mm + ':' + ss + ' · 1 H AQUÍ = ' + (1 + 6 * pe).toFixed(1) + ' AÑOS ALLÁ';
      }
      if (this.tiltEl) {
        const T = this.tiltT || { x: 0, y: 0 };
        this.tilt.x += (T.x - this.tilt.x) * 0.08; this.tilt.y += (T.y - this.tilt.y) * 0.08;
        this.tiltEl.style.transform = 'rotateX(' + (-this.tilt.y * 7).toFixed(2) + 'deg) rotateY(' + (this.tilt.x * 10).toFixed(2) + 'deg)';
        const mxy = this.mxy || [50, 50];
        this.tiltEl.style.setProperty('--mx', mxy[0].toFixed(1) + '%'); this.tiltEl.style.setProperty('--my', mxy[1].toFixed(1) + '%');
      }
    };
    const loop = (t) => {
      try {
        const t0 = performance.now();
        frame(t);
        const gap = Math.min(100, t - (this.prevT || t - 16.7)), q0 = this.q || 1; this.prevT = t;
        this.ms = (this.ms || 16.7) * 0.9 + gap * 0.1;
        const busy = performance.now() - t0;
        const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.q = calm ? 0.25 : ((this.ms > 22 || busy > 14) ? Math.max(0.3, q0 - 0.02) : (this.ms < 18 && busy < 9 ? Math.min(1, q0 + 0.005) : q0));
      } catch (err) {
        if (!this.errLogged) { this.errLogged = true; console.error('rigel canvas', err); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.onMove = (e) => {
      this.mouse.tx = e.clientX / window.innerWidth; this.mouse.ty = e.clientY / window.innerHeight;
      this.mouse.px = e.clientX; this.mouse.py = e.clientY;
      if (Math.random() < 0.7) this.sparks.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.9 + 0.15, l: 1, d: 0.022, s: 1.2 + Math.random() * 1.6 });
      if (this.tiltEl) { const r = this.tiltEl.getBoundingClientRect(); if (r.width) { this.tiltT = { x: Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (window.innerWidth / 2))), y: Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (window.innerHeight / 2))) }; this.mxy = [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; } }
      if (this.cur) this.cur.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
    };
    this.onScroll = (e) => {
      const tg = e && e.target && e.target !== document && e.target.nodeType === 1 && (e.target.scrollHeight - e.target.clientHeight) > 1500 ? e.target : null;
      const yy = tg ? tg.scrollTop : (window.pageYOffset || 0); this.sv += Math.abs(yy - (this.ly || yy)) * 0.45; this.ly = yy; const mxs = tg ? tg.scrollHeight - tg.clientHeight : document.documentElement.scrollHeight - window.innerHeight; this.progT = mxs > 0 ? Math.max(0, Math.min(1, yy / mxs)) : 0;
      if (this.tick) return;
      this.tick = requestAnimationFrame(() => {
        this.tick = 0;
        if (!this.root) return;
        const mid = window.innerHeight / 2;
        this.root.querySelectorAll('[data-density]').forEach((s) => { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) { this.td = parseFloat(s.getAttribute('data-density')); this.tc = s.id === 'manifiesto' ? 1 : 0; this.tf = s.id === 'trabajo' ? 1 : 0; } });
      });
    };
    this.onClick = (e) => {
      if (e.clientX > c.width - 80) { const tn = performance.now(); (this.pulses = this.pulses || []).push({ y0: e.clientY, t0: tn, dir: 1 }, { y0: e.clientY, t0: tn, dir: -1 }); }
      (this.starPos || []).forEach((sp) => { if (sp[2] && Math.hypot(e.clientX - sp[0], e.clientY - sp[1]) < 60) { for (let k = 0; k < 90; k++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 7; this.sparks.push({ x: sp[0], y: sp[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.012 + Math.random() * 0.01, s: 1 + Math.random() * 2 }); } this.rings.push({ x: sp[0], y: sp[1], t0: performance.now(), k: 0.7 }); } });
      this.rings.push({ x: e.clientX, y: e.clientY, t0: performance.now() });
      for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 6; this.sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.012 + Math.random() * 0.012, s: 1 + Math.random() * 2.4 }); }
    };
    window.addEventListener('click', this.onClick);
    this.onDown = () => { this.hold = true; }; this.onUp = () => { this.hold = false; };
    ['mousedown', 'touchstart'].forEach((ev) => window.addEventListener(ev, this.onDown, { passive: true }));
    ['mouseup', 'touchend', 'touchcancel', 'blur'].forEach((ev) => window.addEventListener(ev, this.onUp));
    this.onResize = () => { if (window.innerWidth !== c.width || Math.abs(Math.min(window.innerHeight, 1400) - c.height) > 140) fit(); };
    this.onTouch = (e) => { const tp = e.touches && e.touches[0]; if (tp) this.onMove({ clientX: tp.clientX, clientY: tp.clientY }); };
    window.addEventListener('touchmove', this.onTouch, { passive: true });
    window.addEventListener('mousemove', this.onMove);
    window.addEventListener('scroll', this.onScroll, { passive: true, capture: true });
    window.addEventListener('resize', this.onResize);
    if (this.root && 'IntersectionObserver' in window) {
      this.io = new IntersectionObserver((es) => {
        es.forEach((e) => { if (e.isIntersecting) { const id = e.target.getAttribute('data-reveal'); this.setState((st) => ({ shown: { ...st.shown, [id]: true } })); this.io.unobserve(e.target); } });
      }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
      this.root.querySelectorAll('[data-reveal]').forEach((el) => this.io.observe(el));
    } else {
      this.setState({ shown: { m1: 1, m2: 1, m3: 1, m4: 1, m5: 1, m6: 1 } });
    }
  }
  componentWillUnmount() {
    clearTimeout(this.hashT);
    window.removeEventListener('keydown', this.onKey);
    cancelAnimationFrame(this.raf);
    window.removeEventListener('mousemove', this.onMove);
    window.removeEventListener('touchmove', this.onTouch);
    window.removeEventListener('click', this.onClick);
    ['mousedown', 'touchstart'].forEach((ev) => window.removeEventListener(ev, this.onDown));
    ['mouseup', 'touchend', 'touchcancel', 'blur'].forEach((ev) => window.removeEventListener(ev, this.onUp));
    window.removeEventListener('scroll', this.onScroll, true);
    window.removeEventListener('resize', this.onResize);
    if (this.io) this.io.disconnect();
  }
  mkPts(el, r, card) {
    const pts = [];
    if (card) {
      const n = 320, per = 2 * (r.width + r.height);
      for (let i = 0; i < n * 0.6; i++) { const s = Math.random() * per; let x, y; if (s < r.width) { x = s; y = 0; } else if (s < r.width + r.height) { x = r.width; y = s - r.width; } else if (s < 2 * r.width + r.height) { x = 2 * r.width + r.height - s; y = r.height; } else { x = 0; y = per - s; } pts.push([x, y]); }
      for (let i = 0; i < n * 0.4; i++) pts.push([Math.random() * r.width, Math.random() * r.height]);
    } else if (el.tagName === 'P') {
      const rg = document.createRange(); rg.selectNodeContents(el);
      const rs = Array.from(rg.getClientRects()).filter((q) => q.width > 4);
      for (let i = 0; i < 200 && rs.length; i++) { const q = rs[(Math.random() * rs.length) | 0]; pts.push([q.left - r.left + Math.random() * q.width, q.top - r.top + q.height * (0.25 + Math.random() * 0.5)]); }
    } else {
      const cs = getComputedStyle(el), oc = document.createElement('canvas'), W2 = Math.ceil(r.width) + 8, H2 = Math.ceil(r.height) + 8;
      oc.width = W2; oc.height = H2;
      const o2 = oc.getContext('2d'); o2.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; o2.textBaseline = 'middle'; o2.fillStyle = '#fff'; o2.fillText(el.textContent, 4, H2 / 2 + parseFloat(cs.fontSize) * 0.06);
      const d = o2.getImageData(0, 0, W2, H2).data, cand = [];
      for (let y = 0; y < H2; y += 2) for (let x = 0; x < W2; x += 2) if (d[(y * W2 + x) * 4 + 3] > 128) cand.push([x - 4, y - 4]);
      for (let i = 0; i < 170 && cand.length; i++) pts.push(cand[(Math.random() * cand.length) | 0]);
    }
    return { w: r.width, h: r.height, pts: pts.map((p) => ({ x: p[0], y: p[1], d: Math.random(), a: Math.random() < 0.5 ? 1 : -1, b: Math.random() < 0.3 })) };
  }
  nova() {
    const c = this.cv; if (!c) return;
    const x = c.width * 0.9, y = c.height * 0.14;
    this.rings.push({ x, y, t0: performance.now() });
    for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 11; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.006 + Math.random() * 0.012, s: 1 + Math.random() * 2.6 }); }
  }
  renderVals() {
    const rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
    let k = 0;
    const words = 'Hacemos lo que nadie hace.'.split(' ').map((w) => ({
      letters: w.split('').map((ch) => { const i = k++; return {
        ch,
        inStyle: 'animation-delay:' + (120 + i * 38) + 'ms',
        vars: '--dx:' + Math.round((rnd(i) - 0.5) * 90) + 'px;--dy:' + Math.round((rnd(i + 99) - 0.5) * 70) + 'px;--r:' + Math.round((rnd(i + 7) - 0.5) * 50) + 'deg'
      }; })
    }));
    const base = 'display: flex; flex-wrap: wrap; gap: 24px; padding: 30px 0; border-top: 1px solid rgba(212,175,55,.18); transition: clip-path 1.1s cubic-bezier(.7,0,.2,1), transform 1.1s cubic-bezier(.2,.8,.2,1), opacity .8s; ';
    const rules = [
      ['Entendemos antes de construir.', 'Antes de una línea de código, entendemos tu negocio: cómo respira, dónde duele, qué le falta. Por eso lo que hacemos funciona de verdad.'],
      ['No escribimos código para impresionar.', 'Lo escribimos para que tu negocio ande. Pero cuando lo ves, igual te impresiona.'],
      ['Cada cliente es el único.', 'Trabajar con Rigel Studio es un lujo, pero no porque seamos caros ni para pocos, sino por cómo trabajamos.'],
      ['Cuidamos lo que nadie mira.', 'La animación que acompaña tu mano, la transición que no hace falta pero hace falta, el fondo que respira. Los detalles son el producto.'],
      ['Hechas con criterio, no en serie.', 'Estudiamos lo mejor y lo peor de cada rubro, lo adaptamos y lo hacemos bien.'],
      ['Pensamos como Rigel.', 'Vamos un paso más allá de todo.']
    ].map((r, i) => {
      const id = 'm' + (i + 1), on = !!this.state.shown[id];
      return { id, n: 'REGLA 0' + (i + 1) + '\n' + ['BELLATRIX', 'BETELGEUSE', 'ALNITAK', 'MINTAKA', 'SAIPH', 'RIGEL'][i], title: r[0], text: r[1], style: base + (on ? 'clip-path: inset(0 0 0 0); transform: none; opacity: 1' : 'clip-path: inset(0 0 calc(100% - 1px) 0); transform: translateY(60px); opacity: 0') };
    });
    const fp = this.state.flip, cl = (v) => Math.max(0, Math.min(1, v));
    let k1 = 0, k2 = 0;
    const base0 = 'display: inline-block; will-change: transform, opacity, filter; ';
    const frontWords = 'Si algo ya existe igual,'.split(' ').map((w) => ({ letters: w.split('').map((ch) => { const i = k1++; const e = cl((fp - 0.36 - i * 0.004) / 0.14); return { ch, style: base0 + 'transform: translate(' + ((rnd(i + 3) - 0.5) * 50 * e).toFixed(1) + 'px,' + (e * 10).toFixed(1) + 'px) rotate(' + ((rnd(i + 11) - 0.5) * 44 * e).toFixed(1) + 'deg); opacity: ' + (1 - e).toFixed(3) + '; filter: blur(' + (window.innerWidth < 760 ? 0 : e * 7).toFixed(1) + 'px)' }; }) }));
    const backWords = 'no lo hacemos.'.split(' ').map((w) => ({ letters: w.split('').map((ch) => { const i = k2++; const a = cl(1 - (fp - 0.5 - i * 0.014) / 0.32); return { ch, style: base0 + 'transform: translate(' + ((rnd(i + 21) - 0.5) * 180 * a).toFixed(1) + 'px,' + ((rnd(i + 33) - 0.5) * 140 * a).toFixed(1) + 'px) rotate(' + ((rnd(i + 45) - 0.5) * 120 * a).toFixed(1) + 'deg) scale(' + (1 + a * 0.6).toFixed(2) + '); opacity: ' + (1 - a).toFixed(3) + '; filter: blur(' + (a * 12).toFixed(1) + 'px)' }; }) }));
    const sp = cl((fp - 0.12) / 0.48), fo = (1 - cl((fp - 0.55) / 0.08)).toFixed(3), bo = 0, bb = 0, fb = (window.innerWidth < 760 ? 0 : sp * 3).toFixed(1), sx = (1 - Math.pow(sp, 1.4) * 0.98).toFixed(3), sy = (1 - sp * 0.55).toFixed(3), fa = 'rotate(' + (sp * sp * 140).toFixed(1) + 'deg) scale(' + sx + ',' + sy + ')', fb2 = 'none';
    const wOn = fp > 0.8, wk = 'transition: opacity 1.2s cubic-bezier(.2,.8,.2,1), filter 1.2s, transform 1.2s cubic-bezier(.2,.8,.2,1); ' + (wOn ? 'opacity:1;filter:none;transform:none' : 'opacity:0;filter:blur(16px);transform:translateY(36px)');
    const panelStyle = 'position: relative; width: 100%; height: 100%; background: transparent; border: 0; padding: 0; font: inherit; color: inherit';
    const P = [
      { id: 'keel', n: '01', kind: 'FINANZAS PERSONALES', name: 'Keelwise', line: 'Te dice cuánto podés gastar hoy.', status: 'ACCESO ANTICIPADO', pain: 'Gastos sueltos y apps que piden todo sin responder lo único que importa.', does: 'Te dice cuánto podés gastar hoy, ordena tus gastos por categoría y te muestra cómo gastás. Tus datos quedan en tu celular.', fullStatus: 'Acceso anticipado · Android · USD 10 por mes cuando abra', bg: 'radial-gradient(900px circle at 85% 15%, rgba(212,175,55,.34), rgba(212,175,55,0) 65%), rgba(8,11,22,.5)', accent: '#F4C842', fg: '#F0E7D5' },
      { id: 'kiosco', n: '02', kind: 'KIOSCOS Y MAXIKIOSCOS', name: 'KioscoPro', line: 'Caja, stock y precios en un solo lugar.', status: 'EN CONSTRUCCIÓN', pain: 'Cuaderno, calculadora y la duda de siempre: ¿cerró la caja o no?', does: 'Caja, stock y precios para kioscos y maxikioscos, en un solo lugar.', fullStatus: 'En construcción · dejanos tu WhatsApp y te avisamos', bg: 'radial-gradient(900px circle at 85% 15%, rgba(240,231,213,.22), rgba(240,231,213,0) 65%), rgba(8,11,22,.5)', accent: '#F0E7D5', fg: '#F0E7D5' },
      { id: 'gestion', n: '03', kind: 'SALUD · CONSULTORIOS', name: 'GestiónPro', line: 'Pacientes, turnos y cobros en un solo lugar.', status: 'EN CONSTRUCCIÓN', pain: 'Turnos por WhatsApp, cobros en una libreta y fichas repartidas en tres lados.', does: 'Pacientes, turnos y cobros en un solo lugar, para psicólogos, médicos y nutricionistas.', fullStatus: 'En construcción · dejanos tu WhatsApp y te avisamos', bg: 'radial-gradient(900px circle at 85% 15%, rgba(26,58,255,.42), rgba(26,58,255,0) 65%), rgba(8,11,22,.5)', accent: '#8EA5FF', fg: '#F0E7D5' },
      { id: 'tuyo', n: '04', kind: 'A MEDIDA', name: 'Lo tuyo', line: 'Si no existe, lo hacemos.', status: 'HABLEMOS', pain: 'Probaste sistemas que no entienden cómo trabaja tu negocio.', does: 'Entendemos cómo respira tu negocio y construimos la herramienta que le falta. Una sola, hecha para vos.', fullStatus: 'Primera charla por WhatsApp', bg: 'radial-gradient(900px circle at 85% 15%, rgba(212,175,55,.2), rgba(212,175,55,0) 65%), rgba(8,11,22,.5)', accent: '#D4AF37', fg: '#F0E7D5' }
    ];
    const projects = P.map((p, pi) => ({
      ...p,
      dim: p.id === 'tuyo' ? '#D4AF37' : '#9A9380',
      bw: 4 + pi,
      cardStyle: 'opacity: var(--o' + (4 + pi) + ', 0); filter: blur(var(--f' + (4 + pi) + ', 12px)); transition: transform .5s cubic-bezier(.2,.8,.2,1), border-color .3s, box-shadow .4s; position: relative; min-height: 270px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; padding: 26px; border-radius: 24px; text-align: left; font: inherit; color: #F0E7D5; background: ' + (p.id === 'tuyo' ? 'transparent' : 'rgba(14,22,48,0.9)') + '; border: 1px ' + (p.id === 'tuyo' ? 'dashed #D4AF37' : 'solid rgba(212,175,55,.24)') + '; transition: transform .5s cubic-bezier(.2,.8,.2,1)',
      open: (e) => {
        const x = e && e.clientX != null ? e.clientX : innerWidth / 2, y = e && e.clientY != null ? e.clientY : innerHeight / 2;
        if (this.root) { this.root.style.setProperty('--ox', x + 'px'); this.root.style.setProperty('--oy', y + 'px'); this.root.classList.add('rg-open'); }
        this.sv = Math.max(this.sv || 0, 70);
        if (this.rings) this.rings.push({ x, y, t0: performance.now(), k: 0.9 });
        if (this.sparks) for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 4; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: 0.018, s: 1 + Math.random() * 2 }); }
        this.setState({ openId: p.id, cursor: '' });
      },
      enter: () => this.setState({ cursor: 'Abrir' }),
      move: (e) => {
        const el = e && e.currentTarget; if (!el) return;
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.transform = 'perspective(900px) rotateX(' + ((0.5 - y) * 10).toFixed(2) + 'deg) rotateY(' + ((x - 0.5) * 12).toFixed(2) + 'deg) translateY(-8px)';
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      },
      out: (e) => { const el = e && e.currentTarget; if (el) el.style.transform = ''; this.setState({ cursor: '' }); }
    }));
    const o = P.find((p) => p.id === this.state.openId);
    const label = this.state.cursor;
    const cursorStyle = label
      ? 'transform: translate(-50%,-50%); width: 92px; height: 92px; border-radius: 50%; background: #FFFFFF; color: #000000; display: flex; align-items: center; justify-content: center; font-family: Space Grotesk, sans-serif; font-size: 12px; letter-spacing: 0.12em; transition: width .3s, height .3s'
      : 'transform: translate(-50%,-50%); width: 14px; height: 14px; border-radius: 50%; background: #FFFFFF; transition: width .3s, height .3s';
    return {
      nova: () => this.nova(), setTilt: this.setTilt, setHud: this.setHud, frontWords, backWords, setRoot: this.setRoot, setCanvas: this.setCanvas, setCursor: this.setCursor, setFlip: this.setFlip,
      setWork: this.setWork, words, rules, panelStyle, fo, bo, fb, bb, fa, fb2, wk, projects, lit: Math.min(7, 1 + Object.keys(this.state.shown).length),
      hasOpen: !!o,
      open: o ? { ...o, status: o.fullStatus } : { n: '', kind: '', name: '', pain: '', does: '', status: '', bg: 'rgba(8,11,22,.5)', accent: '#D4AF37', fg: '#F0E7D5' },
      close: () => { if (this.root) this.root.classList.remove('rg-open'); this.setState({ openId: null }); },
      flipClick: () => this.setState({ flip: this.state.flip > 0.5 ? 0 : 1 }),
      enterFlip: () => this.setState({ cursor: 'Girar' }),
      leave: () => this.setState({ cursor: '' }),
      cursorLabel: label ? label.toUpperCase() : '',
      cursorStyle
    };
  }
  render() {
    const v = this.renderVals();
    return (
      <>
      <div className="rg-root" ref={v.setRoot} style={css("position: relative; background: #0A0E1A; color: #F0E7D5; font-family: 'Geist', system-ui, sans-serif; overflow-x: clip")}>
        <div className="rg-blob" aria-hidden="true" style={css("width: 70vw; height: 70vw; left: -20vw; top: 10vh; background: radial-gradient(circle, rgba(212,175,55,0.15), rgba(212,175,55,0) 62%)")} />
        <div className="rg-blob" aria-hidden="true" style={css("width: 55vw; height: 55vw; right: -15vw; top: 45vh; animation-delay: -11s; animation-duration: 32s; background: radial-gradient(circle, rgba(26,58,255,0.26), rgba(26,58,255,0.07) 45%, rgba(0,0,0,0) 68%)")} />
        <canvas ref={v.setCanvas} aria-hidden="true" style={css("position: fixed; inset: 0; width: 100%; height: 100%; max-height: 1400px; z-index: 0; pointer-events: none")} />
        <div className="rg-grain" aria-hidden="true" />
        <div className="rg-hud" ref={v.setHud} aria-hidden="true" />
        <div className="rg-cur" ref={v.setCursor} aria-hidden="true">
          <div style={css(v.cursorStyle)}>
            {v.cursorLabel}
          </div>
        </div>
        <header style={css("position: sticky; top: 0; z-index: 20; mix-blend-mode: difference")}>
          <nav style={css("max-width: 1320px; margin: 0 auto; padding: 22px 28px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px")}>
            <a href="#inicio" style={css("font-family: 'Zilla Slab', serif; font-weight: 700; font-size: 22px; letter-spacing: 0.02em; color: #FFFFFF")}>
              {"RIGEL STUDIO"}
              <span style={css("color: #D4AF37")}>
                {"."}
              </span>
            </a>
            <div style={css("display: flex; flex-wrap: wrap; gap: 32px; font-family: 'Geist', system-ui, sans-serif; font-size: 13px; letter-spacing: 0.08em")}>
              <a href="#manifiesto" style={css("color: #FFFFFF")}>
                {"MANIFIESTO"}
              </a>
              <a href="#trabajo" style={css("color: #FFFFFF")}>
                {"TRABAJO"}
              </a>
              <a href="#contacto" style={css("color: #FFFFFF")}>
                {"HABLEMOS ↗"}
              </a>
            </div>
          </nav>
        </header>
        <section id="inicio" data-density="1" style={css("position: relative; z-index: 1; min-height: min(100vh, 780px); max-width: 1320px; margin: 0 auto; padding: 96px 28px 48px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; gap: 28px")}>
          <p style={css("margin: 0; font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.16em; color: #9A9380")}>
            {"β ORIONIS · SUPERGIGANTE AZUL-BLANCA · SAN JUAN, AR"}
          </p>
          <h1 style={css("margin: 0; font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(36px, 6.4vw, 96px); line-height: 0.95; letter-spacing: -0.01em; max-width: 1000px")}>
            {"Hacemos lo que nadie hace."}
          </h1>
          <div style={css("display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 32px")}>
            <p style={css("margin: 0; font-size: 17px; line-height: 1.55; color: #C4BDA9; max-width: 480px")}>
              {"Estudio de software. Entendemos tu negocio antes de escribir una línea de código. Después construimos algo que no se parece a nada."}
            </p>
            <div style={css("display: flex; flex-wrap: wrap; gap: 14px")}>
              <a href="#trabajo" style={css("background: #F0E7D5; color: #0A0E1A; padding: 18px 28px; border-radius: 999px; font-weight: 500; font-size: 15px")}>
                {"Mirá lo que hacemos"}
              </a>
              <a href="#contacto" style={css("border: 1px solid rgba(212,175,55,.45); color: #F0E7D5; padding: 18px 28px; border-radius: 999px; font-size: 15px")}>
                {"Contanos tu problema"}
              </a>
            </div>
          </div>
          <p className="rg-hint-t" style={css("margin: 0; font-family: 'Geist', system-ui, sans-serif; font-size: 10px; letter-spacing: 0.2em; color: #9A9380; animation: rgBreathe 3s ease-in-out infinite")}>
            {"TOCÁ Y MANTENÉ PARA FRENAR EL TIEMPO · BAJÁ"}
          </p>
          <p className="rg-hint" style={css("margin: 0; font-family: 'Geist', system-ui, sans-serif; font-size: 11px; letter-spacing: 0.45em; color: #9A9380; animation: rgBreathe 3s ease-in-out infinite")}>
            {"MOVÉ EL MOUSE · MANTENÉ APRETADO PARA FRENAR EL TIEMPO · BAJÁ"}
          </p>
        </section>
        <section id="manifiesto" data-density="0.3" style={css("position: relative; z-index: 1; max-width: 1320px; margin: 0 auto; padding: 96px 28px 64px; display: flex; flex-direction: column; gap: 8px")}>
          <p style={css("margin: 0 0 24px; font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.16em; color: #D4AF37")}>
            {"MANIFIESTO"}
          </p>
          {(v.rules).map((r, i_r) => (
            <React.Fragment key={i_r}>
              <article data-reveal={r.id} style={css(r.style)}>
                <span style={css("flex: 0 0 120px; box-sizing: border-box; padding-left: 34px; white-space: pre-line; line-height: 1.7; font-family: 'Geist', system-ui, sans-serif; font-weight: 500; font-size: 12px; letter-spacing: 0.14em; color: #9A9380; padding-top: 8px")}>
                  {r.n}
                </span>
                <h2 style={css("flex: 1 1 520px; min-width: 0; margin: 0; font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(24px, 2.8vw, 40px); line-height: 1.05; letter-spacing: -0.01em")}>
                  {r.title}
                </h2>
                <p style={css("flex: 1 1 340px; min-width: 0; margin: 0; padding-top: 6px; font-size: 16px; line-height: 1.6; color: #C4BDA9")}>
                  {r.text}
                </p>
              </article>
            </React.Fragment>
          ))}
        </section>
        <section ref={v.setFlip} data-density="1" style={css("position: relative; z-index: 1; height: 1800px")}>
          <div style={css("position: sticky; top: 0; height: min(100vh, 900px); display: flex; align-items: center; justify-content: center; perspective: 1800px")}>
            <div ref={v.setTilt} style={css("position: relative; width: min(1100px, 90%); height: min(50vh, 420px); transform-style: preserve-3d; will-change: transform")}>
              <button type="button" tabIndex="-1" aria-label="Si algo ya existe igual, lo cortamos." style={css(v.panelStyle)}>
                <div style={css(`position: absolute; inset: 0; border-radius: 32px; transform-origin: 50% 50%; transform: ${v.fa}; opacity: ${v.fo}; filter: blur(${v.fb}px); background: rgba(10,14,26,0.1); box-shadow: inset 0 0 90px -30px rgba(26,58,255,.5); display: flex; flex-direction: column; justify-content: space-between; padding: clamp(24px, 5vw, 48px); box-sizing: border-box; text-align: left`)}>
                  <div className="rg-edge" />
                  <div className="rg-sheen" />
                  <span style={css("font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.16em; color: #9A9380")}>
                    {"REGLA CERO"}
                  </span>
                  <span aria-hidden="true" style={css("font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(28px, 4.8vw, 68px); line-height: 0.95; letter-spacing: -0.01em; color: rgba(240,231,213,.08); -webkit-text-stroke: 1.6px rgba(240,231,213,.95)")}>
                    {(v.frontWords).map((w, i_w) => (
                      <React.Fragment key={i_w}>
                        <span style={css("display: inline-block; white-space: nowrap; margin-right: 0.22em")}>
                          {(w.letters).map((c, i_c) => (
                            <React.Fragment key={i_c}>
                              <span style={css(c.style)}>
                                {c.ch}
                              </span>
                            </React.Fragment>
                          ))}
                        </span>
                      </React.Fragment>
                    ))}
                  </span>
                  <span style={css("font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.16em; color: #9A9380")}>
                    {"SEGUÍ BAJANDO ↓"}
                  </span>
                </div>
              </button>
            </div>
          </div>
        </section>
        <section id="trabajo" ref={v.setWork} data-density="0.6" style={css("position: relative; z-index: 1; max-width: 1320px; margin: -40vh auto 0; padding: 0 28px 88px; display: flex; flex-direction: column; gap: 36px")}>
          <div style={css("display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 24px")}>
            <h2 style={css("margin: 0; font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(30px, 5.4vw, 64px); line-height: 0.95; letter-spacing: -0.01em")}>
              <span data-bw="0" style={css("display: inline-block; opacity: var(--o0, 0); filter: blur(var(--f0, 12px))")}>
                {"Lo"}
              </span>
              <span data-bw="1" style={css("display: inline-block; opacity: var(--o1, 0); filter: blur(var(--f1, 12px))")}>
                {"que"}
              </span>
              <br />
              <span data-bw="2" style={css("display: inline-block; opacity: var(--o2, 0); filter: blur(var(--f2, 12px))")}>
                {"construimos"}
              </span>
            </h2>
            <p data-bw="3" style={css("margin: 0; font-size: 17px; line-height: 1.6; color: #C4BDA9; max-width: 380px; opacity: var(--o3, 0); filter: blur(var(--f3, 12px))")}>
              {"Apps simples, firmes en diseño y calidad. Hechas con criterio, no en serie. Tocá una para abrirla."}
            </p>
          </div>
          <div style={css("display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px")}>
            {(v.projects).map((p, i_p) => (
              <React.Fragment key={i_p}>
                <button className="rg-card" type="button" data-bw={p.bw} onClick={p.open} onMouseEnter={p.enter} onMouseMove={p.move} onMouseLeave={p.out} style={css(p.cardStyle)}>
                  <span style={css(`font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.14em; color: ${p.dim}`)}>
                    {p.n}{" · "}{p.kind}
                  </span>
                  <span style={css("font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(26px, 6vw, 34px); line-height: 0.95; letter-spacing: -0.01em")}>
                    {p.name}
                  </span>
                  <span style={css(`font-size: 16px; line-height: 1.5; color: ${p.dim}`)}>
                    {p.line}
                  </span>
                  <span style={css(`font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.12em; border: 1px solid ${p.dim}; border-radius: 999px; padding: 7px 12px; align-self: flex-start`)}>
                    {p.status}
                  </span>
                </button>
              </React.Fragment>
            ))}
          </div>
        </section>
        {v.hasOpen && (
          <>
            <div role="dialog" aria-label={v.open.name} style={css(`position: fixed; inset: 0; z-index: 50; background: ${v.open.bg}; color: ${v.open.fg}; animation: rgOpen2 1.05s cubic-bezier(.7,0,.2,1) both; overflow-y: auto`)}>
              <div className="rg-dlg-in" style={css("max-width: 1320px; margin: 0 auto; padding: 36px 28px 80px; min-height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 48px")}>
                <div style={css("display: flex; justify-content: space-between; align-items: center; gap: 16px")}>
                  <span style={css("font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.16em")}>
                    {v.open.n}{" · "}{v.open.kind}
                  </span>
                  <button type="button" onClick={v.close} style={css("background: transparent; color: inherit; border: 1px solid currentColor; border-radius: 999px; padding: 12px 22px; font: inherit; font-size: 14px; min-height: 44px")}>
                    {"Cerrar ✕"}
                  </button>
                </div>
                <h3 style={css(`margin: 0; font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(40px, 12.5vw, 220px); line-height: 0.85; letter-spacing: -0.01em; color: ${v.open.accent}`)}>
                  {v.open.name}
                </h3>
                <div style={css("display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 36px")}>
                  <div style={css("display: flex; flex-direction: column; gap: 10px")}>
                    <span style={css("font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.14em; opacity: .7")}>
                      {"DÓNDE DOLÍA"}
                    </span>
                    <span style={css("font-size: 20px; line-height: 1.5")}>
                      {v.open.pain}
                    </span>
                  </div>
                  <div style={css("display: flex; flex-direction: column; gap: 10px")}>
                    <span style={css("font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.14em; opacity: .7")}>
                      {"QUÉ HACE"}
                    </span>
                    <span style={css("font-size: 20px; line-height: 1.5")}>
                      {v.open.does}
                    </span>
                  </div>
                  <div style={css("display: flex; flex-direction: column; gap: 10px")}>
                    <span style={css("font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.14em; opacity: .7")}>
                      {"ESTADO"}
                    </span>
                    <span style={css("font-size: 20px; line-height: 1.5")}>
                      {v.open.status}
                    </span>
                  </div>
                </div>
                <OpenCta id={v.open.id} color={v.open.accent} close={v.close} />
              </div>
            </div>
          </>
        )}
        <section id="cierre" data-density="1" style={css("position: relative; z-index: 1; max-width: 1320px; margin: 0 auto; padding: 96px 28px 64px; display: flex; flex-direction: column; gap: 32px")}>
          <p style={css("margin: 0; font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.16em; color: #D4AF37")}>
            {"PENSAMOS COMO RIGEL. VAMOS UN PASO MÁS ALLÁ."}
          </p>
          <h2 onClick={v.nova} style={css("margin: 0; font-family: 'Zilla Slab', serif; font-weight: 700; font-size: clamp(32px, 7.2vw, 104px); line-height: 0.94; letter-spacing: -0.01em")}>
            {"Rigel "}
            <span style={css("color: #D4AF37")}>
              {"Studio"}
            </span>
          </h2>
          <div style={css("display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 32px; border-top: 1px solid rgba(212,175,55,.18); padding-top: 40px")}>
            <p style={css("margin: 0; font-size: 17px; line-height: 1.55; color: #C4BDA9; max-width: 480px")}>
              {"Seas una multinacional o el kiosco de la esquina, recibís el 100% de nosotros. Contanos qué le duele a tu negocio."}
            </p>
            <div style={css("display: flex; flex-wrap: wrap; gap: 14px")}>
              <a href="https://wa.me/5492645048401" style={css("background: #D4AF37; color: #0A0E1A; padding: 20px 30px; border-radius: 999px; font-weight: 500; font-size: 16px")}>
                {"Escribinos por WhatsApp"}
              </a>
              <a href="mailto:contacto@rigelstudio.com.ar" style={css("border: 1px solid rgba(212,175,55,.45); color: #F0E7D5; padding: 20px 30px; border-radius: 999px; font-size: 16px")}>
                {"contacto@rigelstudio.com.ar"}
              </a>
            </div>
          </div>
        </section>
        <Contact />
        <footer style={css("position: relative; z-index: 1; max-width: 1320px; margin: 0 auto; padding: 32px 28px 48px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px; font-family: 'Geist', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.1em; color: #9A9380")}>
          <span>
            {"RIGEL STUDIO · SAN JUAN · 31°32′S 68°31′O"}
          </span>
          <a href="https://instagram.com/rigelstudio.ar" style={css("color: #9A9380")}>
            {"@RIGELSTUDIO.AR"}
          </a>
          <nav className="rg-enlaces" aria-label="Más de Rigel Studio">
            <Link to="/keelwise">Keelwise</Link>
            <Link to="/servicios">Servicios</Link>
            <Link to="/blog">Blog</Link>
            <Link to="/terminos">Términos</Link>
            <Link to="/privacidad">Privacidad</Link>
            <Link to="/arrepentimiento">Botón de arrepentimiento</Link>
          </nav>
        </footer>
      </div>
      </>
    );
  }
}
