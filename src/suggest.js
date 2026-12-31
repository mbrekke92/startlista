import { fold } from "./text.js";
import { distanceKm, findDistance } from "./groups.js";

// Forslag til løp. Bygger på det du selv har løpt, det de du følger løper, og hva som var populært forrige gang.
// Et løp foreslås bare når det finnes en god grunn. Én ukjent påmeldt er ikke nok.
const DAY = 86400000;
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const LAST_MIN = 8; // så mange må ha hatt løpet på lista forrige gang før det regnes som populært

export function suggestRaces({ userId, city, today, races, entries, profiles, follows, categoryOf, sameGoal, max = 5 }) {
  const byId = new Map(races.map((r) => [r.id, r]));
  const person = new Map(profiles.map((p) => [p.id, p]));
  const inRace = new Map();
  entries.forEach((e) => { if (!byId.has(e.race_id)) return; if (!inRace.has(e.race_id)) inRace.set(e.race_id, []); inRace.get(e.race_id).push(e.user_id); });
  const runners = (r) => inRace.get(r.id) || [];
  const key = new Map(races.map((r) => [r.id, sameName(r.name)]));

  const mine = races.filter((r) => runners(r).includes(userId));
  const ahead = mine.filter((r) => r.date >= today);
  const places = new Set(mine.map((r) => fold(r.location || "").trim()));
  const isMarathon = (r) => categoryOf(r.distance) === "maraton";
  // Hvor stor del av løpene dine som har denne distansen
  const share = (r) => { const c = categoryOf(r.distance); return c && mine.length ? mine.filter((m) => categoryOf(m.distance) === c).length / mine.length : 0; };

  const clashes = (r) => ahead.some((m) => {
    const gap = days(m.date, r.date); // dager fra ditt løp til dette
    if (Math.abs(gap) <= 1) return true;
    if (key.get(m.id) === key.get(r.id) && Math.abs(gap) < 60) return true;
    if (isMarathon(m) && isMarathon(r)) return Math.abs(gap) <= 28;
    return isMarathon(m) && gap > 0 && gap < 10;
  });

  const list = races.filter((r) => r.date >= today && !runners(r).includes(userId) && !clashes(r)).map((race) => {
    const before = races.filter((r) => r.date < today && key.get(r.id) === key.get(race.id) && days(r.date, race.date) > 180 && days(r.date, race.date) < 550);
    const last = before.filter((r) => r.distance === race.distance).sort((a, b) => runners(b).length - runners(a).length)[0];
    const year = (last || before[0] || { date: "" }).date.slice(0, 4);
    const now = runners(race).filter((id) => person.has(id));
    const then = last ? runners(last).filter((id) => person.has(id)) : [];
    const friends = now.filter((id) => follows.includes(id));
    const friendsThen = then.filter((id) => follows.includes(id));
    const near = now.filter((id) => city && person.get(id).city === city);
    const nearThen = then.filter((id) => id !== userId && city && person.get(id).city === city);
    const ownLast = then.includes(userId);
    const ownOther = !ownLast && before.some((r) => runners(r).includes(userId));
    const goals = sameGoal(race);

    const reason = friends.length ? { type: "friends", ids: friends }
      : ownLast || ownOther ? { type: "own", year }
      : friendsThen.length ? { type: "friendsThen", ids: friendsThen, year }
      : near.length >= 2 ? { type: "near", count: near.length }
      : goals ? { type: "goal", count: goals }
      : then.length >= LAST_MIN ? { type: "popular", count: then.length, year }
      : now.length >= 3 ? { type: "now", count: now.length } : null;
    if (!reason) return null;

    const wait = days(today, race.date);
    const score = Math.min(friends.length, 4) * 5 + (ownLast ? 6 : ownOther ? 3 : 0) + Math.min(friendsThen.length, 5) * 1.5
      + Math.min(near.length, 3) * 2 + Math.min(nearThen.length, 5) * 0.4 + Math.min(goals, 3) * 2
      + Math.min(now.length, 10) * 0.3 + Math.min(then.length, 40) * 0.05
      + share(race) * 4 + (places.has(fold(race.location || "").trim()) ? 1 : 0)
      + (wait < 14 ? -1 : wait <= 180 ? 1.5 : 0);
    return { race, reason, score, total: now.length };
  }).filter(Boolean).sort((a, b) => b.score - a.score || a.race.date.localeCompare(b.race.date));

  // Én distanse per løp: den som passer best
  const seen = new Set();
  return list.filter((x) => { const k = key.get(x.race.id) + x.race.date.slice(0, 7); return !seen.has(k) && seen.add(k); }).slice(0, max);
}

// Løpene du hadde på lista sist, som nå har fått ny dato. Her skilles halvmaraton og maraton i navnet:
// Copenhagen Half Marathon er ikke Copenhagen Marathon.
export const sameName = (name) => fold(name).replace(/\b20\d\d\b/g, "").replace(/marathon/g, "maraton").replace(/half/g, "halv").replace(/[^a-z0-9]/g, "");

export function racesAgain({ userId, today, races, entries, groupOf, hidden = [] }) {
  const byId = new Map(races.map((r) => [r.id, r]));
  const mine = entries.filter((e) => e.user_id === userId && byId.has(e.race_id)).map((e) => byId.get(e.race_id));
  const mineIds = new Set(mine.map((r) => r.id));
  const ahead = new Map();
  races.forEach((r) => {
    if (r.date < today) return;
    const k = sameName(r.name), g = groupOf(r);
    if (!ahead.has(k)) ahead.set(k, []);
    if (!ahead.get(k).includes(g)) ahead.get(k).push(g);
  });
  const found = new Map();
  mine.filter((r) => r.date < today).sort((a, b) => b.date.localeCompare(a.date)).forEach((old) => {
    const next = (ahead.get(sameName(old.name)) || []).filter((g) => { const gap = days(old.date, g.main.date); return gap > 180 && gap < 550; })
      .sort((a, b) => a.main.date.localeCompare(b.main.date))[0];
    if (!next || found.has(next.id) || hidden.includes(next.id) || next.ids.some((id) => mineIds.has(id))) return;
    // Samme distanse som sist. Finnes den ikke lenger, brukes den som ligger nærmest.
    const km = distanceKm(old.distance), off = (d) => { const x = distanceKm(d.label); return km && x ? Math.abs(x - km) : 999; };
    const dist = findDistance(next, old.distance) || next.distances.slice().sort((a, b) => off(a) - off(b))[0];
    found.set(next.id, { id: next.id, race: dist.race, year: old.date.slice(0, 4) });
  });
  return [...found.values()].sort((a, b) => a.race.date.localeCompare(b.race.date));
}
