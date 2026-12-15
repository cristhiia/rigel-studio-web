// Sincronizador de notas: copia las notas del vault de Obsidian a la oficina.
//
// Cada proyecto es una carpeta dentro de <vault>/Proyectos/ con el nombre de su oficina
// (ej. Proyectos/Keelwise/…). Solo se suben archivos .md de esas carpetas; nunca .obsidian ni adjuntos.
// Lo que borrás en el vault se borra en la oficina. Tus archivos no se tocan: solo se leen.
//
//   npm run notas         → sincroniza una vez
//   npm run notas:mirar   → queda sincronizando cada 2 minutos
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes('--mirar');
const log = (...m) => console.log(new Date().toLocaleTimeString('es-AR'), ...m);
const MAX_CHARS = 200000;
const MAX_BATCH_BYTES = 2_500_000;

function loadEnv() {
  const file = path.join(here, '.env');
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  if (!process.env.OFICINA_AGENT_KEY) throw new Error('Falta OFICINA_AGENT_KEY en .env (ver LEEME.md)');
}

function loadConfig() {
  const file = path.join(here, 'config.json');
  if (!existsSync(file)) throw new Error('Falta config.json: copiá config.ejemplo.json como config.json.');
  const c = JSON.parse(readFileSync(file, 'utf8'));
  if (!c.vault) throw new Error('config.json: falta "vault" (la carpeta de tu vault de Obsidian)');
  const vault = path.resolve(c.vault);
  if (!existsSync(path.join(vault, 'Proyectos'))) throw new Error(`No encuentro la carpeta Proyectos dentro de ${vault}`);
  return { api: (c.api || 'https://rigelstudio.com.ar').replace(/\/$/, ''), vault, vaultName: c.nombreVault || path.basename(vault) };
}

function scan(vault) {
  const root = path.join(vault, 'Proyectos');
  const out = [];
  const walk = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && e.name.endsWith('.md')) {
        const rel = path.relative(vault, full).split(path.sep).join('/');
        if (rel.split('/').length < 3) continue; // notas sueltas en Proyectos/ no son de ningún proyecto
        let content = readFileSync(full, 'utf8');
        if (content.length > MAX_CHARS) content = content.slice(0, MAX_CHARS);
        out.push({ path: rel, content, mtime: statSync(full).mtime.toISOString(), hash: createHash('sha256').update(content).digest('hex').slice(0, 32) });
      }
    }
  };
  walk(root);
  return out;
}

async function api(cfg, body) {
  const res = await fetch(`${cfg.api}/api/admin/crm`, {
    method: 'POST',
    headers: { 'x-oficina-agent': process.env.OFICINA_AGENT_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 404) throw new Error('La oficina rechazó la clave: revisá OFICINA_AGENT_KEY (la misma que en Vercel).');
  if (res.status !== 200) throw new Error(json.error || `La oficina respondió ${res.status}`);
  return json;
}

async function sync(cfg) {
  const notes = scan(cfg.vault);
  if (!notes.length) return log('No hay notas en Proyectos/: no sincronizo (así no se borra nada por error).');
  const { need, deleted } = await api(cfg, { action: 'notas_lista', vault: cfg.vaultName, notes: notes.map(({ path: p, hash }) => ({ path: p, hash })) });
  const pending = notes.filter(n => need.includes(n.path));
  let saved = 0;
  const unknown = new Set();
  for (let i = 0; i < pending.length;) {
    const batch = [];
    let bytes = 0;
    while (i < pending.length && batch.length < 40 && (batch.length === 0 || bytes + pending[i].content.length * 2 < MAX_BATCH_BYTES)) {
      bytes += pending[i].content.length * 2;
      batch.push(pending[i++]);
    }
    const r = await api(cfg, { action: 'notas_subir', vault: cfg.vaultName, notes: batch });
    saved += r.saved;
    r.sin_oficina.forEach(f => unknown.add(f));
  }
  log(`${notes.length} notas en el vault: ${saved} subidas, ${deleted} borradas, ${notes.length - pending.length} sin cambios.`);
  if (unknown.size) log(`Carpetas sin oficina (renombralas como la oficina o creá la oficina): ${[...unknown].join(', ')}`);
}

async function main() {
  loadEnv();
  const cfg = loadConfig();
  await sync(cfg);
  if (!watch) return;
  log('Sincronizando cada 2 minutos. Ctrl+C para cortar.');
  setInterval(() => sync(cfg).catch(e => log('Error:', e.message)), 120_000);
}

main().catch(e => { console.error(e.message); process.exit(1); });
