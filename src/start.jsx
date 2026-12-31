import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'

// Er det kommet en ny versjon mens siden sto åpen, finnes ikke de gamle filene lenger. Da lastes siden på nytt, én gang.
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('ny-versjon') || 0) < 60000) return
    sessionStorage.setItem('ny-versjon', String(Date.now()))
  } catch { return }
  event.preventDefault()
  window.location.reload()
})

// Android sier selv fra når siden kan legges på hjemskjermen. Tas vare på til brukeren blir spurt (Prompts.jsx).
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); window.__installer = event })

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)

// Gjør at siden kan installeres som app og åpnes uten nett. Bare i produksjon.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
