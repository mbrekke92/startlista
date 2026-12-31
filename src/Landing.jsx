import { useState, useEffect, useRef } from "react";
import { loadOverview, loadSender } from "./overview.js";
import { matchesAll, safeUrl } from "./text.js";
import { openGroups } from "./groups.js";
import { invitedRace, rememberRace, raceUrl, shareLink, sharedBy } from "./link.js";
import { Backdrop, FONT, ACCENT, T1, T2, T3, LINE, EDGE, glass, input, primary, secondary, eyebrow, bigNumber, OutArrow, TypeChips, RACE_TYPES } from "./theme.jsx";

// Eksempelkort som viser hvordan startlista ser ut innlogget. Navnene er oppdiktet.
const RUNNERS = [["KL", "#4C7A6C", "Kristine Larsen", "3:30:00"], ["TH", "#4A6186", "Thomas Haugen", "3:15:00"], ["SN", "#437380", "Sara Nordby", "Fullføre"]];
const MONTHS = ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"];

const Card = ({ title, badge, children, style }) => (
  <section style={{ ...glass, borderRadius: 22, padding: "18px 20px", boxSizing: "border-box", ...style }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 26, marginBottom: 8 }}>
      <h2 style={eyebrow}>{title}</h2>
      {badge && <span style={{ fontSize: 11, fontWeight: 500, border: "1px solid " + EDGE, borderRadius: 12, padding: "4px 10px" }}>{badge}</span>}
    </div>
    {children}
  </section>
);

const longDate = (d) => Number(d.slice(8)) + ". " + MONTHS[Number(d.slice(5, 7)) - 1] + " " + d.slice(0, 4);
const runnersText = (n) => n + (n === 1 ? " løper" : " løpere");
const hadLast = (r) => (r.last_runners || 0) >= 3;

function ShareButton({ race, style }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const ok = race
      ? await shareLink("Skal du løpe " + race.name.trim() + " " + longDate(race.date) + "? Se hvem andre som skal dit:", raceUrl(race.id))
      : await shareLink("Hva er ditt neste løp? Se hvem som skal løpe hva på startlista:", "https://www.startlista.no");
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2500); }
  };
  return (
    <button onClick={share} style={{ ...secondary, ...style }}>
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "-2px", marginRight: 7 }}><path d="M12 15V4m0 0L8 8m4-4l4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" /></svg>
      <span aria-live="polite">{copied ? "Lenken er kopiert" : "Send til en venn"}</span>
    </button>
  );
}

// Ukjente løpere: antallet er ekte, men gjester får aldri vite hvem de er
function Hidden({ count }) {
  const shown = Math.min(count, 5);
  const dot = { width: 38, height: 38, borderRadius: "50%", boxSizing: "border-box", border: "2px solid #3B393D", display: "grid", placeItems: "center", fontSize: 14, fontWeight: 600 };
  return (
    <div aria-hidden="true" style={{ display: "flex", marginBottom: 14 }}>
      {Array.from({ length: shown }, (_, i) => <span key={i} style={{ ...dot, background: ["#4A6186", "#437380", "#4C7A6C", "#5A6B94"][i % 4], marginLeft: i ? -9 : 0 }}>?</span>)}
      {count > shown && <span style={{ ...dot, width: "auto", minWidth: 38, borderRadius: 19, padding: "0 10px", background: "#343236", marginLeft: -9, fontSize: 13 }}>+{count - shown}</span>}
    </div>
  );
}

// Det første en gjest ser: ett løp, hvor mange som skal dit, og et spørsmål som bare kan besvares innenfor.
function Teaser({ race: r, invited, sender, onGetStarted, onNext }) {
  const year = r.date.slice(0, 4);
  const useLast = hadLast(r) && r.last_runners > r.runners;
  const count = useLast ? r.last_runners : r.runners;
  const strong = (t) => <b style={{ color: ACCENT, fontWeight: 600 }}>{t}</b>;
  return (
    <section style={{ ...glass, borderRadius: 24, padding: "24px 24px 26px", boxSizing: "border-box", width: "100%" }}>
      <h2 style={eyebrow}>{!invited ? "Hvem skal løpe" : !sender ? "Noen tipset deg om" : sender.going ? sender.first_name + " skal løpe. Blir du med?" : sender.first_name + " tipser deg om"}</h2>
      <div style={{ fontSize: "clamp(28px, 7.5vw, 38px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.1, margin: "14px 0 8px", overflowWrap: "anywhere" }}>{r.name.trim()}{invited ? "" : "?"}</div>
      <div style={{ fontSize: 14, color: T2, marginBottom: 20 }}>{[longDate(r.date), r.location.trim(), r.distance].join(" · ")}</div>
      {count > 0 && <Hidden count={count} />}
      <div style={{ fontSize: 15, lineHeight: 1.5, marginBottom: 20 }}>
        {useLast
          ? <>{strong(runnersText(count))} hadde det på lista i {r.last_year}. {r.runners > 0 ? r.runners + (r.runners === 1 ? " er allerede klar for " : " er allerede klare for ") + year + ". " : ""}Lag en gratis konto for å se hvem{r.runners > 0 ? "." : ", og bli den første i " + year + "."}</>
          : count > 0 ? <>{strong(runnersText(count))} skal dit. Lag en gratis konto for å se hvem.</>
          : "Lag en gratis konto, og bli den første på lista."}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button onClick={() => onGetStarted("register", r)} style={primary}>Lag konto</button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, borderTop: "1px solid " + LINE, marginTop: 22, paddingTop: 14 }}>
        <ShareButton race={r} style={{ background: "none", border: "none", padding: "6px 0", fontSize: 13, fontWeight: 500 }} />
        {onNext && <button onClick={onNext} style={{ ...secondary, background: "none", border: "none", padding: "6px 0", fontSize: 13, fontWeight: 500 }}>Vis et annet løp ›</button>}
      </div>
    </section>
  );
}

// Hvor mange som er med. De siste 25 telles opp én gang per besøk, når tallet er synlig på skjermen.
const LAST = 25, COUNT_MS = 4000;
const counted = () => { try { return !!sessionStorage.getItem("talt"); } catch { return false; } };
function Joined({ total }) {
  const box = useRef(null);
  const [shown, setShown] = useState(null);
  const [glow, setGlow] = useState(false);
  useEffect(() => {
    if (!total) return;
    if (counted() || total <= LAST || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(total); return; }
    let frame = 0, timer = 0;
    setShown(total - LAST);
    const run = () => {
      try { sessionStorage.setItem("talt", "1"); } catch { /* teller igjen neste gang */ }
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
        setShown(total - LAST + Math.round(LAST * (1 - Math.pow(1 - p, 2))));
        if (p < 1) frame = requestAnimationFrame(step);
        else { setGlow(true); timer = setTimeout(() => setGlow(false), 1200); }
      };
      frame = requestAnimationFrame(step);
    };
    const seen = new IntersectionObserver((list) => { if (list.some((x) => x.isIntersecting)) { seen.disconnect(); run(); } }, { threshold: 1 });
    seen.observe(box.current);
    return () => { seen.disconnect(); cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [total]);
  return (
    <div ref={box} role="group" aria-label={total ? total + " løpere er med" : undefined} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, visibility: shown === null ? "hidden" : "visible" }}>
      <span aria-hidden="true" style={{ ...bigNumber, fontSize: 36, fontVariantNumeric: "tabular-nums", color: glow ? ACCENT : T1, transition: "color 0.7s" }}>{shown === null ? 0 : shown}</span>
      <span aria-hidden="true" style={{ fontSize: 13, color: T2, lineHeight: 1.35 }}>løpere<br />er med</span>
    </div>
  );
}

// Løpene slik gjester ser dem: antall påmeldte, men ikke hvem. Navnene sendes aldri fra databasen.
function OpenRaces({ onGetStarted, onRunners, onRaces, onDone }) {
  const [races, setRaces] = useState(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(8);
  const [type, setType] = useState("");
  useEffect(() => {
    let gone = false;
    loadOverview().then((data) => {
      if (gone) return;
      const now = new Date(), today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
      const list = openGroups(data.races.filter((r) => r.date >= today));
      setRaces(list);
      onRunners(data.runners); onRaces(list);
      onDone();
    }, () => { if (!gone) { setRaces([]); onDone(); } });
    return () => { gone = true; };
  }, []);

  if (races && !races.length) return null;
  const types = RACE_TYPES.filter((t) => (races || []).some((r) => r.type === t[0]));
  const hits = (races || []).filter((r) => (!type || r.type === type) && (!query.trim() || matchesAll(query, [r.name, r.location, r.country, r.terms].join(" "))));
  const oneLine = { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  const small = { fontSize: 13, padding: "9px 18px" };
  return (
    <div style={{ padding: "0 0 88px" }}>
      <h2 style={{ fontSize: "clamp(30px, 7vw, 44px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.1, margin: "0 0 22px" }}>Kommende løp</h2>
      <input type="search" aria-label="Søk etter løp" placeholder="Søk etter løp eller sted..." value={query} onChange={(e) => { setQuery(e.target.value); setLimit(8); }} style={{ ...input, marginBottom: 14 }} />
      <section style={{ ...glass, borderRadius: 22, padding: "8px 20px" }} aria-busy={!races}>
        {!races && <div style={{ height: 420 }} />}
        {types.length > 1 && <div style={{ paddingTop: 8 }}><TypeChips types={types} value={type} onChange={(v) => { setType(v); setLimit(8); }} /></div>}
        {races && !hits.length && <div style={{ fontSize: 14, color: T2, padding: "18px 0" }}>{query.trim() ? <>Ingen kommende løp passer til «{query.trim()}».</> : "Ingen kommende løp av denne typen."}</div>}
        {hits.slice(0, limit).map((r, i) => {
          const [y, m, d] = r.date.split("-");
          const isOpen = open === r.id;
          const site = safeUrl(r.website);
          return (
            <div key={r.id} style={{ borderTop: i ? "1px solid " + LINE : "none" }}>
              <button onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen} style={{ fontFamily: FONT, color: T1, background: "none", border: "none", width: "100%", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 14, padding: "12px 0" }}>
                <span style={{ width: 34, textAlign: "center", flexShrink: 0 }}><span style={{ ...bigNumber, fontSize: 23, display: "block" }}>{Number(d)}</span><span style={{ fontSize: 11, color: T2 }}>{MONTHS[Number(m) - 1]}</span></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ ...oneLine, fontSize: 15, fontWeight: 600, letterSpacing: "-0.2px" }}>{r.name}</span>
                  <span style={{ ...oneLine, fontSize: 12, color: T2, marginTop: 2 }}>{[r.location.trim(), r.distance, r.type === "bane" && typeof r.indoor === "boolean" ? (r.indoor ? "Innendørs" : "Utendørs") : "", y].filter(Boolean).join(" · ")}</span>
                </span>
                {r.runners > 0
                  ? <span style={{ flexShrink: 0 }}><span style={{ ...bigNumber, fontSize: 21 }}>{r.runners}</span><span style={{ fontSize: 11, color: T2, marginLeft: 4 }}>{r.runners === 1 ? "løper" : "løpere"}</span></span>
                  : hadLast(r) && <span style={{ flexShrink: 0, fontSize: 12, color: T2 }}>{r.last_runners} i {r.last_year}</span>}
              </button>
              {isOpen && (
                <div style={{ padding: "2px 0 18px 48px" }}>
                  <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, marginBottom: 14 }}>{(hadLast(r) ? runnersText(r.last_runners) + " hadde det på lista i " + r.last_year + ". " : "") + (r.runners > 0 ? "Lag konto for å se hvem som skal løpe, og hvilke mål de har." : hadLast(r) ? "Lag konto for å se hvem, og bli den første i " + y + "." : "Ingen har lagt til dette løpet ennå. Bli den første!")}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <button onClick={() => onGetStarted("register", r)} style={{ ...primary, ...small }}>Lag konto</button>
                    <button onClick={() => onGetStarted("login", r)} style={{ ...secondary, ...small }}>Jeg har konto</button>
                    <ShareButton race={r} style={small} />
                    {site && <a href={site} target="_blank" rel="noopener noreferrer" style={{ ...secondary, ...small, textDecoration: "none" }}>Løpets nettside<OutArrow size={13} style={{ marginLeft: 6, verticalAlign: "-1px" }} /></a>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {hits.length > limit && <div style={{ padding: 12, paddingLeft: 0 }}><button onClick={() => setLimit(limit + 20)} style={{ ...secondary, ...small }}>Vis flere ({hits.length - limit} til)</button></div>}
      </section>
    </div>
  );
}

// Løpene som vekker mest nysgjerrighet: flest påmeldte nå, og flest forrige gang. Ett kort per løpsnavn.
function pickTeasers(races) {
  const seen = new Set();
  const score = (r) => r.runners * 3 + (r.last_runners || 0);
  return races.filter((r) => r.runners > 1 || hadLast(r)).sort((a, b) => score(b) - score(a))
    .filter((r) => !seen.has(r.name.trim()) && seen.add(r.name.trim())).slice(0, 6);
}

export default function Landing({ onGetStarted: start }) {
  // Går gjesten fra et bestemt løp til registrering, åpnes det løpet når kontoen er klar
  const onGetStarted = (mode, race) => { if (race) rememberRace(race.id); start(mode, race && race.name.trim()); };
  const [runners, setRunners] = useState(null);
  const [races, setPublicRaces] = useState([]);
  const [sharedId] = useState(invitedRace);
  const [from] = useState(sharedBy);
  const [sender, setSender] = useState(null);
  useEffect(() => { let gone = false; if (sharedId && from) loadSender(from, sharedId).then((s) => { if (!gone) setSender(s); }); return () => { gone = true; }; }, [sharedId, from]);
  const [turn, setTurn] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const invited = races.find((r) => r.ids.includes(sharedId));
  const teasers = pickTeasers(races);
  const teaser = invited || teasers[turn % teasers.length] || races[0];
  const wrap = { maxWidth: 1040, margin: "0 auto", padding: "0 20px", boxSizing: "border-box" };
  return (
    <div style={{ minHeight: "100vh", fontFamily: FONT, color: T1 }}>
      <Backdrop />
      <style>{`
        .hero{display:grid;gap:52px;padding:28px 0 72px}
        .inside{display:grid;gap:26px;padding:0 0 88px}
        .hero>*,.inside>*{min-width:0}
        .steps{display:grid;gap:14px}
        button:focus-visible,a:focus-visible{outline:2px solid ${ACCENT};outline-offset:3px}
        @media(min-width:900px){.hero{grid-template-columns:1.05fr 1fr;align-items:center;gap:64px;padding:72px 0 104px}.teaser{order:2}.inside{grid-template-columns:1fr 1fr;align-items:center;gap:64px}.steps{grid-template-columns:repeat(3,1fr)}}
      `}</style>

      <header style={{ ...wrap, paddingTop: "calc(18px + env(safe-area-inset-top))", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 700, fontSize: 18, letterSpacing: "-0.5px" }}>startlista</span>
        <button onClick={() => onGetStarted("login")} style={{ ...secondary, fontSize: 13, padding: "9px 20px" }}>Logg inn</button>
      </header>

      <main style={wrap}>
        <div className="hero">
          <div className="teaser">{teaser ? <Teaser key={teaser.id} race={teaser} invited={!!invited} sender={sender} onGetStarted={onGetStarted} onNext={!invited && teasers.length > 1 ? () => setTurn(turn + 1) : null} /> : !loaded && <div aria-hidden="true" style={{ ...glass, borderRadius: 24, height: 390 }} />}</div>
          <div>
            <h1 style={{ fontSize: "clamp(44px, 11vw, 72px)", fontWeight: 500, letterSpacing: "-0.045em", lineHeight: 1.02, margin: "0 0 22px" }}>Se hvem som skal <span style={{ color: T3 }}>løpe hva.</span></h1>
            <p style={{ fontSize: 18, color: T2, lineHeight: 1.55, margin: "0 0 32px", maxWidth: 420 }}>Din og dine løpevenners terminliste.</p>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "18px 22px" }}>
              <button onClick={() => onGetStarted("register")} style={{ ...primary, fontSize: 16, padding: "15px 34px", borderRadius: 30 }}>Kom i gang</button>
              <Joined total={runners} />
            </div>
          </div>
        </div>

        <OpenRaces onGetStarted={onGetStarted} onRunners={setRunners} onRaces={setPublicRaces} onDone={() => setLoaded(true)} />

        <div className="inside">
          <div>
            <h2 style={{ fontSize: "clamp(30px, 7vw, 44px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.1, margin: "0 0 14px" }}>Slik ser det ut <span style={{ color: T3 }}>på innsiden.</span></h2>
            <p style={{ fontSize: 16, color: T2, lineHeight: 1.55, margin: 0, maxWidth: 420 }}>Nedtelling til neste løp, hvem som skal dit, og hvilken tid de sikter mot. Finn noen med samme mål som deg.</p>
          </div>
          <Card title="Neste løp" badge="Eksempel">
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "16px 0 16px" }}><span style={{ ...bigNumber, fontSize: 84, marginLeft: -4 }}>42</span><span style={{ fontSize: 17, fontWeight: 500 }}>dager</span></div>
            <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.3px", marginBottom: 10 }}>Oslo Maraton</div>
            {RUNNERS.map(([i, c, n, g]) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderTop: "1px solid " + LINE }}>
                <span style={{ width: 30, height: 30, borderRadius: "50%", background: c, fontSize: 11, fontWeight: 600, display: "grid", placeItems: "center" }}>{i}</span>
                <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{n}</span><span style={{ fontSize: 13, color: ACCENT }}>{g}</span>
              </div>
            ))}
          </Card>
        </div>

        <div style={{ padding: "8px 0 88px" }}>
          <h2 style={{ fontSize: "clamp(30px, 7vw, 44px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.1, margin: "0 0 26px" }}>Tre steg. <span style={{ color: T3 }}>Ett minutt.</span></h2>
          <div className="steps">
            {[["Opprett profil", "Navn, fylke, e-post og passord. Ikke noe mer."], ["Legg til løp", "Søk i listen, eller legg til egne."], ["Følg venner", "Se hva de planlegger, og hvilke mål de har."]].map(([t, d], i) => (
              <section key={t} style={{ ...glass, borderRadius: 22, padding: "20px 22px 24px" }}>
                <div style={{ ...bigNumber, fontSize: 44, marginBottom: 22 }}>{i + 1}</div>
                <h3 style={{ fontSize: 17, fontWeight: 600, margin: "0 0 6px" }}>{t}</h3>
                <p style={{ fontSize: 14, color: T2, lineHeight: 1.5, margin: 0 }}>{d}</p>
              </section>
            ))}
          </div>
        </div>

        <div style={{ padding: "0 0 88px", maxWidth: 620 }}>
          <h2 style={{ fontSize: "clamp(30px, 7vw, 44px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.1, margin: "0 0 16px" }}>«Skal du løpe Drammen10K?»</h2>
          <p style={{ fontSize: 17, color: T2, lineHeight: 1.6, margin: "0 0 28px" }}>Du har sikkert spurt noen om det. Med startlista ser du det med én gang. Jo flere venner som er med, jo mer ser du.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}><button onClick={() => onGetStarted("register")} style={{ ...primary, fontSize: 16, padding: "15px 34px", borderRadius: 30 }}>Lag konto</button><ShareButton style={{ fontSize: 16, padding: "15px 28px", borderRadius: 30 }} /></div>
        </div>
      </main>

      <footer style={{ ...wrap, paddingBottom: "calc(28px + env(safe-area-inset-bottom))", fontSize: 12, color: T2 }}>startlista.no – Hva er ditt neste løp? · <a href="/personvern" style={{ color: T2 }}>Personvern</a></footer>
    </div>
  );
}
