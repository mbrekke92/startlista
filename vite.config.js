import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Er man innlogget, hentes koden til innsiden samtidig med resten, i stedet for etterpå. Filnavnene endres for hver versjon, så de settes inn her.
const fetchInsideEarly = () => ({
  name: 'hent-innsiden-tidlig',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return html
      const files = Object.values(bundle).filter((f) => f.type === 'chunk' && ['Main', 'session', 'supabase', 'data'].includes(f.name)).map((f) => '/' + f.fileName)
      return html.replace('/*INNSIDEN*/[]', JSON.stringify(files))
    },
  },
})

export default defineConfig({
  plugins: [react(), fetchInsideEarly()],
})
