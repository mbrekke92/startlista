// Lenker til ett bestemt løp: startlista.no/lop/123
export const racePath = (id) => "/lop/" + id;
export const raceUrl = (id) => "https://www.startlista.no" + racePath(id);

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
    if (id) { localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() })); return id; }
    const saved = readSaved();
    if (saved) return saved.id;
  } catch { /* privat modus o.l. */ }
  return id;
}
export function clearSharedRace() { try { localStorage.removeItem(KEY); } catch { /* ingenting å rydde */ } }

// Løpet en venn har tipset om, til forskjell fra et løp gjesten selv trykket på
export function invitedRace() {
  const id = sharedRace();
  try { const saved = readSaved(); if (saved && saved.own) return null; } catch { /* privat modus */ }
  return id;
}

// Gjesten lager konto fra et bestemt løp: åpne det når kontoen er klar
export function rememberRace(id) {
  try { localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now(), own: true })); } catch { /* går fint uten */ }
}

// Deler med telefonens delemeny, eller kopierer der den ikke finnes. Svarer true når teksten ble kopiert.
export async function shareLink(text, url) {
  if (navigator.share) { try { await navigator.share({ title: "startlista", text, url }); } catch { /* avbrutt */ } return false; }
  try { await navigator.clipboard.writeText(text + " " + url); return true; } catch { return false; }
}
