import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageShell from '../../components/layout/PageShell';
import { KEELWISE_PRICE, KEELWISE_SALES_OPEN, formatArs, keelwiseWaitlistHref, pieceCode } from '../../data/products';
import { usePageMeta } from '../../lib/seo';
import { startCheckout, useBillingProduct } from '../../lib/billing';
import {
  BODY, CREAM, CREAM_85, DISPLAY, GOLD,
  body, container, h1, h2, h3, input, label, narrow, primaryButton, section,
} from '../../components/ui/pageStyles';

const SLUG = 'keelwise';

// Precio vigente: billing_products (vía API); KEELWISE_PRICE es el valor del build.
const priceLine = ({ usd, ars }) => (ars ? `USD ${usd} por mes · se cobra en pesos: ${formatArs(ars)}` : `USD ${usd} por mes`);
const billingNote = ({ usd, ars, trialDays }) => {
  const trial = trialDays > 0 ? `Los primeros ${trialDays} días son gratis. Después, ` : '';
  const charge = ars
    ? `Mercado Pago cobra ${formatArs(ars)} por mes.`
    : `se cobra el equivalente a USD ${usd} por mes, en pesos, con Mercado Pago.`;
  return `${trial}${trial ? charge : charge.charAt(0).toUpperCase() + charge.slice(1)} Cancelás cuando quieras.`;
};

// Capturas en public/keelwise/. Al subir una imagen, poner ready: true;
// mientras tanto se muestra el marco vacío (sin pedir el archivo).
const SCREENSHOTS = [
  { file: 'captura-inicio.png', caption: 'Cuánto podés gastar hoy', ready: false },
  { file: 'captura-analisis.png', caption: 'Tus gastos por categoría', ready: false },
  { file: 'captura-reportes.png', caption: 'Tus reportes', ready: false },
  { file: 'captura-vault.png', caption: 'Tus vaults de ahorro', ready: false },
];

// Funciones confirmadas en el código de la app (ver reporte del PR).
const FEATURES = [
  { title: 'Cuánto podés gastar hoy', text: 'Keelwise toma lo que te queda del mes y te dice cuánto podés gastar hoy sin pasarte.' },
  { title: 'Gastos por categoría', text: 'Cargás un gasto en segundos y ves en qué se te va la plata.' },
  { title: 'Reportes claros', text: 'Mirá cómo gastaste por día, semana y mes: qué categoría pesa más, cuánto se te va en gastos chicos y cómo viene tu mes frente a tu ingreso.' },
  { title: 'Vaults y Puerto Seguro', text: 'Separá tu ahorro en reservas con nombre y mirá cuánto llevás protegido.' },
  { title: 'Interés compuesto', text: 'Mirá cuánto puede crecer lo que ahorrás si lo dejás trabajar con el tiempo.' },
  { title: 'Mercado', text: 'Llevá tu despensa y tu lista de compras: Keelwise te marca qué falta reponer.' },
];

// Lista de espera (sin cobro): cada interesado es una conversación por WhatsApp.
const waitSteps = trialDays => [
  { title: 'Anotate por WhatsApp', text: 'Tocás el botón y nos mandás el mensaje que ya viene escrito. No pagás nada.' },
  { title: 'Te avisamos cuando abramos', text: 'Abrimos los lugares de a poco. Te escribimos con el link para instalar la app en tu Android.' },
  { title: `Probás ${trialDays} días gratis`, text: 'Si te sirve, seguís con la suscripción mensual. Si no, no pagás nada.' },
];

const steps = trialDays => [
  { title: 'Suscribite con tu email', text: `Elegís cómo pagar en Mercado Pago. Los primeros ${trialDays} días no se cobran.` },
  { title: 'Instalá la app', text: 'Te damos el link para bajar Keelwise en tu Android, con instrucciones paso a paso.' },
  { title: 'Entrá con el mismo email', text: 'Ingresá en la app el email de tu suscripción, te mandamos un código de 6 dígitos y listo. Si no lo ves, mirá en Spam o Promociones.' },
];

const faq = trialDays => [
  {
    q: '¿Cómo instalo la APK?',
    a: [
      'Keelwise todavía no está en Google Play, así que se instala con un archivo APK. Desde tu celular Android:',
      '1. Abrí el link de descarga que te damos después de suscribirte.',
      '2. Cuando termine la descarga, tocá el archivo.',
      '3. Si Android te pide permiso para instalar apps desde esa fuente, aceptalo solo para tu navegador.',
      '4. Tocá Instalar y abrí Keelwise.',
    ],
  },
  { q: '¿Funciona en iPhone?', a: ['Por ahora no tiene app para iPhone. Desde cualquier compu la podés usar en el navegador.'] },
  {
    q: '¿La puedo usar en la compu?',
    a: ['Sí: la misma Keelwise abre en el navegador de tu computadora y la podés dejar instalada como app. Entrás con el mismo email y ves tus mismos datos en los dos.'],
    link: { to: '/keelwise/escritorio', label: 'Ver Keelwise en la compu' },
  },
  {
    q: 'No me llega el código para entrar',
    a: [
      'Revisá la carpeta de Spam o Promociones: a veces el primer mail cae ahí. Si lo encontrás, marcalo como "No es spam" para que los próximos lleguen a tu bandeja principal.',
      'Fijate también que hayas escrito en la app el mismo email con el que te suscribiste. Si pasaron unos minutos y no llegó, escribinos y te ayudamos.',
    ],
  },
  {
    q: '¿Cómo cancelo?',
    a: [
      'Desde tu cuenta de Mercado Pago, en la sección de suscripciones, elegís Keelwise y la cancelás. No tenés que pedirnos nada.',
      `Si cancelás antes de que terminen los ${trialDays} días de prueba, no se te cobra.`,
    ],
  },
  {
    q: '¿Qué pasa con mis datos?',
    a: [
      'Tus datos financieros son tuyos. No los vendemos ni los usamos para publicidad.',
      'Lo que cargás en la app (ingresos, gastos, metas y ahorros) se guarda en tu teléfono y en una copia privada de tu cuenta, así lo ves desde cualquier dispositivo. Usamos tu email para que puedas entrar con un código y para confirmar que tu suscripción esté activa. Keelwise no usa inteligencia artificial ni envía tus datos financieros a terceros. El detalle completo está en la política de privacidad.',
    ],
    link: { to: '/privacidad', label: 'Ver política de privacidad' },
  },
  {
    q: '¿Por qué no está en Google Play?',
    a: ['Estamos en acceso anticipado. Mientras preparamos la publicación en la tienda, la app se instala por APK.'],
  },
  {
    q: '¿Me arrepentí de suscribirme, qué hago?',
    a: ['Podés usar el Botón de arrepentimiento y te respondemos por email.'],
    link: { to: '/arrepentimiento', label: 'Ir al Botón de arrepentimiento' },
  },
];

// Preguntas que aplican antes de abrir la venta (sin cobro ni descarga todavía).
const WAIT_FAQ = ['¿Funciona en iPhone?', '¿La puedo usar en la compu?', '¿Qué pasa con mis datos?', '¿Por qué no está en Google Play?'];
const waitFaq = trialDays => [
  {
    q: '¿Cuándo abre?',
    a: [`Estamos terminando los últimos detalles. Si te anotás, te escribimos por WhatsApp apenas abramos. Vas a tener ${trialDays} días para probarla sin pagar.`],
  },
  ...faq(trialDays).filter(item => WAIT_FAQ.includes(item.q)),
];

// El código de pieza (?c=A) se lee del link; si no hay, el mensaje sale sin código.
const waitlistHref = () => keelwiseWaitlistHref(typeof window === 'undefined' ? '' : pieceCode(window.location.search));

function WaitlistCta({ price }) {
  return (
    <div style={{ width: '100%', maxWidth: 520 }}>
      <a href={waitlistHref()} target="_blank" rel="noopener noreferrer" className="kw-btn" style={primaryButton}>
        Quiero el acceso anticipado
      </a>
      <p style={{ ...body, marginTop: 12 }}>
        Te anotás por WhatsApp y te avisamos cuando abramos. Ahora no pagás nada; cuando abra, cuesta USD {price.usd} por mes con {price.trialDays} días gratis.
      </p>
    </div>
  );
}

// Baja hasta el formulario sin cambiar la URL: un link "#suscribirme" suma una
// entrada al historial por cada toque y el botón Volver parece trabado.
function goToForm(e) {
  e.preventDefault();
  const target = document.getElementById('suscribirme');
  if (!target) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  const input = target.querySelector('input');
  if (input) setTimeout(() => input.focus({ preventScroll: true }), reduce ? 0 : 500);
}

function SubscribeForm({ id, price }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ loading: false, error: '' });

  // Al volver desde Mercado Pago con el botón Volver, el navegador puede
  // devolver esta página tal como quedó ("Abriendo Mercado Pago…" y botón
  // bloqueado). Se destraba para poder intentar de nuevo.
  useEffect(() => {
    const onShow = (e) => { if (e.persisted) setState({ loading: false, error: '' }); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setState({ loading: true, error: '' });
    try {
      window.location.assign(await startCheckout(SLUG, email));
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }

  const inputId = `${id}-email`;
  return (
    <form onSubmit={onSubmit} noValidate={false} style={{ width: '100%', maxWidth: 520 }}>
      <label htmlFor={inputId} style={{ ...body, display: 'block', marginBottom: 10, color: CREAM }}>
        Tu email
      </label>
      <div className="kw-form-row" style={{ display: 'flex', gap: 12 }}>
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          placeholder="vos@email.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          style={{ ...input, flex: 1 }}
        />
        <button type="submit" className="kw-btn" disabled={state.loading} style={{ ...primaryButton, opacity: state.loading ? 0.85 : 1 }}>
          {state.loading ? 'Abriendo Mercado Pago…' : `Probar ${price.trialDays} días gratis`}
        </button>
      </div>
      <p style={{ ...body, marginTop: 12 }}>{billingNote(price)}</p>
      {state.error && (
        <p role="alert" style={{ ...body, color: CREAM, marginTop: 12, borderLeft: `2px solid ${GOLD}`, paddingLeft: 12 }}>
          {state.error}
        </p>
      )}
    </form>
  );
}

function Screenshot({ file, caption, ready }) {
  const [missing, setMissing] = useState(!ready);
  return (
    <figure style={{ margin: 0, textAlign: 'center' }}>
      <div
        style={{
          aspectRatio: '9 / 19.5',
          maxWidth: 220,
          margin: '0 auto',
          borderRadius: 28,
          border: '1px solid rgba(240,231,213,0.25)',
          background: 'rgba(240,231,213,0.04)',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {missing ? (
          <span style={{ ...body, fontSize: '0.85rem', padding: 16 }}>Captura próximamente</span>
        ) : (
          <img
            src={`/keelwise/${file}`}
            alt={`Keelwise: ${caption}`}
            loading="lazy"
            onError={() => setMissing(true)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        )}
      </div>
      <figcaption style={{ ...body, marginTop: 12 }}>{caption}</figcaption>
    </figure>
  );
}

export default function Keelwise() {
  usePageMeta('/keelwise');
  const price = useBillingProduct(SLUG, KEELWISE_PRICE);
  const { usd, ars, trialDays } = price;
  const PRICE_LINE = priceLine(price);
  // Con ?prueba=1 se muestra el formulario de cobro aunque la venta esté cerrada: sirve
  // para probar Mercado Pago antes de abrir. No está enlazado desde ningún lado.
  const testMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('prueba') === '1';
  const open = KEELWISE_SALES_OPEN || testMode;
  const Cta = open ? SubscribeForm : WaitlistCta;

  return (
    <PageShell ctaLabel="Contacto" ctaHref="/#contacto">
      <style>{`
        .kw-btn:hover:not(:disabled) { background: #F4C842 !important; }
        .kw-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
        .kw-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
        details.kw-faq summary { cursor: pointer; list-style: none; }
        details.kw-faq summary::-webkit-details-marker { display: none; }
        details.kw-faq[open] .kw-faq-icon { transform: rotate(45deg); }
        @media (max-width: 860px) {
          .kw-grid-3 { grid-template-columns: 1fr; }
          .kw-grid-4 { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 560px) {
          .kw-form-row { flex-direction: column; }
        }
      `}</style>

      {/* ── Hero ── */}
      <section style={{ ...container, padding: '48px 24px 72px' }}>
        <span style={label}>Keelwise · App para Android · Acceso anticipado</span>
        <h1 style={{ ...h1, maxWidth: 760 }}>Sabé cuánto podés gastar hoy, y llegá a fin de mes.</h1>
        <p style={{ ...body, fontSize: '1.125rem', maxWidth: 620, margin: '24px 0 12px' }}>
          Keelwise ordena tus gastos, te dice cuánto te queda por día y te muestra cómo gastás con reportes claros para ahorrar mejor.
        </p>
        {open && (
          <p style={{ fontFamily: DISPLAY, fontWeight: 500, fontSize: '1.15rem', color: CREAM, margin: '0 0 28px' }}>
            {PRICE_LINE}
          </p>
        )}
        <Cta id="hero" price={price} />
      </section>

      {/* ── Capturas ── */}
      {/* Se muestra cuando haya al menos una captura subida (ready: true). */}
      {SCREENSHOTS.some(s => s.ready) && (
        <section style={{ ...container, ...section }} aria-label="Capturas de la app">
          <div className="kw-grid-4">
            {SCREENSHOTS.filter(s => s.ready).map(s => <Screenshot key={s.file} {...s} />)}
          </div>
        </section>
      )}

      {/* ── Funciones ── */}
      <section style={{ ...container, ...section }}>
        <span style={label}>Qué hace</span>
        <h2 style={h2}>Todo lo que necesitás para ordenar tu plata</h2>
        <div className="kw-grid-3">
          {FEATURES.map(f => (
            <article key={f.title} className="glass-card" style={{ padding: 28, borderRadius: 20 }}>
              <span aria-hidden="true" style={{ color: GOLD, fontSize: '1.1rem' }}>✦</span>
              <h3 style={{ ...h3, marginTop: 12 }}>{f.title}</h3>
              <p style={body}>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Cómo funciona ── */}
      <section style={{ ...container, ...section }}>
        <span style={label}>Cómo funciona</span>
        <h2 style={h2}>{open ? 'Tres pasos y empezás' : 'Cómo sumarte'}</h2>
        <ol className="kw-grid-3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(open ? steps : waitSteps)(trialDays).map((s, i) => (
            <li key={s.title} style={{ borderTop: `1px solid rgba(212,175,55,0.4)`, paddingTop: 20 }}>
              <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '2rem', color: GOLD }}>{i + 1}</span>
              <h3 style={{ ...h3, marginTop: 8 }}>{s.title}</h3>
              <p style={body}>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Precio ── */}
      <section style={{ ...narrow, ...section }} id="precio">
        <div className="glass-card glass-card--zenith" style={{ padding: '40px 32px', borderRadius: 24, textAlign: 'center' }}>
          <span style={label}>{open ? 'Precio' : 'Precio cuando abra'}</span>
          <p style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 'clamp(2.4rem, 8vw, 3.4rem)', color: CREAM, margin: 0, lineHeight: 1 }}>
            USD {usd}
            <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: '1.1rem', color: CREAM_85 }}> / mes</span>
          </p>
          {ars && (
            <p style={{ ...body, marginTop: 12 }}>Se cobra en pesos: {formatArs(ars)} por mes.</p>
          )}
          <ul style={{ listStyle: 'none', padding: 0, margin: '28px auto', maxWidth: 380, textAlign: 'left' }}>
            {['Todas las funciones de la app', `${trialDays} días de prueba sin cargo`, 'Cobro mensual con Mercado Pago', 'Cancelás cuando quieras'].map(item => (
              <li key={item} style={{ ...body, display: 'flex', gap: 12, marginBottom: 10 }}>
                <span aria-hidden="true" style={{ color: GOLD }}>✦</span>{item}
              </li>
            ))}
          </ul>
          {open
            ? <a href="#suscribirme" onClick={goToForm} className="kw-btn" style={primaryButton}>Probar {trialDays} días gratis</a>
            : <a href={waitlistHref()} target="_blank" rel="noopener noreferrer" className="kw-btn" style={primaryButton}>Quiero el acceso anticipado</a>}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section style={{ ...narrow, ...section }}>
        <span style={label}>Preguntas frecuentes</span>
        <h2 style={h2}>Lo que suelen preguntarnos</h2>
        {(open ? faq : waitFaq)(trialDays).map(item => (
          <details key={item.q} className="kw-faq" style={{ borderBottom: '1px solid rgba(240,231,213,0.15)', padding: '20px 0' }}>
            <summary style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center' }}>
              <span style={{ fontFamily: DISPLAY, fontWeight: 500, fontSize: '1.1rem', color: CREAM }}>{item.q}</span>
              <span aria-hidden="true" className="kw-faq-icon" style={{ color: GOLD, fontSize: '1.4rem', transition: 'transform 0.2s ease' }}>+</span>
            </summary>
            <div style={{ marginTop: 12 }}>
              {item.a.map(p => <p key={p} style={{ ...body, marginBottom: 8 }}>{p}</p>)}
              {item.link && (
                <Link to={item.link.to} style={{ ...body, color: GOLD, textDecoration: 'underline' }}>{item.link.label}</Link>
              )}
            </div>
          </details>
        ))}
      </section>

      {/* ── CTA final ── */}
      <section id="suscribirme" style={{ ...container, padding: '72px 24px 96px' }}>
        <h2 style={{ ...h2, maxWidth: 640 }}>{open ? `Probalo ${trialDays} días. Si no te sirve, lo cancelás.` : 'Anotate y te avisamos cuando abramos.'}</h2>
        {open && <p style={{ ...body, fontFamily: DISPLAY, fontWeight: 500, color: CREAM, marginBottom: 24 }}>{PRICE_LINE}</p>}
        <Cta id="final" price={price} />
        {open && (
          <p style={{ ...body, marginTop: 32 }}>
            ¿Te suscribiste y te arrepentiste?{' '}
            <Link to="/arrepentimiento" style={{ color: GOLD, textDecoration: 'underline' }}>Botón de arrepentimiento</Link>
          </p>
        )}
      </section>
    </PageShell>
  );
}
