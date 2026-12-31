import { AuthClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'
import { supabaseUrl, supabaseAnonKey, storageKey } from './config.js'

// Går klokka på enheten feil, tror nettleseren at en utløpt innlogging fortsatt gjelder, og alt blir avvist (401).
// Da fornyes innloggingen én gang, og det samme prøves på nytt.
let renewing = null;
const renew = () => {
  renewing = renewing || supabase.auth.refreshSession().then(async ({ data, error }) => {
    if (data.session) return data.session.access_token;
    // Innloggingen gjelder ikke lenger: logg ut her, så man får logge inn på nytt i stedet for en feilmelding
    if (error && error.status >= 400 && error.status < 500 && error.status !== 429) await supabase.auth.signOut({ scope: "local" });
    return null;
  }).catch(() => null).finally(() => { renewing = null; });
  return renewing;
};
let recover = async () => null;
export const onLostLogin = (fn) => { recover = fn; }; // settes av session.js
let latest = null; // nøkkelen vi sist fikk, så forespørsler som kommer etter, ikke fornyer en gang til
const patientFetch = async (url, options) => {
  const res = await fetch(url, options);
  if (res.status !== 401 || !String(url).startsWith(supabaseUrl + "/rest/")) return res;
  const headers = new Headers(options && options.headers), used = (headers.get("Authorization") || "").replace(/^Bearer /, "");
  // Sendt uten innlogging: hent den fram igjen fra informasjonskapselen, hvis man egentlig er innlogget
  const guest = !used || used === supabaseAnonKey;
  const token = guest ? await recover().catch(() => null) : latest && latest !== used ? latest : await renew();
  if (!token || token === used) return res;
  latest = token;
  headers.set("Authorization", "Bearer " + token);
  return fetch(url, { ...options, headers });
};

// Noen nettlesere mister det siden har lagret mens den er åpen (sett i Edge på iPhone). Da så man innlogget ut,
// men alt ble avvist. Derfor beholdes innloggingen også i minnet så lenge siden er åpen.
const kept = new Map();
const storage = {
  getItem(key) {
    let value = null;
    try { value = window.localStorage.getItem(key); } catch { /* sperret: bruk minnet */ }
    if (value) { kept.set(key, value); return value; }
    return kept.has(key) ? kept.get(key) : null;
  },
  setItem(key, value) { kept.set(key, value); try { window.localStorage.setItem(key, value); } catch { /* bare i minnet */ } },
  removeItem(key) { kept.delete(key); try { window.localStorage.removeItem(key); } catch { /* bare i minnet */ } },
};

// Bare innlogging og database. Hele supabase-js har også fillagring og sanntid, som siden ikke bruker, og som gjorde den tregere å laste.
const auth = new AuthClient({
  url: supabaseUrl + '/auth/v1', headers: { Authorization: 'Bearer ' + supabaseAnonKey, apikey: supabaseAnonKey },
  storageKey, storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: 'implicit', fetch: patientFetch,
})
let writes = 0 // endringer brukeren har gjort siden siden ble åpnet
export const writeCount = () => writes
const signedFetch = async (url, options) => {
  if (options && options.method && !['GET', 'HEAD'].includes(options.method) && !/\/rpc\/(start_data|popular_runners|my_invites|my_code|invite_sender|public_)/.test(String(url))) writes++
  const { data } = await auth.getSession()
  const headers = new Headers(options && options.headers)
  headers.set('apikey', supabaseAnonKey)
  headers.set('Authorization', 'Bearer ' + (data.session ? data.session.access_token : supabaseAnonKey))
  return patientFetch(url, { ...options, headers })
}
const rest = new PostgrestClient(supabaseUrl + '/rest/v1', { schema: 'public', fetch: signedFetch })
export const supabase = { auth, from: (table) => rest.from(table), rpc: (...args) => rest.rpc(...args) }
supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") kept.clear(); }) // også når man logger ut i en annen fane

// Databasen gir høyst 1000 rader om gangen. Uten dette ville løpere forsvinne fra listene når det blir mange.
export async function fetchAll(query) {
  const size = 1000;
  let rows = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await query().range(from, from + size - 1);
    if (error) return { data: null, error };
    rows = rows.concat(data || []);
    if (!data || data.length < size) return { data: rows, error: null };
  }
}
