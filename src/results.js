import { fold, safeUrl } from "./text.js";

// Som raceKey, men skiller mellom halv og hel: Valencia Half Marathon og Valencia Marathon har hver sin resultatliste.
const resultKey = (name) => fold(name)
  .replace(/\b20\d\d\b/g, "")
  .replace(/marathon/g, "maraton").replace(/half/g, "halv")
  .replace(/[^a-z0-9]/g, "");

// Resultatlistene til et løp. fixed er arrangørens faste side, som også gjelder nye utgaver.
export const raceResults = (race, rows, today) => {
  const key = resultKey(race.name);
  const hits = rows.filter((r) => { const k = resultKey(r.name); return k.length >= 5 && key.startsWith(k) && safeUrl(r.url); });
  const longest = Math.max(0, ...hits.map((r) => resultKey(r.name).length));
  const mine = hits.filter((r) => resultKey(r.name).length === longest);
  const year = Number(race.date.slice(0, 4));
  const run = race.date <= today;
  return {
    own: (run && mine.find((r) => r.year === year)) || null,
    fixed: mine.find((r) => !r.year) || null,
    earlier: mine.filter((r) => r.year && r.year < year).sort((a, b) => b.year - a.year)
  };
};
