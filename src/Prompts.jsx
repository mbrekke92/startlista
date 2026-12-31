import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FONT, ACCENT, INK, T1, T2, T3, LINE, EDGE, glass, solidGlass, primary, secondary, eyebrow, bigNumber, Chip } from "./theme.jsx";

const MONTHS = ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"];
const oneLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const small = { ...primary, fontSize: 13, padding: "9px 18px", borderRadius: 20, flexShrink: 0 };
const smallDark = { ...secondary, fontSize: 13, padding: "9px 18px", borderRadius: 20, flexShrink: 0 };
const cross = { fontSize: 14, color: T2, background: "none", border: "none", cursor: "pointer", padding: 8, margin: "-8px -8px -8px 0", fontFamily: FONT };
const heading = { fontSize: 20, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.25, margin: 0 };
const andList = (l) => (l.length < 2 ? l[0] || "" : l.slice(0, -1).join(", ") + " og " + l[l.length - 1]);

function useEscape(onClose) {
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const before = document.body.style.overflow;
    document.addEventListener("keydown", key); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = before; };
  }, []);
}
function Sheet({ label, onClose, bottom = 16, low, after, children }) {
  useEscape(onClose);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={label} onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,9,11,0.72)", display: "flex", flexDirection: "column", padding: "16px 0", paddingBottom: bottom, boxSizing: "border-box", overflowY: "auto", fontFamily: FONT, color: T1 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...solidGlass, borderRadius: 26, padding: 20, margin: low ? "auto auto 0" : "auto", width: "min(calc(100% - 28px), 420px)", boxSizing: "border-box" }}>{children}</div>
      {after}
    </div>, document.body);
}

// Ett løp på én linje, med knapp for å legge det til
export function MiniRace({ race, line, onAdd, onOpen, first }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: first ? "none" : "1px solid " + LINE }}>
      <button onClick={onOpen} style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0, textAlign: "left", background: "none", border: "none", padding: 0, color: T1, fontFamily: FONT, cursor: "pointer" }}>
        <span style={{ width: 34, flexShrink: 0, textAlign: "center" }}><span style={{ ...bigNumber, fontSize: 23, display: "block" }}>{Number(race.date.slice(8))}</span><span style={{ display: "block", fontSize: 11, color: T2, marginTop: 2 }}>{MONTHS[Number(race.date.slice(5, 7)) - 1]}</span></span>
        <span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 600, letterSpacing: "-0.2px", ...oneLine }}>{race.name.trim()}</span><span style={{ display: "block", fontSize: 12, color: T2, marginTop: 2, ...oneLine }}>{line}</span></span>
      </button>
      <button onClick={onAdd} aria-label={"Legg til " + race.name.trim()} style={small}>Legg til</button>
    </div>
  );
}

// Rammen rundt det ene forsiden spør om
export function Ask({ eyebrow: over, title, text, onClose, closeLabel = "Skjul", children }) {
  return (
    <section style={{ ...glass, borderRadius: 22, padding: "14px 20px 20px", marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 30, marginBottom: 8 }}>
        <h2 style={eyebrow}>{over}</h2>
        {onClose && <button aria-label={closeLabel} onClick={onClose} style={cross}>✕</button>}
      </div>
      <div style={heading}>{title}</div>
      {text && <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, marginTop: 6 }}>{text}</div>}
      {children}
    </section>
  );
}
export const Buttons = ({ yes, onYes, no, onNo, busy }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
    <button disabled={busy} onClick={onYes} style={{ ...primary, opacity: busy ? 0.6 : 1 }}>{yes}</button>
    {no && <button disabled={busy} onClick={onNo} style={secondary}>{no}</button>}
  </div>
);

// «Skal dere løpe igjen?»
export function AgainTogether({ race, names, year, busy, going, onYes, onNo }) {
  const all = ["Du"].concat(names);
  return (
    <Ask eyebrow="Skal dere løpe igjen?" title={race.name.trim()} onClose={onNo} text={andList(all) + " hadde det på lista i " + year + ". " + (going ? "Du er klar for " + race.date.slice(0, 4) + ". Skal du spørre " + (names.length > 1 ? "de andre?" : names[0] + "?") : "Blir dere med i " + race.date.slice(0, 4) + "?")}>
      <Buttons yes={busy ? "Sender..." : going ? "Spør " + (names.length > 1 ? "dem" : names[0]) : "Bli med, og spør " + (names.length > 1 ? "dem" : names[0])} onYes={onYes} no="Ikke nå" onNo={onNo} busy={busy} />
    </Ask>
  );
}

// «Hvordan gikk det?» Tiden skrives rett inn: 47:32 eller 1:42:10
export const parseTime = (v) => {
  const p = v.trim().replace(/[.,\s]+/g, ":").split(":").filter(Boolean);
  if (!p.length || p.length > 3 || p.some((x) => !/^\d{1,3}$/.test(x))) return null;
  const n = p.map(Number);
  const [h, m, s] = n.length === 3 ? n : n.length === 2 ? [Math.floor(n[0] / 60), n[0] % 60, n[1]] : [0, 0, 0];
  if (n.length === 1 || m > 59 || s > 59 || h > 60 || h * 3600 + m * 60 + s < 60) return null;
  return { h, m, s };
};
export function HowDidItGo({ race, when, goal, onSave, onDnf, onSkip }) {
  const [time, setTime] = useState(""), [wrong, setWrong] = useState(false), [busy, setBusy] = useState(false);
  const run = async (fn) => { if (busy) return; setBusy(true); await fn(); setBusy(false); };
  const submit = (e) => { e.preventDefault(); const t = parseTime(time); if (!t) { setWrong(true); return; } run(() => onSave(t)); };
  return (
    <Ask eyebrow="Hvordan gikk det?" title={race.name.trim()} text={[when, goal ? "mål " + goal : ""].filter(Boolean).join(" · ")} onClose={onSkip} closeLabel="Ikke spør om dette løpet igjen">
      <form onSubmit={submit} style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <input type="text" inputMode="numeric" aria-label="Sluttid" aria-invalid={wrong} placeholder="Sluttid, f.eks. 1.42.10" value={time} onChange={(e) => { setTime(e.target.value); setWrong(false); }} style={{ fontFamily: FONT, fontSize: 16, padding: "11px 16px", border: "1px solid " + (wrong ? "#FFA3A3" : EDGE), borderRadius: 24, background: "rgba(12,11,13,0.28)", color: "#fff", flex: 1, minWidth: 0, boxSizing: "border-box" }} />
        <button type="submit" disabled={busy || !time.trim()} style={{ ...primary, flexShrink: 0, opacity: time.trim() && !busy ? 1 : 0.5 }}>Lagre</button>
      </form>
      {wrong && <div role="alert" style={{ fontSize: 13, color: "#FFA3A3", marginTop: 8 }}>Skriv tiden som 47.32 eller 1.42.10</div>}
      <button disabled={busy} onClick={() => run(onDnf)} style={{ fontFamily: FONT, fontSize: 13, color: T2, background: "none", border: "none", padding: "10px 0 0", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>Fullførte ikke</button>
    </Ask>
  );
}

// Rett etter at resultatet er lagt inn
export function NextRace({ done, next, suggestions, lineOf, onAdd, onOpen, onSearch, onShare, onClose }) {
  return (
    <Sheet label="Hva er ditt neste løp?" onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={eyebrow}>Resultatet er lagret</h2><button aria-label="Lukk" onClick={onClose} style={cross}>✕</button></div>
      <div style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.15, margin: "12px 0 6px" }}>Hva er <span style={{ color: T3 }}>ditt neste løp?</span></div>
      <div style={{ fontSize: 14, color: T2, lineHeight: 1.5 }}>{next || (suggestions.length ? "De som løper " + done.name.trim() + ", løper også:" : "Finn et løp å glede deg til.")}</div>
      {next && suggestions.length > 0 && <div style={{ fontSize: 14, color: T2, marginTop: 14 }}>De som løper {done.name.trim()}, løper også:</div>}
      <div style={{ marginTop: 8 }}>{suggestions.map((x, i) => <MiniRace key={x.race.id} race={x.race} line={lineOf(x)} first={!i} onAdd={() => onAdd(x)} onOpen={() => onOpen(x.race)} />)}</div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}><button onClick={onSearch} style={{ ...(suggestions.length ? secondary : primary), flex: 1 }}>Finn et løp</button>{onShare && <button onClick={onShare} style={{ ...secondary, flex: 1 }}>Del resultatet</button>}</div>
    </Sheet>
  );
}

// Kommer opp nederst når et løp er lagt til, og blir borte av seg selv
export function AddedRace({ race, items, lineOf, onAdd, onOpen, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 14000); return () => clearTimeout(t); }, [race.id]);
  return createPortal(
    <section role="status" className="added" style={{ ...solidGlass, position: "fixed", zIndex: 120, left: "50%", transform: "translateX(-50%)", bottom: "calc(96px + env(safe-area-inset-bottom))", width: "min(calc(100% - 28px), 420px)", boxSizing: "border-box", borderRadius: 22, padding: "14px 18px 8px", fontFamily: FONT, color: T1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><div style={{ fontSize: 14, fontWeight: 600, minWidth: 0, ...oneLine }}><span style={{ color: ACCENT }}>✓</span> {race.name.trim()} er lagt til</div><button aria-label="Lukk" onClick={onClose} style={cross}>✕</button></div>
      <div style={{ fontSize: 13, color: T2, margin: "6px 0 2px" }}>De som løper det, løper også:</div>
      {items.map((x, i) => <MiniRace key={x.race.id} race={x.race} line={lineOf(x)} first={!i} onAdd={() => onAdd(x)} onOpen={() => onOpen(x.race)} />)}
    </section>, document.body);
}

// Den som kom fra en lenke noen sendte
export function InvitedBy({ name, going, race, distances, follow, busy, onYes, onNo }) {
  const [dist, setDist] = useState(distances.length === 1 ? distances[0] : null);
  return (
    <section style={{ ...glass, borderRadius: 22, padding: "18px 20px 20px", marginBottom: 20 }}>
      <h2 style={eyebrow}>{going ? name + " skal løpe" : name + " tipser deg"}</h2>
      <div style={{ ...heading, fontSize: 22, marginTop: 10 }}>Blir du med på {race.name.trim()}?</div>
      {distances.length > 1 && <div role="group" aria-label="Velg distanse" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>{distances.map((d) => <Chip key={d.label} on={dist && dist.label === d.label} onClick={() => setDist(d)}>{d.text}</Chip>)}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <button disabled={busy || !dist} onClick={() => onYes(dist)} style={{ ...primary, opacity: busy || !dist ? 0.5 : 1 }}>{follow ? "Bli med, og følg " + name : "Bli med"}</button>
        <button disabled={busy} onClick={onNo} style={secondary}>Ikke nå</button>
      </div>
      {distances.length > 1 && !dist && <div style={{ fontSize: 12, color: T2, marginTop: 10 }}>Velg distanse først.</div>}
    </section>
  );
}

// ── Startlista på hjemskjermen ──
const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
const isIos = /iPhone|iPod/.test(ua);
const inApp = /FBAN|FBAV|Instagram|Snapchat|Line\/|Twitter|LinkedInApp|GSA\//.test(ua);
const installed = () => { try { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch { return false; } };
// iPhone: må gjøres for hånd. Android: bare når nettleseren selv sier at det går.
export const canInstall = () => !installed() && !inApp && (isIos || (/Android/.test(ua) && !!window.__installer));
const browser = /CriOS/.test(ua) ? "chrome" : /EdgiOS|FxiOS|OPT\//.test(ua) ? "annen" : Number((ua.match(/Version\/(\d+)/) || [])[1]) >= 26 ? "ny" : "safari";

export const AppIcon = ({ size }) => <img src="/app-192.png" alt="" width={size} height={size} style={{ borderRadius: size * 0.23, flexShrink: 0, display: "block", boxShadow: "0 0 0 1px rgba(255,255,255,0.14)" }} />;
const icon = (d) => <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 12, background: "rgba(255,255,255,0.12)", border: "1px solid " + EDGE, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{d}</svg></span>;
const DOTS = icon([5, 12, 19].map((x) => <circle key={x} cx={x} cy="12" r="1.4" fill="#fff" />));
const SHARE = icon(<path d="M12 15V3M8 6.500L12 3l4 3.500M7 10H5.500v11h13V10H17" />);
const PLUS = icon(<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.500v7M8.500 12h7" /></>);
const FIRST = {
  ny: ["Trykk på de tre prikkene, så Del", "Nederst til høyre i Safari", <>{DOTS}{SHARE}</>],
  safari: ["Trykk på Del-knappen", "Nederst i Safari", SHARE],
  chrome: ["Trykk på Del-knappen", "Øverst til høyre, ved adressen", SHARE],
  annen: ["Åpne menyen, og trykk Del", "Menyen i nettleseren", <>{DOTS}{SHARE}</>],
};

export function HomeScreenCard({ onNo, onDone }) {
  const [open, setOpen] = useState(false);
  const start = async () => {
    const ask = window.__installer;
    if (isIos || !ask) { setOpen(true); return; }
    window.__installer = null;
    ask.prompt();
    const { outcome } = await ask.userChoice.catch(() => ({ outcome: "" }));
    if (outcome === "accepted") onDone(); else onNo();
  };
  return (
    <>
      <section aria-label="Legg startlista på hjemskjermen" style={{ ...glass, borderRadius: 22, padding: 20, marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <AppIcon size={64} />
          <div><h2 style={{ ...heading, fontSize: 19 }}>Legg startlista på hjemskjermen</h2><div style={{ fontSize: 14, color: T2, lineHeight: 1.4, marginTop: 6 }}>Åpne løpene dine med ett trykk.</div></div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}><button onClick={start} style={{ ...primary, flex: 1.4, padding: "13px 10px" }}>{isIos ? "Vis meg hvordan" : "Legg til"}</button><button onClick={onNo} style={{ ...secondary, flex: 1, padding: "13px 10px" }}>Ikke nå</button></div>
      </section>
      {open && <HomeScreenSteps onClose={() => { setOpen(false); onDone(); }} />}
    </>
  );
}
export function HomeScreenSteps({ onClose }) {
  const step = (n, [title, text, right]) => (
    <li key={n} style={{ display: "flex", gap: 14, alignItems: "center", padding: "16px 0", borderTop: n === 1 ? "none" : "1px solid " + LINE }}>
      <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: "50%", background: ACCENT, color: INK, fontWeight: 700, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</span>
      <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 16, fontWeight: 600, letterSpacing: "-0.015em", lineHeight: 1.3 }}>{title}</span><span style={{ display: "block", fontSize: 13, color: T2, marginTop: 3, lineHeight: 1.35 }}>{text}</span></span>
      <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>{right}</span>
    </li>
  );
  const pointer = browser === "ny" || browser === "safari";
  const arrow = pointer && <div aria-hidden="true" style={{ position: "relative", height: 52, width: "min(calc(100% - 28px), 420px)", margin: "0 auto", flexShrink: 0 }}><svg width="24" height="44" viewBox="0 0 24 44" fill="none" stroke={ACCENT} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", top: 8, ...(browser === "ny" ? { right: 14 } : { left: "50%", marginLeft: -12 }) }}><path d="M12 3v36M3 30l9 9 9-9" /></svg></div>;
  return (
    <Sheet label="Legg startlista på hjemskjermen" onClose={onClose} low={pointer} bottom={pointer ? 4 : 16} after={arrow}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}><AppIcon size={52} /><h2 style={{ ...heading, fontSize: 21, flex: 1 }}>Slik gjør du det</h2><button aria-label="Lukk" onClick={onClose} style={{ ...cross, alignSelf: "flex-start", margin: "-6px -8px 0 0" }}>✕</button></div>
      <ol style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
        {step(1, FIRST[browser])}
        {step(2, ["Velg «Legg til på Hjem\u2011skjerm»", "Bla litt ned i listen", PLUS])}
        {step(3, ["Trykk «Legg til»", "Ferdig. Ikonet ligger på hjemskjermen", <AppIcon key="a" size={42} />])}
      </ol>
      <button onClick={onClose} style={{ ...primary, width: "100%", marginTop: 8, padding: "13px 0", fontSize: 15 }}>Skjønner</button>
    </Sheet>
  );
}
