// Felles tekst- og lenkehjelpere.

// Skrives med liten bokstav når de står inne i et navn: "Romeriksåsen på langs"
const SMALL = ["i", "på", "og", "til", "for", "av", "ved", "de", "la", "of", "the", "by"];

// "oslo maraton" -> "Oslo Maraton". Beholder TCS, NN, EcoTrail o.l. med mindre alt er skrevet med store bokstaver.
export const capitalize = (str) => {
  const clean = (str || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const letters = clean.replace(/[^\p{L}]/gu, "");
  const allCaps = letters.length > 4 && letters === letters.toUpperCase();
  return clean.split(" ").map((word, i) => {
    if (/^\d+([.,]\d+)?km$/i.test(word)) return word.slice(0, -2) + " km";
    if (/^km$/i.test(word)) return "km";
    if (i > 0 && SMALL.includes(word.toLowerCase())) return word.toLowerCase();
    return word.split("-").map((part) => {
      if (!part) return part;
      const rest = part.slice(1);
      const keep = !allCaps && rest !== rest.toLowerCase();
      const at = part.search(/\p{L}/u);
      if (at > 0 && !/^\d/.test(part)) return part.slice(0, at) + part.charAt(at).toUpperCase() + (keep ? part.slice(at + 1) : part.slice(at + 1).toLowerCase());
      return part.charAt(0).toUpperCase() + (keep ? rest : rest.toLowerCase());
    }).join("-");
  }).join(" ");
};

// Navn på personer: "anne-marie BERG" -> "Anne-Marie Berg", men "McDonald" beholdes.
export const capitalizeName = (str) => (str || "").trim().replace(/\s+/g, " ").split(" ").map((word, i) =>
  i > 0 && ["van", "von", "der", "den", "de", "af", "av", "la"].includes(word) ? word : word.split("-").map((part) => {
    if (!part) return part;
    const shouting = part.length > 1 && part === part.toUpperCase();
    return part.charAt(0).toUpperCase() + (shouting ? part.slice(1).toLowerCase() : part.slice(1));
  }).join("-")
).join(" ");

// Gjør søk tolerant: "bjorn" finner "Bjørn", "andre" finner "André".
export const fold = (str) => (str || "").toLowerCase()
  .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

// Norsk og engelsk skrivemåte skal gi samme treff: «valencia maraton» finner Valencia Marathon.
const norwegian = (s) => s.replace(/marathon/g, "maraton").replace(/(half|halv)[\s-]*maraton/g, "halvmaraton");
const english = (s) => norwegian(s).replace(/halvmaraton/g, "half marathon").replace(/maraton/g, "marathon");

// Alle ordene i søket må finnes, i vilkårlig rekkefølge: "berg anne" finner "Anne Berg".
export const matchesAll = (query, target) => {
  const t = fold(target), q = fold(query);
  const all = [t, norwegian(t), english(t)].join(" ");
  const found = (words) => words.length > 0 && words.every((w) => all.includes(w));
  return found(q.split(/\s+/).filter(Boolean)) || found(norwegian(q).split(/\s+/).filter(Boolean));
};

// Slipper bare gjennom vanlige nettadresser, aldri javascript:-lenker o.l.
export const safeUrl = (value) => {
  const raw = (value || "").trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : "https://" + raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.username) return null;
    return url.href;
  } catch { return null; }
};

// Nøkkel for å kjenne igjen samme løp på tvers av skrivemåter, årstall og distanser.
export const raceKey = (name) => fold(name)
  .replace(/\b20\d\d\b/g, "")
  .replace(/marathon/g, "maraton").replace(/(halv|half)\s?maraton/g, "maraton")
  .replace(/[^a-z0-9]/g, "");

export const findKnownRace = (race, knownRaces) => {
  if (!race) return null;
  if (race.country && !["norge", "noreg", "norway"].includes(fold(race.country))) return null;
  const key = raceKey(race.name);
  if (key.length < 5) return null;
  const withPlace = raceKey(race.name + " " + (race.location || ""));
  let best = null;
  knownRaces.forEach((k) => {
    const kk = raceKey(k.name);
    if (kk.length < 5) return;
    if (key === kk || withPlace === kk || key.startsWith(kk)) {
      if (!best || kk.length > raceKey(best.name).length) best = k;
    }
  });
  return best;
};
