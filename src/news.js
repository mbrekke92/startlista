// «Nytt siden sist»: det viktigste som har skjedd siden forrige besøk.
// Rekkefølge: det de du følger har gjort (nyeste først), nye på løpene dine, nye løpere fra fylket ditt.
// Private kontoer er aldri med, for databasen sender ikke løpene deres.
const isTime = (result) => /^\d+(:\d{2}){1,2}$/.test((result || "").trim());

export function buildNews({ userId, city, lastSeen, today, profiles, races, entries, follows, invited = [], max = 3 }) {
  const since = new Date(lastSeen);
  const isNew = (at) => !!at && new Date(at) > since;
  const race = new Map(races.map((r) => [r.id, r]));
  const person = new Map(profiles.filter((p) => !p.is_private && p.id !== userId).map((p) => [p.id, p]));
  const name = (id) => (person.get(id).first_name + " " + person.get(id).last_name).trim();
  const followed = entries.filter((e) => follows.includes(e.user_id) && person.has(e.user_id) && race.has(e.race_id));
  const own = [];

  // Ferske sluttider
  followed.filter((e) => isNew(e.result_at) && isTime(e.result)).forEach((e) => {
    own.push({ at: e.result_at, who: e.user_id, race: e.race_id, parts: [[name(e.user_id), 1], [" løp "], [race.get(e.race_id).name.trim(), 1], [" på " + e.result.trim()]] });
  });

  // De jeg foreslo et løp for, og som ble med
  const yes = entries.filter((e) => isNew(e.created_at) && person.has(e.user_id) && race.has(e.race_id) && race.get(e.race_id).date >= today
    && invited.some((i) => i.to_user === e.user_id && i.race_id === e.race_id && new Date(i.created_at) < new Date(e.created_at)));
  yes.forEach((e) => own.push({ at: e.created_at, who: e.user_id, race: e.race_id, parts: [[name(e.user_id), 1], [" blir med på "], [race.get(e.race_id).name.trim(), 1]] }));

  // Nye planer. Har én person lagt til flere løp, blir det én linje. Har flere lagt til samme løp, også.
  const joined = followed.filter((e) => !yes.includes(e) && isNew(e.created_at) && race.get(e.race_id).date >= today);
  const byPerson = new Map();
  joined.forEach((e) => byPerson.set(e.user_id, [...(byPerson.get(e.user_id) || []), e]));
  const byRace = new Map();
  byPerson.forEach((list, who) => {
    if (list.length === 1) { byRace.set(list[0].race_id, [...(byRace.get(list[0].race_id) || []), list[0]]); return; }
    const sorted = list.slice().sort((a, b) => race.get(a.race_id).date.localeCompare(race.get(b.race_id).date));
    const rest = list.length - 1;
    own.push({ at: list.map((e) => e.created_at).sort().pop(), who, profile: who, parts: [[name(who), 1], [" skal løpe "], [race.get(sorted[0].race_id).name.trim(), 1], [" og " + rest + (rest === 1 ? " løp til" : " andre løp")]] });
  });
  byRace.forEach((list, id) => {
    const rest = list.length - 1;
    own.push({ at: list.map((e) => e.created_at).sort().pop(), who: list[0].user_id, race: id, parts: [[name(list[0].user_id), 1], ...(rest === 1 ? [[" og "], [name(list[1].user_id), 1]] : rest > 1 ? [[" og " + rest + " andre du følger"]] : []), [" skal løpe "], [race.get(id).name.trim(), 1]] });
  });
  own.sort((a, b) => new Date(b.at) - new Date(a.at));

  // Andre som er nye på dine løp
  const mine = entries.filter((e) => e.user_id === userId && race.has(e.race_id) && race.get(e.race_id).date >= today).map((e) => e.race_id);
  const counts = mine.map((id) => ({ id, n: entries.filter((e) => e.race_id === id && person.has(e.user_id) && !follows.includes(e.user_id) && isNew(e.created_at)).length }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
    .map((x) => ({ count: x.n, race: x.id, parts: [[(x.n === 1 ? "Ny løper" : "Nye løpere") + " på "], [race.get(x.id).name.trim(), 1]] }));

  const n = [...person.values()].filter((p) => p.city && p.city === city && isNew(p.created_at)).length;
  const local = n ? [{ count: n, city, parts: [[(n === 1 ? "Ny løper" : "Nye løpere") + " fra "], [city, 1]] }] : [];

  return [...own, ...counts, ...local].slice(0, max);
}
