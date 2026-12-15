import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageMeta } from '../../lib/seo';
import { fetchAdminSummary, getAdminClient } from '../../lib/adminAuth';
import AdminShell from '../admin/AdminShell';
import { Btn } from '../admin/adminUi';
import { CREAM_85, DISPLAY } from '../../components/ui/pageStyles';
import Oficina from './Oficina';

// /oficina — la oficina en página propia, instalable en la compu y el celular.
// Solo el admin: sin sesión va al login; con otro rol vuelve a la home.
export default function OficinaPage() {
  usePageMeta('/oficina');
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [otherAccount, setOtherAccount] = useState(null);

  useEffect(() => {
    // Manifest para "Instalar app" solo en esta página.
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/oficina.webmanifest';
    const color = document.createElement('meta');
    color.name = 'theme-color';
    color.content = '#0A0E1A';
    document.head.append(link, color);
    return () => { link.remove(); color.remove(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const pending = getAdminClient();
      if (!pending) return navigate('/', { replace: true });
      const c = await pending;
      const { data } = await c.auth.getSession();
      const session = data && data.session;
      if (!session) return navigate('/admin/ingresar?next=/oficina', { replace: true });
      const summary = await fetchAdminSummary(session.access_token).catch(() => null);
      if (summary && summary.role === 'vendedora') {
        // Sesión de otra persona del equipo abierta en este navegador: la oficina es solo del admin.
        if (!cancelled) setOtherAccount({ client: c, email: session.user && session.user.email });
        return;
      }
      if (!summary || summary.role !== 'admin') return navigate('/', { replace: true });
      if (!cancelled) setClient(c);
    })();
    return () => { cancelled = true; };
  }, [navigate]);

  return (
    <AdminShell right={<Btn onClick={() => navigate('/admin')}>Panel</Btn>}>
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '28px max(16px, env(safe-area-inset-right)) 64px max(16px, env(safe-area-inset-left))' }}>
        {client && <Oficina client={client} />}
        {otherAccount && (
          <div style={{ maxWidth: 520, margin: '10vh auto', textAlign: 'left' }}>
            <h1 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '2rem', margin: '0 0 12px' }}>La oficina es solo tuya</h1>
            <p style={{ color: CREAM_85, lineHeight: 1.5, margin: '0 0 20px' }}>
              En este navegador está abierta la cuenta {otherAccount.email}. Cerrala y entrá con la tuya para ver la oficina.
            </p>
            <Btn kind="primary" onClick={async () => { await otherAccount.client.auth.signOut().catch(() => {}); navigate('/admin/ingresar?next=/oficina', { replace: true }); }}>
              Cerrar esa sesión y entrar con la mía
            </Btn>
          </div>
        )}
        {!client && !otherAccount && <div style={{ minHeight: '60vh' }} />}
      </div>
    </AdminShell>
  );
}
