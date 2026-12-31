import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FONT, ACCENT, INK, T1, T2, LINE, EDGE, glass, solidGlass, primary, secondary, input, eyebrow } from "./theme.jsx";

const oneLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const name = (p) => (p.first_name + " " + p.last_name).trim();
// «Kari Nordmann», «Kari Nordmann og Ola Lie», «Kari Nordmann og 2 til»
export const nameList = (people) => people.length < 2 ? (people[0] ? name(people[0]) : "") : name(people[0]) + (people.length === 2 ? " og " + name(people[1]) : " og " + (people.length - 1) + " til");

// Rund markør i stedet for avkryssingsboks: her velger man personer, ikke innstillinger
const Mark = ({ on }) => <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0, boxSizing: "border-box", border: "1px solid " + (on ? ACCENT : "rgba(255,255,255,0.38)"), background: on ? ACCENT : "transparent", display: "grid", placeItems: "center" }}>{on && <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3.500 8.500l3 3 6-7" /></svg>}</span>;

// Velg løpere, og foreslå løpet for dem. Mottakeren får det øverst på forsiden sin.
export function InviteRace({ heading = "Foreslå løpet for noen", closeText, title, line, soldOut, suggested, find, going, invited, Avatar, onSend, onShare, onClose }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState([]);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(null);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const before = document.body.style.overflow;
    document.addEventListener("keydown", key); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = before; };
  }, []);
  const found = query.trim() ? find(query) : null;
  // De valgte blir stående øverst, også når man søker videre
  const rest = (found || suggested).filter((p) => !picked.some((x) => x.id === p.id)).slice(0, 20);
  const list = picked.concat(rest);
  const toggle = (p) => setPicked((l) => l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : l.concat(p));
  const send = async () => {
    if (saving || !picked.length) return;
    setSaving(true);
    const got = await onSend(picked.map((p) => p.id));
    setSaving(false);
    if (got) setSent(picked.filter((p) => got.includes(p.id)));
  };
  const row = (p) => {
    const on = picked.some((x) => x.id === p.id);
    const state = going.includes(p.id) ? "Skal dit" : invited.includes(p.id) ? "Sendt" : p.is_private ? "Privat" : "";
    return (
      <button key={p.id} role="checkbox" aria-checked={on} aria-label={name(p) + (state ? ", " + state.toLowerCase() : "")} disabled={!!state} onClick={() => toggle(p)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "10px 0", background: "none", border: "none", borderBottom: "1px solid " + LINE, color: T1, fontFamily: FONT, cursor: state ? "default" : "pointer" }}>
        <Avatar p={p} size={36} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 600, letterSpacing: "-0.2px", ...oneLine }}>{name(p)}</span>
          <span style={{ display: "block", fontSize: 12, color: T2, marginTop: 1 }}>{p.city}</span>
        </span>
        {state ? <span style={{ fontSize: 12, color: T2, flexShrink: 0 }}>{state}</span> : <Mark on={on} />}
      </button>
    );
  };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={"Foreslå " + title} onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,9,11,0.72)", display: "flex", padding: "16px 0", boxSizing: "border-box", fontFamily: FONT, color: T1 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...solidGlass, borderRadius: 26, padding: 20, margin: "auto", width: "min(calc(100% - 32px), 420px)", maxHeight: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <h2 style={eyebrow}>{sent ? "Forslaget er sendt" : heading}</h2>
          <button aria-label="Lukk" onClick={onClose} style={{ fontSize: 14, color: T2, background: "none", border: "none", cursor: "pointer", padding: 8, margin: "-8px -8px -8px 0" }}>✕</button>
        </div>
        <div style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.2, marginTop: 10, flexShrink: 0 }}>{title}</div>
        <div style={{ fontSize: 13, color: T2, marginTop: 5, flexShrink: 0 }}>{line}</div>
        {sent ? (
          <div role="status">
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "20px 0 6px", fontSize: 15, fontWeight: 600 }}>{sent.length > 0 && <Avatar p={sent[0]} size={40} />}<span>{sent.length ? "Sendt til " + nameList(sent) : "Ingen nye fikk forslaget"}</span></div>
            <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, margin: "12px 0 20px" }}>Forslaget ligger øverst på forsiden neste gang {sent.length === 1 ? sent[0].first_name : "de"} åpner startlista. Vil du at det skal gå fortere, kan du sende en melding i tillegg.</div>
            <button onClick={onShare} style={{ ...secondary, width: "100%" }}>Send en melding også</button>
            <button onClick={onClose} style={{ ...primary, width: "100%", marginTop: 8 }}>Ferdig</button>
          </div>
        ) : (
          <>
            {soldOut && <div style={{ fontSize: 13, color: T2, lineHeight: 1.45, border: "1px solid " + EDGE, borderRadius: 14, padding: "10px 14px", marginTop: 14, flexShrink: 0 }}>{soldOut}</div>}
            <input type="search" aria-label="Søk etter løper" placeholder="Søk etter løper" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...input, marginTop: 16, flexShrink: 0, WebkitAppearance: "none" }} />
            <div style={{ overflowY: "auto", minHeight: 96, maxHeight: 340, flex: "0 1 auto", margin: "6px 0 14px", WebkitOverflowScrolling: "touch" }}>
              {list.map(row)}
              {!rest.length && <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, padding: "16px 0" }}>{found ? "Fant ingen med det navnet. Send lenken, så kan de bli med." : picked.length ? "" : "Søk etter en du kjenner, eller send en lenke."}</div>}
            </div>
            <button disabled={!picked.length || saving} onClick={send} style={{ ...primary, width: "100%", flexShrink: 0, opacity: picked.length ? 1 : 0.45, cursor: picked.length ? "pointer" : "default" }}>{saving ? "Sender..." : picked.length > 1 ? "Send til " + picked.length + " løpere" : picked.length ? "Send til " + picked[0].first_name : "Velg hvem som skal få det"}</button>
            <button onClick={onShare} style={{ ...secondary, width: "100%", marginTop: 8, flexShrink: 0 }}>Send lenke i stedet</button>
            {closeText && <button onClick={onClose} style={{ fontFamily: FONT, fontSize: 14, color: T2, background: "none", border: "none", padding: "12px 0 0", cursor: "pointer", flexShrink: 0 }}>{closeText}</button>}
          </>
        )}
      </div>
    </div>, document.body);
}

// Ett forslag man har fått, med svar rett på kortet
export function InviteCard({ from, title, line, soldOut, Avatar, busy, onOpen, onAnswer, first }) {
  return (
    <div style={{ padding: first ? "10px 0 16px" : "16px 0", borderTop: first ? "none" : "1px solid " + LINE }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: T2 }}>
        <Avatar p={from[0]} size={28} fontSize={10} />
        <span style={{ minWidth: 0 }}><span style={{ color: T1, fontWeight: 600 }}>{nameList(from)}</span> foreslår</span>
      </div>
      <button onClick={onOpen} disabled={!onOpen} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", padding: "12px 0 0", color: T1, fontFamily: FONT, cursor: onOpen ? "pointer" : "default" }}>
        <span style={{ display: "block", fontSize: 21, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.2 }}>{title}</span>
        <span style={{ display: "block", fontSize: 13, color: T2, marginTop: 5 }}>{line}</span>
        {soldOut && <span style={{ display: "block", fontSize: 12, color: T2, marginTop: 4 }}>{soldOut}</span>}
      </button>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button disabled={busy} onClick={() => onAnswer(true)} style={{ ...primary, flex: 1, padding: "11px 12px" }}>Bli med</button>
        <button disabled={busy} onClick={() => onAnswer(false)} style={{ ...secondary, flex: 1, padding: "11px 12px" }}>Nei takk</button>
      </div>
    </div>
  );
}
export const inviteBox = { ...glass, borderRadius: 22, padding: "14px 20px 4px", marginBottom: 14 };
