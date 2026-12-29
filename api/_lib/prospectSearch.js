// Búsqueda de negocios en OpenStreetMap (Overpass). Sus datos se pueden guardar citando la fuente (ODbL);
// los de Google Maps no, por eso no se usa.
import { normalizeEmailContact, normalizeInstagram, normalizePhone } from './prospectCore.js'

export const RUBROS = {
  ropa: { label: 'Ropa y calzado', filters: ['["shop"~"^(clothes|boutique|shoes|fashion_accessories)$"]'] },
  kioscos: { label: 'Kioscos y almacenes', filters: ['["shop"~"^(kiosk|convenience)$"]'] },
  dentistas: { label: 'Dentistas', filters: ['["amenity"="dentist"]', '["healthcare"="dentist"]'] },
  consultorios: { label: 'Consultorios', filters: ['["healthcare"~"^(psychotherapist|psychologist|physiotherapist|nutrition_counseling|speech_therapist)$"]', '["amenity"="doctors"]'] },
  peluquerias: { label: 'Peluquerías y estética', filters: ['["shop"~"^(hairdresser|beauty)$"]'] },
}

export const ZONAS = {
  gran: { label: 'Gran San Juan', area: '', box: '(-31.62,-68.65,-31.45,-68.43)' },
  provincia: { label: 'Toda la provincia', area: 'area["ISO3166-2"="AR-J"]->.a;', box: '(area.a)' },
}

const ENDPOINT = 'https://overpass-api.de/api/interpreter'

export function buildQuery(rubro, zona) {
  const z = ZONAS[zona]
  const parts = RUBROS[rubro].filters.map(f => `nwr${f}["name"]${z.box};`).join('')
  return `[out:json][timeout:8];${z.area}(${parts});out tags center 300;`
}

const first = v => String(v ?? '').split(';')[0].trim()

export function toBusiness(el) {
  const t = el.tags || {}
  const address = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ')
  return {
    name: String(t.name || '').slice(0, 80),
    phone: normalizePhone(first(t['contact:whatsapp'] || t['contact:mobile'] || t.mobile || t['contact:phone'] || t.phone)),
    email: normalizeEmailContact(first(t['contact:email'] || t.email)),
    instagram: normalizeInstagram(first(t['contact:instagram'] || t.instagram), { bare: true }),
    note: address.slice(0, 300),
  }
}

export async function searchBusinesses(rubro, zona, fetchImpl = fetch) {
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'RigelStudio-CRM/1.0 (https://rigelstudio.com.ar)' },
    body: new URLSearchParams({ data: buildQuery(rubro, zona) }).toString(),
    signal: AbortSignal.timeout(9000),
  })
  if (!res.ok) throw new Error(`overpass ${res.status}`)
  const json = await res.json()
  // Si Overpass corta la consulta, avisa en "remark" y devuelve menos (o nada).
  if (json.remark && !json.elements?.length) throw new Error('overpass timeout')
  return (json.elements || []).map(toBusiness).filter(b => b.name)
}
