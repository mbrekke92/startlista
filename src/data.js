import { supabase, fetchAll } from "./supabase.js";

// Alt den innloggede siden trenger, i ett kall (start_data i databasen). Med elleve kall samtidig tok det ofte flere sekunder.
async function together() {
  const { data: d, error } = await supabase.rpc("start_data");
  if (error || !d || !d.profile || !Array.isArray(d.races) || !Array.isArray(d.entries) || !Array.isArray(d.profiles)) return null;
  return { profile: d.profile, profiles: d.profiles, races: d.races, entries: d.entries, follows: d.follows || [], guesses: d.guesses || [], guessOptions: d.guess_options || [],
    knownRaces: d.known_races || [], popular: d.popular || [], results: d.results || [], invites: d.invites || [], nudges: d.nudges || {}, code: d.code || null };
}

// Reserve: hver tabell for seg, slik det var før
async function apart(userId) {
  const [profile, profiles, races, entries, follows, guesses, guessOptions, known, popular, results, invites] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    fetchAll(() => supabase.from("profiles").select("*").order("id")),
    fetchAll(() => supabase.from("races").select("*").order("date").order("id")),
    fetchAll(() => supabase.from("entries").select("*").order("id")),
    supabase.from("follows").select("*").eq("follower_id", userId),
    fetchAll(() => supabase.from("guesses").select("*").order("id")),
    fetchAll(() => supabase.from("guess_options").select("*").order("sort_order").order("id")),
    supabase.from("known_races").select("*").order("name"),
    supabase.rpc("popular_runners"),
    supabase.from("race_results").select("name,year,url,source"),
    supabase.rpc("my_invites"),
  ]);
  // Uten disse gir siden ikke mening. Resten kan mangle uten at noe stopper.
  if (profile.error || !profile.data || profiles.error || races.error || entries.error || follows.error) return null;
  return { profile: profile.data, profiles: profiles.data || [], races: races.data || [], entries: entries.data || [], follows: (follows.data || []).map((f) => f.following_id),
    guesses: guesses.data || [], guessOptions: guessOptions.data || [], knownRaces: known.data || [], popular: (popular.data || []).map((x) => x.profile_id),
    results: results.data || [], invites: Array.isArray(invites.data) ? invites.data : [] };
}

export const loadAll = async (userId) => (await together().catch(() => null)) || apart(userId);

// Startes så fort innloggingen er klar, mens resten av siden lastes
let early = null;
export function loadEarly(userId) { if (!early) { early = { userId, data: loadAll(userId) }; early.data.catch(() => {}); } }
export function takeEarly(userId) { const e = early; early = null; return e && e.userId === userId ? e.data : loadAll(userId); }
