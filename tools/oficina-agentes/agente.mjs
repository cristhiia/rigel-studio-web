// Agente de La Oficina de Rigel Studio.
//
// Toma las tareas asignadas a "Agente" en rigelstudio.com.ar/oficina y las trabaja con el Agent SDK de
// Claude en la carpeta de cada proyecto, siempre en una rama nueva (agente/tarea-<id>). No sube nada,
// no borra nada y no corre comandos: solo lee y edita archivos dentro de esa carpeta. Al terminar
// deja el resultado en la oficina como "Para revisar".
//
//   npm run probar   → revisa la configuración y muestra la cola, sin tocar nada
//   npm run una-vez  → hace una pasada y termina
//   npm start        → queda corriendo y mira la cola cada N minutos
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAgentPrompt } from '../../api/_lib/oficinaCore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const log = (...m) => console.log(new Date().toLocaleTimeString('es-AR'), ...m);

// ── Configuración ──
function loadConfig() {
  const file = path.join(here, 'config.json');
  if (!existsSync(file)) throw new Error('Falta config.json: copiá config.ejemplo.json como config.json y poné la carpeta de cada proyecto.');
  const c = JSON.parse(readFileSync(file, 'utf8'));
  if (!c.api || !/^https:\/\//.test(c.api)) throw new Error('config.json: "api" tiene que ser https://rigelstudio.com.ar');
  if (!c.oficinas || typeof c.oficinas !== 'object') throw new Error('config.json: falta "oficinas" (oficina → carpeta)');
  return {
    api: c.api.replace(/\/$/, ''),
    oficinas: c.oficinas,
    modelo: c.modelo || 'sonnet',
    maxTurnos: Number(c.maxTurnos) || 40,
    maxUsdPorTarea: Number(c.maxUsdPorTarea) || 1,
    maxTareasPorPasada: Number(c.maxTareasPorPasada) || 3,
    intervaloMinutos: Math.max(Number(c.intervaloMinutos) || 10, 2),
  };
}

// Las claves se leen del entorno o de un .env al lado de este archivo (nunca del repo).
function loadEnv() {
  const file = path.join(here, '.env');
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  const missing = ['OFICINA_AGENT_KEY', 'ANTHROPIC_API_KEY'].filter(k => !process.env[k]);
  if (missing.length) throw new Error(`Faltan en .env: ${missing.join(', ')} (ver LEEME.md)`);
}

// ── Servidor de la oficina ──
async function api(cfg, method, body) {
  const res = await fetch(`${cfg.api}/api/admin/crm`, {
    method,
    headers: { 'x-oficina-agent': process.env.OFICINA_AGENT_KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 404) throw new Error('La oficina rechazó la clave: revisá OFICINA_AGENT_KEY (la misma que en Vercel).');
  return { status: res.status, json };
}

// ── Git (solo lo que hace el propio agente, nunca el modelo) ──
function git(cwd, ...a) {
  const r = spawnSync('git', a, { cwd, encoding: 'utf8' });
  if (r.error) throw new Error('No encuentro git en esta compu.');
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}

function checkFolder(dir) {
  if (!existsSync(dir)) return 'La carpeta no existe';
  if (!git(dir, 'rev-parse', '--is-inside-work-tree').ok) return 'La carpeta no es un repositorio de git';
  if (git(dir, 'status', '--porcelain').out) return 'La carpeta tiene cambios sin guardar: hacé commit o guardalos antes de darle trabajo al agente';
  return '';
}

function freeBranch(dir, base) {
  let name = base;
  for (let i = 2; git(dir, 'rev-parse', '--verify', '--quiet', name).ok; i++) name = `${base}-${i}`;
  return name;
}

// ── Permisos del modelo: leer, buscar y editar SOLO dentro de la carpeta del proyecto ──
const ALLOWED = new Set(['Read', 'Glob', 'Grep', 'Edit', 'MultiEdit', 'Write', 'TodoWrite', 'LS']);
function guard(root) {
  const base = path.resolve(root);
  const inside = p => {
    const abs = path.resolve(base, String(p));
    const rel = path.relative(base, abs);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel) && !rel.split(path.sep).includes('.git'));
  };
  return async (toolName, input) => {
    if (!ALLOWED.has(toolName)) return { behavior: 'deny', message: `${toolName} no está permitido para el agente de la oficina.` };
    for (const key of ['file_path', 'path', 'notebook_path']) {
      if (input[key] !== undefined && !inside(input[key])) {
        return { behavior: 'deny', message: 'Solo podés trabajar dentro de la carpeta del proyecto.' };
      }
    }
    return { behavior: 'allow', updatedInput: input };
  };
}

async function runTask(cfg, task) {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const dir = path.resolve(cfg.oficinas[task.oficina.slug]);
  const problem = checkFolder(dir);
  const branch = problem ? '' : freeBranch(dir, `agente/tarea-${task.id}`);

  const claim = await api(cfg, 'POST', { action: 'agente_tomar', id: task.id, branch });
  if (claim.status === 409) return log(`#${task.id} ya la tomó otro agente`);
  if (claim.status !== 200) throw new Error(`No pude tomar la tarea #${task.id}: ${claim.json.error || claim.status}`);
  if (problem) {
    await api(cfg, 'POST', { action: 'agente_reporte', id: task.id, status: 'fallo', output: `${problem}.\nCarpeta: ${dir}` });
    return log(`#${task.id} ${problem}`);
  }

  const original = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD').out;
  git(dir, 'checkout', '-b', branch);
  log(`#${task.id} ${task.oficina.name}: "${task.text}" en ${branch}`);

  let result = null;
  let crash = '';
  try {
    for await (const msg of query({
      prompt: buildAgentPrompt(task.oficina, task),
      options: {
        cwd: dir,
        model: cfg.modelo,
        maxTurns: cfg.maxTurnos,
        maxBudgetUsd: cfg.maxUsdPorTarea,
        settingSources: ['project'], // CLAUDE.md y skills del propio proyecto
        systemPrompt: {
          type: 'preset',
          preset: 'claude_code',
          append: 'Corrés sin nadie mirando, como agente de La Oficina de Rigel Studio. No preguntes: si algo no está claro, hacé lo seguro y dejalo anotado en tu resumen final. No podés correr comandos.',
        },
        disallowedTools: ['Bash', 'WebFetch', 'WebSearch', 'NotebookEdit', 'Agent', 'Task', 'AskUserQuestion'],
        permissionMode: 'default',
        canUseTool: guard(dir),
      },
    })) {
      if (msg.type === 'result') result = msg;
    }
  } catch (e) {
    crash = e && e.message ? e.message : String(e);
  } finally {
    git(dir, 'add', '-A');
    if (git(dir, 'status', '--porcelain').out) git(dir, 'commit', '-m', `Agente de la oficina: ${task.text}`.slice(0, 200));
    git(dir, 'checkout', original);
  }

  const changed = git(dir, 'diff', '--stat', `${original}...${branch}`).out;
  const ok = !crash && result && result.subtype === 'success' && !result.is_error;
  const text = [
    ok ? (result.result || '').trim() : `No terminó: ${crash || (result ? result.subtype : 'sin resultado')}`,
    '',
    changed ? `Archivos (rama ${branch}):\n${changed}` : `No cambió archivos (rama ${branch}).`,
    `Para revisar: git checkout ${branch}`,
  ].join('\n').slice(0, 5900);
  await api(cfg, 'POST', {
    action: 'agente_reporte', id: task.id, status: ok ? 'revisar' : 'fallo', output: text,
    cost_usd: result && typeof result.total_cost_usd === 'number' ? result.total_cost_usd : null,
  });
  log(`#${task.id} ${ok ? 'listo para revisar' : 'falló'}${result ? ` (US$ ${result.total_cost_usd.toFixed(2)})` : ''}`);
}

async function pass(cfg) {
  const { status, json } = await api(cfg, 'GET');
  if (status !== 200) throw new Error(json.error || `La oficina respondió ${status}`);
  const mine = json.tasks.filter(t => cfg.oficinas[t.oficina.slug]);
  const skipped = json.tasks.length - mine.length;
  if (skipped) log(`${skipped} tarea(s) de oficinas sin carpeta en config.json: quedan esperando`);
  if (!mine.length) return log('Sin tareas para el agente');
  for (const t of mine.slice(0, cfg.maxTareasPorPasada)) {
    try { await runTask(cfg, t); } catch (e) { log(`#${t.id} error: ${e.message}`); }
  }
}

async function main() {
  const cfg = loadConfig();
  loadEnv();
  if (args.has('--probar')) {
    for (const [slug, dir] of Object.entries(cfg.oficinas)) {
      const p = checkFolder(path.resolve(dir));
      log(`${slug}: ${p || 'lista'} (${dir})`);
    }
    const { status, json } = await api(cfg, 'GET');
    if (status !== 200) throw new Error(json.error || `La oficina respondió ${status}`);
    log(`Conexión con la oficina: bien. Tareas en cola: ${json.tasks.length}`);
    for (const t of json.tasks) log(`  #${t.id} ${t.oficina.name}: ${t.text}${cfg.oficinas[t.oficina.slug] ? '' : ' (sin carpeta)'}`);
    return;
  }
  await pass(cfg);
  if (args.has('--una-vez')) return;
  log(`Mirando la cola cada ${cfg.intervaloMinutos} minutos. Ctrl+C para cortar.`);
  setInterval(() => pass(cfg).catch(e => log('Error:', e.message)), cfg.intervaloMinutos * 60_000);
}

main().catch(e => { console.error(e.message); process.exit(1); });
