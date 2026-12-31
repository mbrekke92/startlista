import { supabaseUrl, supabaseAnonKey } from "./config.js";

// Det gjestene ser: løp og antall, aldri navn. Hentes helst fra vår egen kopi (api/overview.js), som svarer mye raskere enn databasen.
// index.html starter hentingen før resten av siden er lastet.
const valid = (d) => { if (!d || !Array.isArray(d.races)) throw new Error("Ikke en oversikt"); return d; };
const copy = () => fetch("/api/overview").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const direct = () => fetch(supabaseUrl + "/rest/v1/rpc/public_overview", {
  method: "POST", body: "{}",
  headers: { apikey: supabaseAnonKey, Authorization: "Bearer " + supabaseAnonKey, "Content-Type": "application/json" },
}).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

export function loadOverview() {
  const early = window.__oversikt;
  window.__oversikt = null;
  return (early || copy()).then(valid).catch(() => direct().then(valid));
}

// Fornavnet til den som sendte lenken, og om vedkommende selv skal løpe
export const loadSender = (code, race) => fetch(supabaseUrl + "/rest/v1/rpc/public_invite", {
  method: "POST", body: JSON.stringify({ p_code: code, p_race: race }),
  headers: { apikey: supabaseAnonKey, Authorization: "Bearer " + supabaseAnonKey, "Content-Type": "application/json" },
}).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.first_name ? d : null)).catch(() => null);
