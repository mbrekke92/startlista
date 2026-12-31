// Lenker til ett bestemt løp: startlista.no/lop/123
export const racePath = (id) => "/lop/" + id;
// Med koden til den som sender, så mottakeren ser hvem det er fra
export const raceUrl = (id, code) => "https://www.startlista.no" + racePath(id) + (code ? "?fra=" + code : "");
const senderCode = () => { const c = new URLSearchParams(window.location.search).get("fra"); return c && /^[a-z0-9]{8,20}$/.test(c) ? c : undefined; };

const KEY = "startlista-delt-lop";
const fromPath = () => { const m = window.location.pathname.match(/^\/lop\/(\d{1,12})\/?$/); return m ? Number(m[1]) : null; };

function readSaved() {
  const saved = JSON.parse(localStorage.getItem(KEY) || "null");
  return saved && Number.isInteger(saved.id) && Date.now() - saved.at < 48 * 3600 * 1000 ? saved : null;
}

// Løpet gjesten ble sendt til. Huskes i to døgn, så det åpnes også etter at kontoen er opprettet og bekreftet på e-post.
export function sharedRace() {
  const id = fromPath();
  try {
    if (id) { localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now(), fra: senderCode() })); return id; }
    const saved = readSaved();
    if (saved) return saved.id;
  } catch { /* privat modus o.l. */ }
  return id;
}
export function sharedBy() { try { const s = readSaved(); return senderCode() || (s && s.fra) || null; } catch { return senderCode() || null; } }
export function clearSharedRace() { try { localStorage.removeItem(KEY); } catch { /* ingenting å rydde */ } }

// Løpet en venn har tipset om, til forskjell fra et løp gjesten selv trykket på
export function invitedRace() {
  const id = sharedRace();
  try { const saved = readSaved(); if (saved && saved.own) return null; } catch { /* privat modus */ }
  return id;
}

// Gjesten lager konto fra et bestemt løp: åpne det når kontoen er klar
export function rememberRace(id) {
  try { const had = readSaved(); localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now(), own: true, fra: had && had.id === id ? had.fra : undefined })); } catch { /* går fint uten */ }
}

// Deler med telefonens delemeny, eller kopierer der den ikke finnes. Svarer true når teksten ble kopiert.
export async function shareLink(text, url) {
  if (navigator.share) { try { await navigator.share({ title: "startlista", text, url }); } catch { /* avbrutt */ } return false; }
  try { await navigator.clipboard.writeText(text + " " + url); return true; } catch { return false; }
}

// Hit går lenken i bekreftelses-e-posten: rett til løpet, hvis man kom fra et. Da huskes det også i en annen nettleser.
export function confirmPath() { try { const s = readSaved(); return s ? racePath(s.id) + (s.fra ? "?fra=" + s.fra : "") : "/"; } catch { return "/"; } }

// Navn som ikke kan brukes som egen adresse. Samme liste som i databasen.
export const RESERVED = ["lop", "plan", "personvern", "reset", "api", "assets", "fonts", "startlista", "admin", "hjelp", "kontakt", "logginn", "logg-inn", "registrer", "profil", "index", "www", "app", "om", "vilkar", "login", "start", "support"];
export const ownAddress = (path) => { const m = path.match(/^\/([a-z0-9][a-z0-9-]{1,28}[a-z0-9])\/?$/i); return m && !RESERVED.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : null; };
