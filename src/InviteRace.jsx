import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FONT, ACCENT, T1, T2, LINE, EDGE, glass, solidGlass, primary, secondary, input, eyebrow } from "./theme.jsx";

const oneLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const name = (p) => (p.first_name + " " + p.last_name).trim();
// «Kari Nordmann», «Kari Nordmann og Ola Lie», «Kari Nordmann og 2 til»
export const nameList = (people) => people.length < 2 ? (people[0] ? name(people[0]) : "") : name(people[0]) + (people.length === 2 ? " og " + name(people[1]) : " og " + (people.length - 1) + " til");

// Ta med noen på et løp. Lenken er hovedveien, for de fleste man vil ha med, er ikke på startlista ennå.
// De som alt er her, inviteres med ett trykk, og ett trykk til angrer.
const Empty = ({ dim }) => <span style={{ width: 52, height: 52, borderRadius: "50%", marginLeft: -8, boxSizing: "border-box", border: "1.5px dashed rgba(255,255,255," + (dim ? 0.24 : 0.42) + ")", background: "rgba(52,50,54,0.96)", display: "grid", placeItems: "center", fontSize: 19, fontWeight: 500, color: dim ? "rgba(255,255,255,0.45)" : T1 }}>?</span>;
const Icon = ({ d, size = 16 }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const round = { width: 36, height: 36, borderRadius: "50%", padding: 0, boxSizing: "border-box", flexShrink: 0, display: "grid", placeItems: "center" };
export function InviteRace({ heading = "Ta med noen", closeText, me, title, line, soldOut, suggested, find, going, invited, Avatar, onSend, onUndo, onShare, onClose }) {
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(null);
  const [done, setDone] = useState(false);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const before = document.body.style.overflow;
    document.addEventListener("keydown", key); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = before; };
  }, []);
  const found = query.trim() ? find(query) : null;
  const list = (found || suggested).slice(0, 20);
  const ask = async (p) => { if (sending) return; setSending(p.id); const ok = await onSend([p.id]); setSending(null); if (ok && ok.length) setDone(true); };
  const undo = async (p) => { if (sending) return; setSending(p.id); await onUndo(p.id); setSending(null); };
  const canShare = typeof navigator !== "undefined" && !!navigator.share;
  const row = (p) => {
    const sent = invited.includes(p.id), state = going.includes(p.id) ? "Skal dit" : p.is_private && !sent ? "Privat" : "";
    return (
      <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderBottom: "1px solid " + LINE }}>
        <Avatar p={p} size={36} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 600, letterSpacing: "-0.2px", ...oneLine }}>{name(p)}</span>
          {(p.city || sent) && <span style={{ display: "block", fontSize: 12, color: sent && !state ? ACCENT : T2, marginTop: 1 }}>{sent && !state ? "Invitasjon sendt" : p.city}</span>}
        </span>
        {state ? <span style={{ fontSize: 13, color: T2, flexShrink: 0 }}>{state}</span>
          : sent ? <button aria-label={"Angre invitasjonen til " + name(p)} disabled={!!sending} onClick={() => undo(p)} style={{ ...round, border: "none", background: ACCENT, color: "#1b1a1d", cursor: "pointer", opacity: sending === p.id ? 0.5 : 1 }}><Icon d="M5 12.500l4.500 4.500L19 7.500" /></button>
          : <button aria-label={"Inviter " + name(p)} disabled={!!sending} onClick={() => ask(p)} style={{ ...round, border: "1px solid " + EDGE, background: "rgba(255,255,255,0.07)", color: T1, cursor: "pointer", opacity: sending === p.id ? 0.5 : 1 }}><Icon d="M12 5v14M5 12h14" /></button>}
      </div>
    );
  };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={heading + ": " + title} onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,9,11,0.72)", display: "flex", padding: "16px 0", boxSizing: "border-box", fontFamily: FONT, color: T1 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...solidGlass, borderRadius: 26, padding: 20, margin: "auto", width: "min(calc(100% - 32px), 420px)", maxHeight: "100%", overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <h2 style={eyebrow}>{heading}</h2>
          <button aria-label="Lukk" onClick={onClose} style={{ fontSize: 14, color: T2, background: "none", border: "none", cursor: "pointer", padding: 8, margin: "-8px -8px -8px 0" }}>✕</button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "18px 0 20px", flexShrink: 0 }}>
          <div aria-hidden="true" style={{ display: "flex" }}>{me && <Avatar p={me} size={52} fontSize={17} />}<Empty /><Empty dim /></div>
          <div style={{ fontSize: 23, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.2, marginTop: 16 }}>{title}</div>
          <div style={{ fontSize: 13, color: T2, marginTop: 5 }}>{line}</div>
          <div style={{ fontSize: 14, color: T1, lineHeight: 1.45, marginTop: 12, textWrap: "balance" }}>Alle som blir med, ser hverandre på lista.</div>
        </div>
        {soldOut && <div style={{ fontSize: 13, color: T2, lineHeight: 1.45, border: "1px solid " + EDGE, borderRadius: 14, padding: "10px 14px", marginBottom: 14, flexShrink: 0 }}>{soldOut}</div>}
        <button onClick={() => { setDone(true); onShare(); }} style={{ ...primary, width: "100%", fontSize: 16, padding: "15px 0", borderRadius: 28, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 9 }}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M8 6.500L12 3l4 3.500M7 10H5.500v11h13V10H17" /></svg>{canShare ? "Send til en venn" : "Kopier lenken"}</button>
        {closeText && <button onClick={onClose} style={{ fontFamily: FONT, fontSize: 14, color: T2, background: "none", border: "none", padding: "14px 0 2px", cursor: "pointer", flexShrink: 0 }}>{done ? "Ferdig" : closeText}</button>}
        <div style={{ borderTop: "1px solid " + LINE, marginTop: 16, paddingTop: 16, display: "flex", flexDirection: "column", minHeight: 210 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>Inviter fra startlista</span>
            {suggested.length > 0 && <button aria-label={searching ? "Lukk søk" : "Søk etter løper"} aria-expanded={searching} onClick={() => { setSearching(!searching); setQuery(""); }} style={{ color: T1, background: "none", border: "none", cursor: "pointer", padding: 11, margin: "-11px -11px -11px 0", display: "grid" }}><Icon size={19} d={searching ? "M6 6l12 12M18 6L6 18" : "M11 4.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM16 16l4 4"} /></button>}
          </div>
          {(searching || !suggested.length) && <input type="search" autoFocus={searching} aria-label="Navn på løper" placeholder="Søk etter navn" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...input, marginTop: 12, flexShrink: 0, WebkitAppearance: "none" }} />}
          <div style={{ overflowY: "auto", minHeight: 64, maxHeight: 230, flex: "0 1 auto", marginTop: 4, WebkitOverflowScrolling: "touch" }}>
            {list.map(row)}
            {found && !found.length && <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, padding: "14px 0" }}>Ikke på startlista ennå. Send lenken, så er de med.</div>}
          </div>
        </div>
      </div>
    </div>, document.body);
}

// Små bilder av avsenderne, litt over hverandre
const Faces = ({ people, Avatar, size = 28 }) => <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}>{people.slice(0, 3).map((p, i) => <span key={p.id} style={{ borderRadius: "50%", border: i ? "2px solid #2c2a2e" : "2px solid transparent", margin: i ? "0 0 0 " + -size * 0.36 + "px" : 0 }}><Avatar p={p} size={size} fontSize={Math.round(size * 0.36)} /></span>)}</span>;

// Ett løp man er invitert til. Har flere invitert til det samme, står alle på samme kort.
export function InviteCard({ from, title, line, soldOut, Avatar, busy, onOpen, onAnswer, first }) {
  return (
    <div style={{ padding: first ? "10px 0 16px" : "16px 0", borderTop: first ? "none" : "1px solid " + LINE }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13, color: T2, lineHeight: 1.35 }}>
        <Faces people={from} Avatar={Avatar} />
        <span style={{ minWidth: 0 }}><span style={{ color: T1, fontWeight: 600 }}>{nameList(from)}</span> inviterer deg</span>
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

// Én linje på forsiden, like liten om det er to invitasjoner eller hundre
export const InviteLine = ({ count, from, Avatar, onOpen }) => (
  <button onClick={onOpen} style={{ ...glass, width: "100%", boxSizing: "border-box", borderRadius: 22, padding: "14px 18px", marginBottom: 14, display: "flex", alignItems: "center", gap: 12, textAlign: "left", color: T1, fontFamily: FONT, cursor: "pointer" }}>
    <Faces people={from} Avatar={Avatar} size={34} />
    <span style={{ flex: 1, minWidth: 0 }}>
      <span style={{ display: "block", fontSize: 16, fontWeight: 600, letterSpacing: "-0.2px" }}>{count === 1 ? "1 invitasjon" : count + " invitasjoner"}</span>
      <span style={{ display: "block", fontSize: 13, color: T2, marginTop: 2, ...oneLine }}>{"Fra " + nameList(from)}</span>
    </span>
    <span style={{ color: T2, display: "grid", flexShrink: 0 }}><Icon size={18} d="M9 5.500l6.500 6.500L9 18.500" /></span>
  </button>
);

// Vinduet med alle invitasjonene. De fra folk man følger, ligger først.
export function InviteInbox({ known, others, card, busy, onClear, onClose }) {
  const [all, setAll] = useState(false);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const before = document.body.style.overflow;
    document.addEventListener("keydown", key); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = before; };
  }, []);
  const shown = all ? others : others.slice(0, 5);
  const plain = { fontFamily: FONT, fontSize: 13, color: T2, background: "none", border: "none", cursor: "pointer", padding: "10px 0", margin: "-10px 0" };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Invitasjoner" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,9,11,0.72)", display: "flex", padding: "16px 0", boxSizing: "border-box", fontFamily: FONT, color: T1 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...solidGlass, borderRadius: 26, margin: "auto", width: "min(calc(100% - 32px), 420px)", maxHeight: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0, padding: "20px 20px 14px", borderBottom: "1px solid " + LINE }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 500, letterSpacing: "-0.03em" }}>Invitasjoner</h2>
          <button aria-label="Lukk" onClick={onClose} style={{ fontSize: 14, color: T2, background: "none", border: "none", cursor: "pointer", padding: 8, margin: "-8px -8px -8px 0" }}>✕</button>
        </div>
        <div style={{ overflowY: "auto", padding: "16px 20px 6px", WebkitOverflowScrolling: "touch" }}>
          {known.length > 0 && <section style={{ marginBottom: others.length ? 14 : 0 }}>
            <h3 style={{ ...eyebrow, margin: 0 }}>Fra dem du følger</h3>
            {known.map((x, i) => card(x, i === 0))}
          </section>}
          {others.length > 0 && <section>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <h3 style={{ ...eyebrow, margin: 0 }}>{known.length ? "Andre" : "Fra andre løpere"}</h3>
              {others.length > 1 && <button disabled={busy} onClick={() => sure ? onClear() : setSure(true)} style={{ ...plain, color: sure ? T1 : T2, fontWeight: sure ? 600 : 400 }}>{sure ? "Ja, fjern alle " + others.length : "Fjern alle"}</button>}
            </div>
            {shown.map((x, i) => card(x, i === 0))}
            {shown.length < others.length && <button onClick={() => setAll(true)} style={{ ...secondary, width: "100%", margin: "2px 0 14px" }}>{"Vis alle (" + others.length + ")"}</button>}
          </section>}
        </div>
      </div>
    </div>, document.body);
}
