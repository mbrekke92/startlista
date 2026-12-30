import { supabase, onLostLogin } from "./supabase.js";

// Husker innloggingen også når nettleseren har slettet den lokale kopien. Se api/session.js.
const call = (method, body) => fetch("/api/session", {
  method, credentials: "same-origin", keepalive: method !== "GET",
  headers: { "x-startlista": "1", ...(body ? { "Content-Type": "application/json" } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

let lastSaved = null;
export function rememberSession(event, session) {
  if (session && session.refresh_token) {
    if (session.refresh_token === lastSaved) return;
    lastSaved = session.refresh_token;
    call("POST", { refresh_token: session.refresh_token }).catch(() => { lastSaved = null; });
  } else if (event === "SIGNED_OUT") {
    lastSaved = null;
    call("DELETE").catch(() => {});
  }
}

const restore = async () => {
  if (!/(^|; )sl_known=1/.test(document.cookie)) return null;
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 6000));
  const tokens = await Promise.race([call("GET").then((r) => (r.ok ? r.json() : null)).catch(() => null), timeout]);
  if (!tokens || !tokens.access_token) return null;
  const { data } = await supabase.auth.setSession(tokens);
  return data.session;
};

let pending = null; // hentes bare én gang per sidelasting
export async function loadSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  pending = pending || restore().catch(() => null);
  return pending;
}

// Blir noe avvist fordi innloggingen er borte, hentes den fram igjen og det samme prøves på nytt
let recovering = null;
onLostLogin(() => {
  recovering = recovering || restore().then((s) => (s ? s.access_token : null)).finally(() => { recovering = null; });
  return recovering;
});
