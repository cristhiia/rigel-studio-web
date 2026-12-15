import React from 'react';
import { CREAM, CREAM_85, DISPLAY, GOLD } from '../../components/ui/pageStyles';

// Lector de notas de Obsidian: markdown simple convertido a elementos de React (nunca HTML crudo).
// Soporta títulos, listas, tareas, citas, código, negrita, cursiva, código en línea, links y [[wikilinks]].
// Lo que no reconoce se muestra como texto.

const LINE = 'rgba(240,231,213,0.15)';

function inline(text, onWiki, keyBase = 'i') {
  const out = [];
  // orden: código, wikilink, link, negrita, cursiva
  const re = /(`[^`]+`)|(\[\[[^\]]+\]\])|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    const t = m[0];
    if (m[1]) out.push(<code key={k} style={{ background: 'rgba(212,175,55,0.12)', padding: '1px 5px', borderRadius: 4, fontSize: '0.92em' }}>{t.slice(1, -1)}</code>);
    else if (m[2]) {
      const inner = t.slice(2, -2);
      const [target, alias] = inner.split('|');
      const label = alias || target.split('#')[0];
      out.push(onWiki
        ? <button key={k} type="button" onClick={() => onWiki(target.split('#')[0])} style={{ all: 'unset', cursor: 'pointer', color: GOLD, textDecoration: 'underline', textUnderlineOffset: 3 }}>{label}</button>
        : <span key={k} style={{ color: GOLD }}>{label}</span>);
    } else if (m[3]) out.push(<a key={k} href={m[4]} target="_blank" rel="noreferrer" style={{ color: GOLD }}>{t.slice(1, t.indexOf(']'))}</a>);
    else if (m[5]) out.push(<strong key={k}>{t.slice(2, -2)}</strong>);
    else if (m[6]) out.push(<em key={k}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text, onWiki, title = '' }) {
  const src = String(text || '').replace(/\r\n/g, '\n');
  // propiedades de arriba (frontmatter): se muestran como una línea discreta
  let body = src;
  const fm = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) body = src.slice(fm[0].length);
  // si la nota arranca con un título igual al nombre del archivo, no se repite
  const first = body.match(/^\s*#\s+(.+)\n?/);
  if (first && title && first[1].trim().toLowerCase() === title.trim().toLowerCase()) body = body.slice(first[0].length);

  const lines = body.split('\n');
  const blocks = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={key++} style={{ background: 'rgba(0,0,0,0.3)', border: `1px solid ${LINE}`, borderRadius: 8, padding: 12, overflowX: 'auto', fontSize: '0.88rem' }}><code>{buf.join('\n')}</code></pre>);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const size = ['1.5rem', '1.25rem', '1.1rem', '1rem'][h[1].length - 1];
      blocks.push(<p key={key++} role="heading" aria-level={h[1].length + 2} style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: size, margin: '18px 0 8px', color: CREAM }}>{inline(h[2], onWiki, `h${key}`)}</p>);
      i++;
      continue;
    }
    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const items = [];
      const ordered = /^\s*\d+\./.test(line);
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, '');
        const task = raw.match(/^\[( |x|X)\]\s+(.*)$/);
        items.push(
          <li key={i} style={{ margin: '4px 0', listStyle: task ? 'none' : undefined, marginLeft: task ? -18 : 0 }}>
            {task && <span aria-hidden="true" style={{ display: 'inline-block', width: 14, height: 14, marginRight: 8, border: `1.5px solid ${GOLD}`, borderRadius: 3, background: task[1] !== ' ' ? GOLD : 'transparent', verticalAlign: '-2px' }} />}
            {inline(task ? task[2] : raw, onWiki, `l${i}`)}
          </li>,
        );
        i++;
      }
      const Tag = ordered ? 'ol' : 'ul';
      blocks.push(<Tag key={key++} style={{ margin: '6px 0', paddingLeft: 22 }}>{items}</Tag>);
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(<blockquote key={key++} style={{ margin: '10px 0', padding: '4px 0 4px 14px', borderLeft: `2px solid ${GOLD}`, color: CREAM_85 }}>{inline(buf.join(' '), onWiki, `q${key}`)}</blockquote>);
      continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) { blocks.push(<hr key={key++} style={{ border: 0, borderTop: `1px solid ${LINE}`, margin: '16px 0' }} />); i++; continue; }
    if (!line.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|>\s?|\s*([-*+]|\d+\.)\s+)/.test(lines[i])) buf.push(lines[i++]);
    blocks.push(<p key={key++} style={{ margin: '8px 0', lineHeight: 1.6 }}>{inline(buf.join(' '), onWiki, `p${key}`)}</p>);
  }
  return (
    <div style={{ color: CREAM, overflowWrap: 'anywhere' }}>
      {blocks}
    </div>
  );
}
