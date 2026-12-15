import { handleAdminCrm } from '../_lib/crmAdmin.js'
import { handleAgent, isAgentRequest } from '../_lib/oficina.js'

// CRM del panel /admin: GET (fichas, bitácora, publicidad) y POST { action, ... }.
// Requiere JWT de Supabase de un email en ADMIN_EMAILS.
export default function handler(req, res) {
  // El agente de la oficina entra con su propia clave (ver api/_lib/oficina.js).
  if (isAgentRequest(req)) return handleAgent(req, res)
  return handleAdminCrm(req, res)
}
