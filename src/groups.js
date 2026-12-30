import { raceKey, fold } from "./text.js";

// Ett løp på lista kan ha flere distanser. I databasen er hver distanse én rad. Her samles de til ett løp.
export const distanceKm = (dist) => {
  const d = (dist || "").toLowerCase().replace(/(\d)\s(?=\d{3}\b)/g, "$1").replace(",", ".").trim();
  if (d === "halvmaraton") return 21.0975;
  if (d === "maraton") return 42.195;
  const m = d.match(/^(\d+(?:\.\d+)?)\s*(km|m)$/);
  return m ? Number(m[1]) / (m[2] === "m" ? 1000 : 1) : null;
};
const plain = (d) => { const km = distanceKm(d); return km ? "km" + Math.round(km * 100) : fold(d || "").replace(/\s/g, ""); };

// Samme navn, dato og sted er samme løp. Stedet kan stå i navnet: «Winterrun Oslo» og «Winter Run 2027» i Oslo.
const groupKey = (r) => {
  const place = raceKey((r.location || "").split(/[,/]/)[0]), name = raceKey(r.name), short = place ? name.replace(place, "") : name;
  return [r.date, place, short.length >= 7 ? short : name].join("|");
};

function build(races) {
  const map = new Map(), byId = new Map();
  races.forEach((r) => { const k = groupKey(r); if (!map.has(k)) map.set(k, []); map.get(k).push(r); });
  map.forEach((list) => {
    const main = list.slice().sort((a, b) => !!a.user_created - !!b.user_created || (distanceKm(b.distance) || 0) - (distanceKm(a.distance) || 0) || a.id - b.id)[0];
    const distances = [];
    list.slice().sort((a, b) => a.id - b.id).forEach((r) => {
      const same = distances.find((d) => plain(d.label) === plain(r.distance));
      if (same) same.ids.push(r.id); else distances.push({ label: r.distance, race: r, ids: [r.id] });
    });
    distances.sort((a, b) => (distanceKm(a.label) || 999) - (distanceKm(b.label) || 999));
    const group = { id: main.id, main, ids: list.map((r) => r.id), races: list, distances };
    list.forEach((r) => byId.set(r.id, group));
  });
  return byId;
}
let last = { races: null, byId: null };
export const raceGroups = (races) => { if (last.races !== races) last = { races, byId: build(races) }; return last.byId; };

// «10 km og halvmaraton», eller «5 km til maraton» når det er flere
export const distanceText = (group) => {
  const l = group.distances.map((d) => d.label), low = (s) => /^[A-ZÆØÅ][a-zæøå]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  return l.length < 2 ? l[0] || "" : l[0] + (l.length === 2 ? " og " : " til ") + low(l[l.length - 1]);
};
export const findDistance = (group, dist) => group.distances.find((d) => plain(d.label) === plain(dist));

// Det folk skriver selv: «15km», «21,1 km» og «42 km» blir til det vi bruker ellers. null når det ikke er en distanse.
export const cleanDistance = (value) => {
  const v = (value || "").trim().toLowerCase().replace(/(\d)\s(?=\d{3}\b)/g, "$1").replace(/kilometer|k\b/, "km").replace(/meter/, "m");
  if (/^(halv|halvmaraton|half marathon|halvmarathon)$/.test(v)) return "Halvmaraton";
  if (/^(maraton|marathon|helmaraton)$/.test(v)) return "Maraton";
  const m = v.match(/^(\d{1,5}(?:[.,]\d{1,3})?)\s*(km|m)?$/);
  if (!m) return null;
  const n = Number(m[1].replace(",", ".")), unit = m[2] || (n >= 400 ? "m" : "km"), km = unit === "m" ? n / 1000 : n;
  if (!(km > 0) || km > 1000) return null;
  if (km >= 21 && km <= 21.1) return "Halvmaraton";
  if (km >= 42 && km <= 42.2) return "Maraton";
  return (unit === "m" && n >= 10000 ? m[1].replace(/(\d{3})$/, " $1") : m[1].replace(".", ",")) + " " + unit;
};

// Til gjestesiden: ett løp per rad, med alle distansene lagt sammen
export const openGroups = (races) => {
  const byId = raceGroups(races), seen = new Set();
  return races.map((r) => byId.get(r.id)).filter((g) => !seen.has(g.id) && seen.add(g.id)).map((g) => {
    const before = g.races.filter((r) => r.last_runners), sum = (l, k) => l.reduce((n, r) => n + (r[k] || 0), 0);
    return { ...g.main, ids: g.ids, distance: distanceText(g), terms: g.distances.map((d) => d.label).join(" "), website: (g.races.find((r) => r.website) || {}).website || null, runners: sum(g.races, "runners"), last_runners: sum(before, "last_runners") || null, last_year: before.length ? before[0].last_year : null };
  });
};
