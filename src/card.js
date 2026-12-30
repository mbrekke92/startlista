// Tegner delebildene på telefonen, i størrelsen Instagram bruker til story: 1080 x 1920.
// Alt under er målt i halv størrelse (540 x 960).
const W = 540, H = 960, FAMILY = "'DM Sans', sans-serif";
const WHITE = "#fff", SOFT = "rgba(255,255,255,0.8)", DIM = "rgba(255,255,255,0.6)", GREEN = "#8FE3B0", RULE = "rgba(255,255,255,0.15)";
const MONTHS = ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"];
export const PER_PAGE = 28;

const fonts = () => document.fonts ? Promise.all([300, 400, 500, 600, 700].map((w) => document.fonts.load(w + " 40px 'DM Sans'", "Å0"))).catch(() => {}) : Promise.resolve();

// Fargene man kan velge til delebildet: bunnfargen ovenfra og ned, og tre lysflater (nede, til høyre, oppe).
export const TONES = [
  { id: "gra", name: "Varm grå", base: ["#3E3A3C", "#29282C", "#1B1B1F"], glow: ["120,80,92", "92,120,150", "214,150,110"] },
  { id: "bla", name: "Blå", base: ["#3A4559", "#263042", "#1A2231"], glow: ["72,94,138", "74,120,112", "126,148,184"] },
  { id: "gronn", name: "Grønn", base: ["#31504B", "#1F3836", "#152726"], glow: ["52,110,104", "150,160,92", "112,170,150"] },
  { id: "plomme", name: "Plomme", base: ["#473B57", "#2F273F", "#1F1A2C"], glow: ["92,78,140", "150,88,120", "168,132,186"] },
  { id: "kobber", name: "Kobber", base: ["#573F3C", "#3A2B2D", "#271D21"], glow: ["120,72,84", "164,84,88", "206,144,112"] },
  { id: "sort", name: "Sort", base: ["#232326", "#161618", "#0D0D0F"], glow: ["58,60,68", "64,70,80", "96,96,104"] },
];

function sheet(id) {
  const tone = TONES.find((t) => t.id === id) || TONES[0];
  const canvas = document.createElement("canvas");
  canvas.width = W * 2; canvas.height = H * 2;
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  const base = c.createLinearGradient(W * 0.6, 0, W * 0.4, H);
  base.addColorStop(0, tone.base[0]); base.addColorStop(0.45, tone.base[1]); base.addColorStop(1, tone.base[2]);
  c.fillStyle = base; c.fillRect(0, 0, W, H);
  [[0.2, 1.08, 1, 0.46, tone.glow[0], 0.46], [1.08, 0.34, 0.9, 0.48, tone.glow[1], 0.40], [0.1, -0.06, 0.95, 0.5, tone.glow[2], 0.50]].forEach(([x, y, rx, ry, rgb, a]) => {
    c.save(); c.translate(x * W, y * H); c.scale(rx * W, ry * H);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(" + rgb + "," + a + ")"); g.addColorStop(0.68, "rgba(" + rgb + ",0)"); g.addColorStop(1, "rgba(" + rgb + ",0)");
    c.fillStyle = g; c.fillRect(-3, -3, 6, 6); c.restore();
  });
  c.textBaseline = "alphabetic";
  const a = width(c, "Hva er ditt neste løp? ", 17, 400), b = width(c, "startlista.no", 17, 700), x = (W - a - b) / 2;
  text(c, "Hva er ditt neste løp? ", x, 836, { size: 17, color: SOFT });
  text(c, "startlista.no", x + a, 836, { size: 17, weight: 700 });
  return { canvas, c };
}

function setFont(c, size, weight, spacing) {
  c.font = weight + " " + size + "px " + FAMILY;
  if ("letterSpacing" in c) c.letterSpacing = (spacing || 0) * size + "px";
}
function width(c, s, size, weight, spacing) { setFont(c, size, weight, spacing); return c.measureText(s).width; }

// Skriver én linje. Er den for lang, blir den først litt mindre, og kuttes bare hvis det ikke holder.
function text(c, s, x, y, o) {
  let size = o.size, str = String(s);
  const w = o.weight || 400, ls = o.spacing || 0;
  if (o.max) {
    while (size > o.size * (o.shrink || 0.82) && width(c, str, size, w, ls) > o.max) size -= 0.5;
    while (str.length > 3 && width(c, str, size, w, ls) > o.max) str = str.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
  }
  setFont(c, size, w, ls);
  c.fillStyle = o.color || WHITE; c.textAlign = o.align || "left";
  c.fillText(str, x, y);
}
const rule = (c, x, y, w) => { c.fillStyle = RULE; c.fillRect(x, y, w, 1); };

// rows: { date, name, sub, right }. Få løp vises stort, mange fordeles på to kolonner, og svært mange på flere bilder.
export async function drawList({ title, year, name, rows, one, many, tone }) {
  await fonts();
  const timed = rows.some((r) => r.right), per = timed ? 16 : PER_PAGE, pages = [];
  for (let i = 0; i < Math.max(rows.length, 1); i += per) pages.push(rows.slice(i, i + per));
  const longest = Math.max(...pages.map((p) => p.length));
  return pages.map((page, pi) => {
    const { canvas, c } = sheet(tone);
    text(c, title, 38, 178, { size: 62, weight: 500, spacing: -0.045, max: 464 });
    text(c, String(year), 38, 240, { size: 62, weight: 500, spacing: -0.045, color: DIM });
    if (pages.length > 1) text(c, (pi + 1) + " av " + pages.length, 500, 240, { size: 18, color: SOFT, align: "right" });
    const count = rows.length + " " + (rows.length === 1 ? one || "løp" : many || "løp");
    const cw = width(c, " · " + count, 18, 400);
    text(c, name, 40, 275, { size: 18, color: SOFT, max: 460 - cw, shrink: 0.7 });
    const nw = Math.min(width(c, name, 18, 400), 460 - cw);
    text(c, " · " + count, 40 + nw, 275, { size: 18, color: SOFT });
    const two = !timed && longest > 12, lines = two ? Math.ceil(longest / 2) : longest;
    const h = Math.min(74, Math.floor(478 / Math.max(lines, 1))), big = h > 58, colW = two ? 217 : 460;
    page.forEach((r, i) => {
      const x = 40 + (two && i >= lines ? 243 : 0), y = 304 + (i % lines) * h, mid = y + h / 2;
      const day = String(Number(r.date.slice(8))), mon = MONTHS[Number(r.date.slice(5, 7)) - 1];
      rule(c, x, y, colW);
      const rs = big ? 25 : 18, rw = r.right ? width(c, r.right, rs, 500, -0.03) + 12 : 0;
      if (big) {
        text(c, day, x + 31, mid + 5, { size: 33, weight: 300, spacing: -0.04, align: "center" });
        text(c, mon, x + 31, mid + 25, { size: 14, color: SOFT, align: "center" });
        text(c, r.name, x + 80, r.sub ? mid - 1 : mid + 8, { size: 23, weight: 600, spacing: -0.02, max: colW - 80 - rw });
        if (r.sub) text(c, r.sub, x + 80, mid + 21, { size: 15, color: SOFT, max: colW - 80 - rw });
      } else {
        const fs = two ? 14.5 : h < 34 ? 17 : 19, dw = two ? 52 : 74;
        text(c, day + ". " + mon, x, mid + fs * 0.35, { size: two ? 12.5 : 16, weight: 600, color: GREEN });
        text(c, r.name, x + dw, mid + fs * 0.35, { size: fs, weight: 600, spacing: -0.02, max: colW - dw - rw, shrink: 0.9 });
      }
      if (r.right) text(c, r.right, x + colW, mid + rs * 0.35, { size: rs, weight: 500, spacing: -0.03, color: GREEN, align: "right" });
    });
    return canvas;
  });
}

// Ett løp: nedtelling før start, sluttid etterpå. stats: [[tall, tekst], …]
export async function drawRace({ name, race, line, label, big, unit, stats, tone }) {
  await fonts();
  const { canvas, c } = sheet(tone);
  text(c, name, 40, 141, { size: 18, color: SOFT, max: 460 });
  // Løpsnavnet på inntil tre linjer, så stort det er plass til
  let size = 60, lines;
  const wrap = () => { const out = []; race.split(/\s+/).forEach((w) => { const t = out.length ? out[out.length - 1] + " " + w : w; if (out.length && width(c, t, size, 500, -0.045) <= 460) out[out.length - 1] = t; else out.push(w); }); return out; };
  do { lines = wrap(); size -= 2; } while (size > 30 && (lines.length > 3 || lines.some((l) => width(c, l, size + 2, 500, -0.045) > 460)));
  size += 2;
  lines = lines.slice(0, 4);
  lines.forEach((l, i) => text(c, l, 38, 150 + size * (0.9 + i), { size, weight: 500, spacing: -0.045, max: 464, shrink: 0.7 }));
  text(c, line, 40, 150 + size * lines.length + 34, { size: 18, color: SOFT, max: 460, shrink: 0.75 });
  if (label) text(c, label, 40, 440, { size: 17, color: SOFT });
  const bs = big.length > 7 ? 128 : big.length > 3 ? 148 : 190;
  text(c, big, 33, 460 + bs * 0.74, { size: bs, weight: 300, spacing: -0.065, max: unit ? 330 : 470, shrink: 0.6 });
  if (unit) text(c, unit, 33 + width(c, big, bs, 300, -0.065) + 20, 460 + bs * 0.74, { size: 32, weight: 500, spacing: -0.03 });
  if (stats.length) {
    rule(c, 40, 696, 460);
    stats.forEach(([n, t], i) => { const x = 40 + i * (460 / Math.max(stats.length, 2)); text(c, n, x - 1, 754, { size: 42, weight: 300, spacing: -0.045, max: 214 }); text(c, t, x, 782, { size: 16, color: SOFT }); });
  }
  return canvas;
}

export const toFile = (canvas, name) => new Promise((done, fail) => canvas.toBlob((b) => b ? done(new File([b], name, { type: "image/png" })) : fail(new Error("Kunne ikke lage bildet")), "image/png"));
