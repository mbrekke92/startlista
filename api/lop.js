// Teksten som vises når noen deler lenken til et løp i Messenger, WhatsApp, iMessage og lignende.
// Bare forhåndsvisningen i slike apper sendes hit (se vercel.json). Vanlige besøkende får siden som før.
const SUPABASE_URL = 'https://razcbbvvmtyedfgciogc.supabase.co'
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhemNiYnZ2bXR5ZWRmZ2Npb2djIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjM3NzYsImV4cCI6MjA5MDEzOTc3Nn0.x0uu3O8pwNAb4k8CrQb3rRWMGTjn8XAQ9nF9YfHTR6o' // offentlig nøkkel, samme som i src/config.js
const SITE = 'https://www.startlista.no'
const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember']

const headers = { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' }
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const first = (v) => (Array.isArray(v) ? v[0] : v)
const get = (url, options) => fetch(url, { headers, ...options }).then((r) => (r.ok ? r.json() : null)).catch(() => null)

module.exports = async (req, res) => {
  const id = String(first(req.query && req.query.id) || ''), code = String(first(req.query && req.query.fra) || '')
  let title = 'startlista.no – Hva er ditt neste løp?', text = 'Finn løpet ditt, og legg det på lista.', url = SITE
  if (/^\d{1,12}$/.test(id)) {
    const [races, sender] = await Promise.all([
      get(`${SUPABASE_URL}/rest/v1/races?id=eq.${id}&select=name,date`),
      /^[a-z0-9]{8,20}$/.test(code) ? get(`${SUPABASE_URL}/rest/v1/rpc/public_invite`, { method: 'POST', body: JSON.stringify({ p_code: code, p_race: Number(id) }) }) : null,
    ])
    const race = races && races[0]
    if (race) {
      const [y, m, d] = race.date.split('-').map(Number)
      const past = race.date < new Date().toISOString().slice(0, 10)
      title = `${race.name.trim()}, ${d}. ${MONTHS[m - 1]} ${y}`
      text = past ? 'Var du med? Legg det på lista di.' : sender && sender.first_name ? (sender.going ? `Bli med ${sender.first_name}, så ser dere hverandre på lista.` : `${sender.first_name} tipser deg om dette løpet.`) : 'Legg det på lista di, og se hvor mange andre som skal dit.'
      url = `${SITE}/lop/${id}${sender ? '?fra=' + code : ''}`
    }
  }
  const t = safe(title), x = safe(text), u = safe(url)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).send(`<!DOCTYPE html><html lang="no"><head><meta charset="UTF-8"><title>${t}</title><meta name="description" content="${x}"><meta property="og:title" content="${t}"><meta property="og:description" content="${x}"><meta property="og:url" content="${u}"><meta property="og:type" content="website"><meta property="og:site_name" content="startlista"><meta property="og:image" content="${SITE}/og-image.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${x}"><meta name="twitter:image" content="${SITE}/og-image.jpg"></head><body><a href="${SITE}">startlista.no</a></body></html>`)
}
