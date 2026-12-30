import React from 'react';
import { CREAM, CREAM_85, GOLD } from '../../components/ui/pageStyles';

// Informe de la investigación de prospección. Texto fijo: se actualiza cuando se vuelve a investigar.
const h3 = { color: GOLD, fontSize: '1rem', margin: '16px 0 6px' };
const p = { color: CREAM_85, margin: '0 0 8px', lineHeight: 1.55 };

export default function ProspectosInforme() {
  return (
    <details style={{ margin: '0 0 16px' }}>
      <summary style={{ cursor: 'pointer', color: CREAM, padding: '8px 0' }}>Informe de la investigación (30/12/2026)</summary>
      <h3 style={h3}>Cómo escribir</h3>
      <p style={p}>Primero algo real que viste del negocio, después una sola pregunta sobre un problema concreto, y una salida fácil. Sin precios ni links en el primer mensaje.</p>
      <h3 style={h3}>A quién no escribirle</h3>
      <p style={p}>Cadenas y negocios que ya tienen tienda online completa: antes de escribir, mirá el Instagram y la web.</p>
      <h3 style={h3}>Referencias</h3>
      <p style={p}>HubSpot (agente de prospección): investiga cada contacto y escribe un mensaje propio. Es el modelo de esta sección.</p>
      <p style={p}>Reply.io: varios canales, con WhatsApp semiautomático. Kommo y Leadsales: ordenan conversaciones de WhatsApp e Instagram; sirven cuando ya hay muchas respuestas.</p>
      <h3 style={h3}>Cuidado con WhatsApp</h3>
      <p style={p}>Su política pide que la persona haya aceptado recibir mensajes. Escribir en frío puede terminar en bloqueo: mandá pocos y no insistas.</p>
    </details>
  );
}
