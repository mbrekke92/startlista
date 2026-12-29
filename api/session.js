// Holder brukerne innlogget. Safari på iPhone kan slette innlogging som er lagret av selve nettsiden
// når brukeren ikke har vært innom på en uke. En informasjonskapsel satt av serveren blir liggende.
// Kapselen er HttpOnly: den kan ikke leses av kode på siden, bare av denne funksjonen.
const SUPABASE_URL = 'https://razcbbvvmtyedfgciogc.supabase.co'
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhemNiYnZ2bXR5ZWRmZ2Npb2djIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjM3NzYsImV4cCI6MjA5MDEzOTc3Nn0.x0uu3O8pwNAb4k8CrQb3rRWMGTjn8XAQ9nF9YfHTR6o' // offentlig nøkkel, samme som i src/supabase.js
const YEAR = 400 * 24 * 60 * 60 // lengste levetid nettlesere godtar

const cookies = (token) => {
  const age = token ? YEAR : 0
  return [
    `sl_session=${token ? encodeURIComponent(token) : ''}; Path=/api/session; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`,
    `sl_known=${token ? 1 : ''}; Path=/; Max-Age=${age}; Secure; SameSite=Strict`, // sier bare «prøv å hente innloggingen»
  ]
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.headers['x-startlista'] !== '1') return res.status(403).json({})

  if (req.method === 'POST') {
    const token = req.body && req.body.refresh_token
    if (typeof token !== 'string' || !token || token.length > 1000) return res.status(400).json({})
    res.setHeader('Set-Cookie', cookies(token))
    return res.status(200).json({ ok: true })
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', cookies(null))
    return res.status(200).json({ ok: true })
  }

  if (req.method === 'GET') {
    const token = req.cookies && req.cookies.sl_session
    if (!token) return res.status(200).json({})
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: token }),
      })
      if (r.status >= 400 && r.status < 500 && r.status !== 429) {
        res.setHeader('Set-Cookie', cookies(null)) // innloggingen er ugyldig, så rydd opp
        return res.status(200).json({})
      }
      if (!r.ok) return res.status(503).json({})
      const s = await r.json()
      res.setHeader('Set-Cookie', cookies(s.refresh_token))
      return res.status(200).json({ access_token: s.access_token, refresh_token: s.refresh_token })
    } catch {
      return res.status(503).json({})
    }
  }

  return res.status(405).json({})
}
