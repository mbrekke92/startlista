import { sameName } from "./suggest.js";

// Bestemmer hva brukeren blir spurt om på forsiden, og hvor ofte. Målet er å hjelpe folk i gang uten å mase:
// høyst én ting per besøk, og normalt minst tre uker mellom hver.
export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const WAIT = 21;      // dager mellom hver påminnelse
const LONG_WAIT = 60; // når de to siste ble lukket
const HOME_WAIT = 90; // dager til hjemskjermen nevnes igjen
const RESULT_DAYS = 45;

const NEIGHBOURS = {
  "Agder": ["Telemark", "Rogaland"], "Akershus": ["Oslo", "Buskerud", "Innlandet", "Østfold"], "Buskerud": ["Akershus", "Oslo", "Vestfold", "Telemark", "Innlandet", "Vestland"],
  "Finnmark": ["Troms"], "Innlandet": ["Akershus", "Buskerud", "Trøndelag", "Møre og Romsdal", "Vestland"], "Møre og Romsdal": ["Trøndelag", "Innlandet", "Vestland"],
  "Nordland": ["Trøndelag", "Troms"], "Oslo": ["Akershus", "Buskerud"], "Rogaland": ["Agder", "Vestland", "Telemark"], "Telemark": ["Buskerud", "Vestfold", "Agder", "Rogaland", "Vestland"],
  "Troms": ["Nordland", "Finnmark"], "Trøndelag": ["Nordland", "Møre og Romsdal", "Innlandet"], "Vestfold": ["Buskerud", "Telemark"],
  "Vestland": ["Rogaland", "Møre og Romsdal", "Innlandet", "Buskerud", "Telemark"], "Østfold": ["Akershus"],
};

// Neste utgave av hvert løp, etter navn
function nextByName({ today, races, groupOf }) {
  const next = new Map();
  races.forEach((r) => {
    if (r.date < today) return;
    const k = sameName(r.name), had = next.get(k);
    if (!had || r.date < had.main.date) next.set(k, groupOf(r));
  });
  return next;
}
const norwegian = (r) => !r.country || /^(norge|norway)$/i.test(r.country.trim());

// Teller hvor mange ulike løpere som har hatt hvert løp, og gir den kommende utgaven av dem jeg ikke har
function popular({ userId, today, races, entries, groupOf, who, skip = [], since, onlyNorway, min, max }) {
  const byId = new Map(races.map((r) => [r.id, r]));
  const mine = new Set(entries.filter((e) => e.user_id === userId && byId.has(e.race_id) && byId.get(e.race_id).date >= today).map((e) => sameName(byId.get(e.race_id).name)));
  const count = new Map();
  entries.forEach((e) => {
    const r = byId.get(e.race_id);
    if (!r || e.user_id === userId || !who.has(e.user_id) || (since && days(r.date, today) > since)) return;
    const k = sameName(r.name);
    if (!count.has(k)) count.set(k, new Set());
    count.get(k).add(e.user_id);
  });
  const next = nextByName({ today, races, groupOf });
  return [...count.entries()].map(([k, set]) => ({ k, count: set.size, group: next.get(k) }))
    .filter((x) => x.group && x.count >= min && !mine.has(x.k) && !skip.includes(x.k) && (!onlyNorway || norwegian(x.group.main)))
    .sort((a, b) => b.count - a.count || a.group.main.date.localeCompare(b.group.main.date)).slice(0, max)
    .map((x) => ({ race: x.group.main, group: x.group, count: x.count }));
}

// «De som løper Drammen10K, løper også …»
export function alsoRun({ name, userId, today, races, entries, groupOf, max = 3 }) {
  const key = sameName(name), ids = new Set(races.filter((r) => sameName(r.name) === key).map((r) => r.id));
  const who = new Set(entries.filter((e) => ids.has(e.race_id) && e.user_id !== userId).map((e) => e.user_id));
  return who.size < 3 ? [] : popular({ userId, today, races, entries, groupOf, who, skip: [key], min: 3, max });
}

// Løp mange fra eget fylke og nabofylkene har hatt på lista det siste halvannet året
export function popularNear({ city, userId, today, races, entries, profiles, groupOf, max = 3 }) {
  // Uten fylke: det som er populært i hele landet
  const area = city ? [city, ...(NEIGHBOURS[city] || [])] : null;
  const who = new Set(profiles.filter((p) => !p.is_private && (!area || area.includes(p.city))).map((p) => p.id));
  return popular({ userId, today, races, entries, groupOf, who, since: 550, onlyNorway: true, min: 3, max });
}

// «Skal dere løpe igjen?»: folk jeg kjenner som sto på samme løp sist, og som ikke er med på det nye ennå.
// Kjenner betyr at jeg følger dem, eller at vi har stått på minst to av de samme løpene.
export function runTogetherAgain({ userId, today, races, entries, profiles, follows, invites, groupOf }) {
  const byId = new Map(races.map((r) => [r.id, r])), person = new Map(profiles.map((p) => [p.id, p]));
  const inGroup = new Map(); // løp → alle som sto på det, uansett distanse
  entries.forEach((e) => { const r = byId.get(e.race_id); if (!r) return; const g = groupOf(r).id; if (!inGroup.has(g)) inGroup.set(g, new Set()); inGroup.get(g).add(e.user_id); });
  const past = [...new Set(entries.filter((e) => e.user_id === userId && byId.has(e.race_id) && byId.get(e.race_id).date < today).map((e) => groupOf(byId.get(e.race_id))))];
  const shared = new Map();
  past.forEach((g) => inGroup.get(g.id).forEach((id) => { if (id !== userId) shared.set(id, (shared.get(id) || 0) + 1); }));
  const next = nextByName({ today, races, groupOf });
  return past.map((old) => {
    const g = next.get(sameName(old.main.name)), gap = g ? days(old.main.date, g.main.date) : 0;
    if (!g || gap < 180 || gap > 550) return null;
    const now = inGroup.get(g.id) || new Set();
    const people = [...inGroup.get(old.id)].filter((id) => id !== userId && !now.has(id) && person.has(id) && !person.get(id).is_private
      && (follows.includes(id) || shared.get(id) >= 2) && !invites.some((i) => i.from_user === userId && i.to_user === id && g.ids.includes(i.race_id)))
      .sort((a, b) => follows.includes(b) - follows.includes(a) || shared.get(b) - shared.get(a)).slice(0, 3);
    if (!people.length) return null;
    const mine = entries.find((e) => e.user_id === userId && g.ids.includes(e.race_id));
    const before = entries.find((e) => e.user_id === userId && old.ids.includes(e.race_id));
    return { group: g, people, year: old.main.date.slice(0, 4), going: !!mine, race: mine ? byId.get(mine.race_id) : null, distance: before ? byId.get(before.race_id).distance : null };
  }).filter(Boolean).sort((a, b) => b.people.length - a.people.length || a.group.main.date.localeCompare(b.group.main.date))[0] || null;
}

// Løp jeg har gjennomført, men ikke skrevet tid på
export function missingResult({ userId, today, races, entries, seen, skip }) {
  const byId = new Map(races.map((r) => [r.id, r]));
  return entries.filter((e) => e.user_id === userId && !e.result && byId.has(e.race_id) && !(seen.result || []).includes(e.id))
    .map((e) => ({ entry: e, race: byId.get(e.race_id) }))
    .filter((x) => x.race.date < today && days(x.race.date, today) <= RESULT_DAYS && !skip(x.race))
    .sort((a, b) => b.race.date.localeCompare(a.race.date))[0] || null;
}

// ahead: mine kommende løp etter dato. sent: har jeg noen gang foreslått et løp for noen?
export function pickNudge({ seen, today, ahead, sent, again, near }) {
  const since = (d) => (d ? days(d, today) : Infinity);
  const still = seen.open && seen.last === today; // samme besøk, siden er bare lastet på nytt
  if (ahead.length && !sent && (!seen.second || (still && seen.lastKind === "who")) && (!seen.first || since(seen.first) >= 1)) return { kind: "who", race: ahead[0] };
  if (!still && since(seen.last) < ((seen.skips || 0) >= 2 ? LONG_WAIT : WAIT)) return null;
  if (again) return { kind: "again", ...again };
  const soon = ahead.find((r) => { const n = days(today, r.date); return (n >= 90 && n <= 100) || (n >= 21 && n <= 30); });
  if (soon) return { kind: "soon", race: soon, days: days(today, soon.date) };
  if (ahead.length && near.length >= 2 && (still || seen.lastKind !== "near")) return { kind: "near", races: near };
  return null;
}
// Det som huskes når en påminnelse vises. Ble den forrige verken brukt eller lukket, teller det som lukket.
export const shown = (seen, today, kind) => ({
  last: today, lastKind: kind, open: true,
  ...(kind === "who" ? { first: seen.first || today, second: today } : {}),
  ...(seen.open && seen.last !== today ? { skips: (seen.skips || 0) + 1 } : {}),
});
export const answered = (seen, yes) => ({ open: false, skips: yes ? 0 : (seen.skips || 0) + 1 });
export const askHome = (seen, today) => (seen.visits || 0) >= 2 && !seen.homeDone && (!seen.home || days(seen.home, today) >= HOME_WAIT);
