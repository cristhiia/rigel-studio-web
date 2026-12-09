import React, { useEffect, useState } from 'react';
import { BODY, CREAM, CREAM_85, DISPLAY, GOLD, h1 } from '../../components/ui/pageStyles';
import { LINE, NAVY } from './AdminShell';

// Práctica: guía para entrenar a la vendedora (juego de roles, objeciones, seguimientos).
// Solo la ve el administrador por ahora: se habilita para la vendedora cuando esté aprobada.

const CHECK_KEY = 'rigel.practica.checks';

const SESSIONS = [
  {
    id: 's1',
    title: 'Sesión 1 · Conocer las tres apps',
    time: '45 min, sola',
    goal: 'Que pueda explicar cada app en una frase y sabe qué problema resuelve, antes de hablar con nadie.',
    steps: [
      'Abrir las tres demos desde el celular y tocar todo como si fuera la dueña de un kiosco, una psicóloga y una persona con tarjeta.',
      'En KioscoPro: subir los precios de un preventista, mirar la lista de carteles, ver el stock en rojo y el ranking.',
      'En GestiónPro: ver la agenda, abrir la ficha de un paciente y descargarla en PDF, mirar cobros y el informe del mes.',
      'En Keelwise: entrar con su correo, cargar un gasto y mirar cuánto le queda disponible.',
      'Anotar tres cosas que no entendió y una que le encantó de cada app. Eso se lo cuenta a Cristhian.',
    ],
    pass: 'Explica cada app en una frase, sin leer, y nombra el problema que resuelve.',
  },
  {
    id: 's2',
    title: 'Sesión 2 · El primer mensaje',
    time: '40 min, con Cristhian',
    goal: 'Que escriba mensajes cortos, personalizados y con una sola pregunta.',
    steps: [
      'Elegir 5 perfiles reales de Instagram (2 kioscos, 2 profesionales, 1 persona) sin escribirles todavía.',
      'Por cada uno anotar un detalle concreto que vio en su perfil.',
      'Escribir el primer mensaje de cada uno en el chat con Cristhian, que corrige: largo, detalle propio, una sola pregunta, nada de vender.',
      'Reescribir los dos peores hasta que Cristhian diga que responderían.',
    ],
    pass: 'Mensajes de 2 o 3 líneas, con un detalle de su perfil y una sola pregunta. Ningún precio ni link.',
  },
  {
    id: 's3',
    title: 'Sesión 3 · Juego de roles',
    time: '60 min, con Cristhian',
    goal: 'Practicar la conversación completa antes de hacerla con gente real.',
    steps: [
      'Cristhian hace de cada personaje (ver abajo). Ella escribe como si fuera Instagram, por mensaje, no hablando.',
      'Cada ronda: primer mensaje, diagnóstico (2 o 3 preguntas), pasar la demo, una objeción, cierre.',
      'Después de cada ronda, Cristhian dice qué funcionó y qué cambiaría. Se repite el mismo personaje una vez más.',
      'Al terminar, ella cuenta qué personaje le costó más y por qué.',
    ],
    pass: 'Pregunta más de lo que explica, no menciona precios, deriva a Cristhian al final y no inventa funciones.',
  },
  {
    id: 's4',
    title: 'Sesión 4 · Objeciones y seguimientos',
    time: '30 min, con Cristhian',
    goal: 'Que responda objeciones con calma y haga los seguimientos sin molestar.',
    steps: [
      'Ronda rápida: Cristhian tira una objeción por vez (lista abajo) y ella responde en 30 segundos. Diez objeciones seguidas.',
      'Escribir el seguimiento del día 2 y el del día 5 a 7 para dos prospectos distintos.',
      'Practicar el “no gracias”: cómo cerrar bien, agradecer y dejar la puerta abierta.',
    ],
    pass: 'Primero da la razón, después responde, termina con una pregunta. Acepta un no sin insistir.',
  },
  {
    id: 's5',
    title: 'Sesión 5 · Primeros mensajes reales',
    time: '1 hora, con Cristhian mirando',
    goal: 'Salir a escribirle a gente real, con red de seguridad.',
    steps: [
      'Mandar 10 mensajes reales con la planilla abierta, mostrando cada uno a Cristhian antes de enviarlo.',
      'Anotar quién responde y qué dice, en la planilla de seguimiento.',
      'Al día siguiente, revisar juntos: cuántos respondieron, qué mensaje anduvo mejor, qué objeciones aparecieron.',
    ],
    pass: 'Planilla al día y al menos un mensaje mejorado a partir de lo que respondieron.',
  },
];

const PERSONAJES = [
  {
    name: 'Rubén, dueño de un kiosco de barrio',
    app: 'KioscoPro',
    perfil: '48 años, atiende él mismo con un empleado. Lleva los precios en un cuaderno. Desconfía de la tecnología pero se queja mucho de los proveedores.',
    actitud: 'Responde corto y seco al principio. Si siente que le hablan de su problema, se abre.',
    frases: ['“Tengo todo en el cuaderno, siempre me anduvo.”', '“Y esto cuánto sale, que no estoy para gastar.”', '“Yo con el celular me manejo para WhatsApp nomás.”'],
    ok: 'Se anima a probar la demo y acepta que Cristhian lo llame.',
  },
  {
    name: 'Lic. Marina, psicóloga con consultorio propio',
    app: 'GestiónPro',
    perfil: '36 años, atiende 20 pacientes por semana. Turnos por WhatsApp, cobros en un cuaderno. Muy cuidadosa con la privacidad.',
    actitud: 'Educada y apurada, responde entre sesiones. Pregunta por la privacidad antes que por el precio.',
    frases: ['“Uso Google Calendar y me alcanza.”', '“¿Dónde quedan los datos de mis pacientes?”', '“No tengo tiempo de aprender algo nuevo.”'],
    ok: 'Entiende que los datos quedan en su dispositivo y acepta ver la demo.',
  },
  {
    name: 'Lucas, empleado con tarjeta y cuotas',
    app: 'Keelwise',
    perfil: '29 años, cobra en pesos, tres cuotas pendientes, usa el Excel de vez en cuando. Le interesa ordenarse pero no quiere pagar otra suscripción.',
    actitud: 'Amable y curioso, se distrae. Le cuesta decidir y deja todo para después.',
    frases: ['“Ya uso la app de mi banco.”', '“No quiero cargar mis gastos en otra app.”', '“Lo veo más adelante.”'],
    ok: 'Cuenta cuánto le queda del mes y acepta que le pasen el acceso para probar.',
  },
];

const OBJECIONES = [
  '“Ya lo llevo en un cuaderno / en Excel.”',
  '“Debe ser caro.”',
  '“No soy bueno con la tecnología.”',
  '“Lo pienso y te aviso.”',
  '“Ya tengo otro sistema.”',
  '“No tengo tiempo ahora.”',
  '“¿Mis datos están seguros?”',
  '“¿Quién sos? ¿De dónde sacaste mi Instagram?”',
  '“No me interesa, gracias.”',
  '“Mandame información y después veo.”',
];

const EVALUAR = [
  'Hace una sola pregunta por mensaje.',
  'Escribe 2 o 3 líneas, no párrafos.',
  'Menciona algo concreto del perfil del otro.',
  'No manda precio ni link en el primer mensaje.',
  'Habla del problema del cliente, no de las funciones de la app.',
  'Primero da la razón y después responde la objeción.',
  'No inventa funciones: si no sabe, dice que lo confirma.',
  'Deriva a Cristhian cuando piden precio o quieren avanzar.',
  'Acepta un no con amabilidad y lo anota.',
  'Tiene la planilla al día.',
];

const box = { background: NAVY, border: `1px solid ${LINE}`, borderRadius: 16, padding: '20px 22px', marginBottom: 18 };
const h2s = { fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.3rem', margin: '0 0 6px', color: CREAM };
const txt = { margin: '0 0 8px', color: CREAM_85, lineHeight: 1.55 };

function useChecks() {
  const [checks, setChecks] = useState({});
  useEffect(() => {
    try { setChecks(JSON.parse(localStorage.getItem(CHECK_KEY) || '{}')); } catch (e) { /* sin almacenamiento */ }
  }, []);
  const toggle = id => setChecks(prev => {
    const next = { ...prev, [id]: !prev[id] };
    try { localStorage.setItem(CHECK_KEY, JSON.stringify(next)); } catch (e) { /* sin almacenamiento */ }
    return next;
  });
  return [checks, toggle];
}

function Check({ id, checks, toggle, children }) {
  return (
    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 0', cursor: 'pointer', color: CREAM_85, lineHeight: 1.5 }}>
      <input type="checkbox" checked={!!checks[id]} onChange={() => toggle(id)} style={{ marginTop: 4, width: 18, height: 18, accentColor: GOLD, flex: '0 0 auto' }} />
      <span style={{ textDecoration: checks[id] ? 'line-through' : 'none', opacity: checks[id] ? 0.6 : 1 }}>{children}</span>
    </label>
  );
}

export default function Practica({ role }) {
  const isSeller = role === 'vendedora';
  const [checks, toggle] = useChecks();
  return (
    <>
      <h1 style={{ ...h1, fontSize: 'clamp(2rem, 5vw, 2.8rem)', marginBottom: 8 }}>Práctica</h1>
      <p style={{ color: CREAM_85, margin: '0 0 8px', fontFamily: BODY }}>
        {isSeller
          ? 'Tu guía para aprender a prospectar antes de escribirle a gente real. Son cinco sesiones cortas: las dos primeras las hacés sola y el resto con Cristhian. Tené a mano los PDF de cada app.'
          : 'Guía para entrenar a Juli antes de que le escriba a gente real. Cinco sesiones cortas, un juego de roles con tres personajes y una lista para evaluar cada práctica.'}
      </p>
      <p style={{ color: CREAM_85, margin: '0 0 24px', fontFamily: BODY }}>
        {isSeller
          ? 'Tildá lo que vas completando (queda guardado en este navegador). Si algo no se entiende, dejalo en la pestaña Consultas.'
          : 'Las tildes quedan guardadas en este navegador. Sugerencia: una sesión por día, no más de una hora.'}
      </p>

      {SESSIONS.map(s => (
        <article key={s.id} style={box}>
          <h2 style={h2s}>{s.title}</h2>
          <p style={{ margin: '0 0 12px', color: GOLD }}>{s.time}</p>
          <p style={txt}><b style={{ color: CREAM }}>Objetivo: </b>{s.goal}</p>
          {s.steps.map((t, i) => <Check key={i} id={`${s.id}-${i}`} checks={checks} toggle={toggle}>{t}</Check>)}
          <p style={{ ...txt, marginTop: 12 }}><b style={{ color: CREAM }}>Pasa la sesión si: </b>{s.pass}</p>
        </article>
      ))}

      <h2 style={{ ...h2s, margin: '28px 0 12px', fontSize: '1.6rem' }}>Los tres personajes del juego de roles</h2>
      <p style={txt}>Vos hacés de cliente y ella escribe por mensaje. Respondé corto, como se responde en Instagram. No se lo pongas fácil al principio, pero dejá que funcione cuando ella hace las preguntas correctas.</p>
      {PERSONAJES.map(p => (
        <article key={p.name} style={box}>
          <h2 style={h2s}>{p.name}</h2>
          <p style={{ margin: '0 0 10px', color: GOLD }}>App que se ofrece: {p.app}</p>
          <p style={txt}><b style={{ color: CREAM }}>Perfil: </b>{p.perfil}</p>
          <p style={txt}><b style={{ color: CREAM }}>Cómo responde: </b>{p.actitud}</p>
          <p style={txt}><b style={{ color: CREAM }}>Frases que usa: </b>{p.frases.join(' ')}</p>
          <p style={{ ...txt, marginBottom: 0 }}><b style={{ color: CREAM }}>Ronda lograda si: </b>{p.ok}</p>
        </article>
      ))}

      <article style={box}>
        <h2 style={h2s}>Ronda de diez objeciones</h2>
        <p style={txt}>Tirale una por vez, sin avisar el orden. Ella responde en 30 segundos. Cuando termine, repasen las dos que más le costaron.</p>
        {OBJECIONES.map((t, i) => <Check key={i} id={`obj-${i}`} checks={checks} toggle={toggle}>{t}</Check>)}
      </article>

      <article style={box}>
        <h2 style={h2s}>Lista para evaluar cada práctica</h2>
        <p style={txt}>Marcá lo que hizo bien. Si en una ronda quedan menos de siete, se repite antes de pasar a mensajes reales.</p>
        {EVALUAR.map((t, i) => <Check key={i} id={`eval-${i}`} checks={checks} toggle={toggle}>{t}</Check>)}
      </article>
    </>
  );
}
