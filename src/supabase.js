import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://razcbbvvmtyedfgciogc.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhemNiYnZ2bXR5ZWRmZ2Npb2djIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjM3NzYsImV4cCI6MjA5MDEzOTc3Nn0.x0uu3O8pwNAb4k8CrQb3rRWMGTjn8XAQ9nF9YfHTR6o'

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
let latest = null; // nøkkelen vi sist fikk, så forespørsler som kommer etter, ikke fornyer en gang til
const patientFetch = async (url, options) => {
  const res = await fetch(url, options);
  if (res.status !== 401 || !String(url).startsWith(supabaseUrl + "/rest/")) return res;
  const headers = new Headers(options && options.headers), used = (headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!used || used === supabaseAnonKey) return res;
  const token = latest && latest !== used ? latest : await renew();
  if (!token || token === used) return res;
  latest = token;
  headers.set("Authorization", "Bearer " + token);
  return fetch(url, { ...options, headers });
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: patientFetch } })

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
