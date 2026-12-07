import React, { useState } from 'react';
import { BODY, CREAM, CREAM_85, DISPLAY, GOLD, h1 } from '../../components/ui/pageStyles';
import { LINE, NAVY } from './AdminShell';
import { Btn } from './adminUi';

// Apps: las aplicaciones que vende Rigel, cómo funcionan y una demo para probar
// (y mandar) a cada prospecto. No muestra precios ni números de cobro.

const APPS = [
  {
    id: 'kioscopro',
    name: 'KioscoPro',
    tag: 'Precios al día y caja simple para kioscos y almacenes',
    demo: '/demos/kioscopro/',
    who: 'Kioscos, almacenes, minimercados y drugstores con 1 a 3 empleados que hoy llevan los precios en un cuaderno, en el Excel o de memoria.',
    pain: 'Con la inflación el costo cambia todas las semanas. Si no subís el precio al mismo ritmo, vendés con pérdida sin darte cuenta.',
    how: [
      'Cargás cada producto con su costo y tu margen: el precio de venta se calcula solo, con límites de precio mínimo y tope por producto.',
      'Cuando suben los proveedores, “Aumento masivo” actualiza los precios de un preventista o una categoría de una vez, y te arma la lista de carteles para cambiar.',
      'Stock con mínimos y máximos: avisa qué falta y arma el pedido de cada preventista, listo para mandar por WhatsApp.',
      'Preventistas con su zona y sus productos, y listado de stock por preventista.',
      'Ranking y gráficos de lo que más se vende, por producto y por zona.',
      'Códigos de barras internos con etiquetas para imprimir, para lo que no trae código (fiambre, maní, supremas).',
      'Caja: tocás el producto cada vez que vendés y al cierre del turno ves si la plata cierra.',
      'Precio de referencia del súper (Carrefour, Jumbo) para saber si estás caro o regalando.',
    ],
    pitch: '“Subí todos los precios de tu kiosco en 30 segundos y sabé cuánto ganaste hoy.”',
    objections: [
      ['“Ya llevo todo en un cuaderno.”', 'Probá el aumento masivo en la demo: lo que te lleva una tarde, acá son 30 segundos.'],
      ['“No soy bueno con la tecnología.”', 'Se usa tocando el producto, desde el celular. No hay nada que instalar.'],
    ],
  },
  {
    id: 'gestionpro',
    name: 'GestiónPro',
    tag: 'Turnos, pacientes y cobros para profesionales independientes',
    demo: '/demos/gestionpro/',
    who: 'Psicólogos, nutricionistas, kinesiólogos, fonoaudiólogos y otros profesionales que atienden por turno en consultorio propio.',
    pain: 'Los turnos viven en WhatsApp, los cobros en un cuaderno y a fin de mes no saben cuánto cobraron ni quién les debe.',
    how: [
      'Agenda con los turnos de la semana: un toque para marcar si asistió o faltó, recordatorio por WhatsApp y Google Calendar.',
      'Ficha de cada paciente con sus datos, motivo de consulta y obra social (autorizaciones, sesiones usadas y vencimiento).',
      'Notas de sesión: por cada sesión se anota de qué hablaron, cómo viene y qué queda para la próxima.',
      'Descarga de la ficha de un paciente o de todos, en PDF o Word.',
      'Privacidad: los datos clínicos se guardan solo en el dispositivo del profesional, no en internet, con bloqueo opcional por PIN.',
      'Cobros: quién debe y cuánto, aviso por WhatsApp, efectivo o transferencia. Informe mensual listo para copiar o imprimir.',
    ],
    pitch: '“Tu consultorio ordenado: turnos, cobros e informe del mes en un solo lugar.”',
    objections: [
      ['“Ya uso Google Calendar.”', 'GestiónPro también agenda en Google Calendar; suma el control de cobros y el informe del mes, que el calendario no tiene.'],
      ['“Es información sensible de pacientes.”', 'Por eso las fichas y notas se guardan solo en el dispositivo del profesional: no viajan a internet ni a ningún servidor. Tiene bloqueo con PIN y copia de seguridad.'],
    ],
  },
  {
    id: 'keelwise',
    name: 'Keelwise',
    tag: 'Finanzas personales para Argentina',
    demo: '/keelwise',
    who: 'Personas que cobran en pesos, pagan en cuotas y quieren saber cuánto les queda del mes.',
    pain: 'La plata se va y no queda claro en qué. Las apps de finanzas están pensadas para otros países.',
    how: [
      'Registrás gastos e ingresos en pocos toques (también por voz).',
      'Ves cuánto tenés disponible, cuánto comprometiste en cuotas y servicios y cuántos días de laburo cuesta cada gasto.',
      'Un fondo de respaldo y una meta de ahorro para ordenar el largo plazo.',
    ],
    pitch: '“Sabé cuánto te queda del mes antes de gastarlo.”',
    objections: [
      ['“Ya llevo mis gastos en el Excel.”', 'Keelwise está hecha para Argentina: cuotas, servicios e inflación ya vienen resueltos.'],
    ],
  },
];

function copy(text, setNote) {
  const done = () => { setNote('Link copiado'); setTimeout(() => setNote(''), 2500); };
  try {
    navigator.clipboard.writeText(text).then(done, () => setNote(text));
  } catch (e) {
    setNote(text);
  }
}

function List({ items }) {
  return (
    <ul style={{ margin: '8px 0 0', paddingLeft: 20, listStyle: 'disc', color: CREAM_85, lineHeight: 1.55 }}>
      {items.map(i => <li key={i} style={{ marginBottom: 4 }}>{i}</li>)}
    </ul>
  );
}

function AppCard({ app }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const full = `${window.location.origin}${app.demo}`;
  return (
    <article style={{ background: NAVY, border: `1px solid ${LINE}`, borderRadius: 16, padding: '22px 22px 20px', marginBottom: 20 }}>
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.5rem', margin: 0, color: CREAM }}>{app.name}</h2>
      <p style={{ margin: '4px 0 16px', color: GOLD }}>{app.tag}</p>

      <p style={{ margin: '0 0 10px', color: CREAM_85 }}><b style={{ color: CREAM }}>Para quién: </b>{app.who}</p>
      <p style={{ margin: '0 0 10px', color: CREAM_85 }}><b style={{ color: CREAM }}>Qué problema resuelve: </b>{app.pain}</p>
      <p style={{ margin: '14px 0 0', color: CREAM }}><b>Cómo funciona</b></p>
      <List items={app.how} />
      <p style={{ margin: '16px 0 0', color: CREAM, fontStyle: 'italic' }}>{app.pitch}</p>

      <details style={{ marginTop: 14 }}>
        <summary style={{ cursor: 'pointer', color: CREAM }}>Qué responder si dicen…</summary>
        {app.objections.map(([q, a]) => (
          <p key={q} style={{ margin: '10px 0 0', color: CREAM_85 }}><b style={{ color: CREAM }}>{q}</b> {a}</p>
        ))}
      </details>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18, alignItems: 'center' }}>
        <Btn kind="primary" onClick={() => setOpen(o => !o)}>{open ? 'Cerrar demo' : 'Probar acá'}</Btn>
        <a href={app.demo} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
          <Btn>Abrir en pantalla completa</Btn>
        </a>
        <Btn onClick={() => copy(full, setNote)}>Copiar link para mandar</Btn>
        {note && <span style={{ color: CREAM_85, overflowWrap: 'anywhere' }}>{note}</span>}
      </div>

      {open && (
        <iframe
          title={`Demo de ${app.name}`}
          src={app.demo}
          style={{ width: '100%', height: 640, marginTop: 18, border: `1px solid ${LINE}`, borderRadius: 12, background: '#fff' }}
        />
      )}
    </article>
  );
}

export default function Apps({ role }) {
  return (
    <>
      <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)', marginBottom: 8 }}>Apps</h1>
      <p style={{ color: CREAM_85, margin: '0 0 28px', fontFamily: BODY }}>
        Las apps que ofrecemos, cómo funcionan y una demo con datos de ejemplo para probarlas
        {role === 'vendedora' ? ' o mandársela al cliente' : ' o mandársela a un cliente'}. Todo lo que se toca en la demo queda solo en ese dispositivo.
      </p>
      {APPS.map(a => <AppCard key={a.id} app={a} />)}
    </>
  );
}
