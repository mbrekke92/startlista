// Løpene og antall påmeldte som gjestene ser på forsiden. Ingen navn. Samme svar til alle, så det kan ligge klart
// nær brukeren: nytt hvert minutt, og en litt eldre kopi vises mens den nye hentes.
const SUPABASE_URL = 'https://razcbbvvmtyedfgciogc.supabase.co'
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhemNiYnZ2bXR5ZWRmZ2Npb2djIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjM3NzYsImV4cCI6MjA5MDEzOTc3Nn0.x0uu3O8pwNAb4k8CrQb3rRWMGTjn8XAQ9nF9YfHTR6o' // offentlig nøkkel, samme som i src/config.js

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).json({})
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_overview`, {
      method: 'POST', body: '{}',
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' },
    })
    const data = r.ok ? await r.json() : null
    if (!data || !Array.isArray(data.races)) return res.status(503).json({})
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=3600')
    return res.status(200).json(data)
  } catch {
    return res.status(503).json({})
  }
}
