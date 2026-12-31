import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { supabase } from "./supabase.js";
import { drawList, drawRace, toFile, TONES } from "./card.js";
import { FONT, ACCENT, T1, T2, T3, LINE, EDGE, DANGER, glass, solidGlass, primary, secondary, Chip } from "./theme.jsx";
import { ownAddress } from "./link.js";

const finished = (x) => !!x.result && x.result !== "DNS" && x.result !== "DNF";
const planUrl = (p) => "https://www.startlista.no/" + (p.slug || "plan/" + p.token);
const toAddress = (v) => v.toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s._]+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 30);
const newToken = () => { const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; return Array.from(crypto.getRandomValues(new Uint8Array(20)), (n) => abc[n % abc.length]).join(""); };
const onPhone = () => window.matchMedia("(pointer: coarse)").matches;

// Åpner delemenyen på telefonen, og laster ned på PC. Må kalles rett fra et trykk. Svarer «hold» når bildet må lagres for hånd.
async function shareFiles(files) {
  if (onPhone()) {
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files }); return "delt"; } catch (e) { if (e && e.name === "AbortError") return "avbrutt"; }
    }
    return "hold";
  }
  files.forEach((f) => { const a = document.createElement("a"), url = URL.createObjectURL(f); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); });
  return "lastet";
}

// Bildene lages på forhånd, for telefonen krever at delemenyen åpnes i samme øyeblikk som man trykker
function useImages(draw, name, deps) {
  const [state, setState] = useState({ files: null, urls: [], failed: false });
  useEffect(() => {
    let gone = false, urls = [];
    setState((s) => ({ ...s, files: null })); // det gamle bildet kan ikke deles mens det nye lages
    draw().then((c) => Promise.all([].concat(c).map((x, i, all) => toFile(x, "startlista-" + name + (all.length > 1 ? "-" + (i + 1) : "") + ".png")))).then((files) => {
      if (gone) return;
      urls = files.map((f) => URL.createObjectURL(f));
      setState({ files, urls, failed: false });
    }).catch(() => { if (!gone) setState({ files: null, urls: [], failed: true }); });
    return () => { gone = true; setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 1000); };
  }, deps);
  return state;
}

export const Tick = ({ on, onChange, children }) => (
  <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", fontSize: 14, cursor: "pointer" }}>
    <input type="checkbox" checked={on} onChange={onChange} style={{ appearance: "none", WebkitAppearance: "none", width: 22, height: 22, borderRadius: 7, margin: 0, flexShrink: 0, cursor: "pointer", border: "1px solid " + (on ? ACCENT : "rgba(255,255,255,0.38)"), background: on ? ACCENT + " url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23141A24' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 8.5l3 3 6-7'/%3E%3C/svg%3E\") center / 14px no-repeat" : "rgba(255,255,255,0.06)" }} /><span style={{ minWidth: 0 }}>{children}</span>
  </label>
);

// Fargen på bildet. Valget huskes på denne telefonen eller PC-en.
function useTone() {
  const [tone, setTone] = useState(() => { try { const t = localStorage.getItem("delefarge"); return TONES.some((x) => x.id === t) ? t : TONES[0].id; } catch { return TONES[0].id; } });
  return [tone, (t) => { setTone(t); try { localStorage.setItem("delefarge", t); } catch { /* huskes ikke, men virker */ } }];
}
const Tones = ({ value, onChange, style }) => (
  <div role="radiogroup" aria-label="Bakgrunnsfarge" style={{ display: "flex", justifyContent: "space-between", maxWidth: 300, ...style }}>
    {TONES.map((t) => <button key={t.id} role="radio" aria-checked={t.id === value} aria-label={t.name} title={t.name} onClick={() => onChange(t.id)} style={{ width: 44, height: 44, padding: 5, border: "none", background: "none", cursor: "pointer", flexShrink: 0 }}>
      <span style={{ display: "block", boxSizing: "border-box", width: 34, height: 34, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.32)", background: "linear-gradient(150deg, rgba(" + t.glow[2] + ",0.75), rgba(" + t.glow[2] + ",0) 70%), " + t.base[1], boxShadow: t.id === value ? "0 0 0 2px #29282C, 0 0 0 4px #fff" : "none" }} />
    </button>)}
  </div>
);

function Overlay({ urls, hint, onClose, children }) {
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const before = document.body.style.overflow;
    document.addEventListener("keydown", key); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = before; };
  }, []);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Del bildet" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(10,9,11,0.72)", overflowY: "auto", display: "flex", fontFamily: FONT, color: T1 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...solidGlass, borderRadius: 26, padding: 20, margin: "auto", width: "min(calc(100% - 32px), 380px)", boxSizing: "border-box" }}>
        <div style={{ display: "flex", gap: 12, overflowX: "auto", justifyContent: urls.length > 1 ? "flex-start" : "center", minHeight: "min(52vh, 480px)" }}>
          {urls.map((u, i) => <img key={u} src={u} alt={"Bilde " + (i + 1) + " av " + urls.length} style={{ height: "min(52vh, 480px)", borderRadius: 16, border: "1px solid " + EDGE, flexShrink: 0 }} />)}
        </div>
        {hint && <div role="status" style={{ fontSize: 14, lineHeight: 1.5, textAlign: "center", marginTop: 14 }}>{hint}</div>}
        {children}
        <button onClick={onClose} style={{ ...secondary, width: "100%", marginTop: 8 }}>Lukk</button>
      </div>
    </div>, document.body);
}
const HOLD = "Hold fingeren på bildet for å lagre det. Så kan du legge det ut på Instagram.";
const MULTI = (n) => n > 1 ? " Det er " + n + " bilder. Hold på ett om gangen." : "";

// Ett løp som bilde: nedtelling før løpet, sluttid etterpå
export function ShareOne({ name, item, today, onClose }) {
  const done = finished(item), days = Math.round((new Date(item.date + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
  const [goal, setGoal] = useState(done);
  const [tone, setTone] = useTone();
  const [hint, setHint] = useState("");
  const { files, urls, failed } = useImages(() => {
    const stats = [];
    if (done && item.pace) stats.push([item.pace, "per km"]);
    if (goal && item.goal) stats.push([item.goal, "målet mitt"]);
    return drawRace({ tone, name, race: item.name, line: [item.dateText, item.location, item.distance].filter(Boolean).join(" · "), stats,
      ...(done ? { label: "Sluttid", big: item.result } : days < 1 ? { big: "I dag" } : { big: String(days), unit: days === 1 ? "dag igjen" : "dager igjen" }) });
  }, done ? "resultat" : "nedtelling", [goal, tone]);
  return (
    <Overlay urls={urls} hint={failed ? "Kunne ikke lage bildet. Prøv igjen." : hint} onClose={onClose}>
      <Tones value={tone} onChange={setTone} style={{ margin: "14px auto 0" }} />
      {item.goal && <div style={{ marginTop: 6 }}><Tick on={goal} onChange={() => setGoal(!goal)}>Vis målet mitt ({item.goal})</Tick></div>}
      <button disabled={!files} onClick={async () => { if (await shareFiles(files) === "hold") setHint(HOLD); }} style={{ ...primary, width: "100%", marginTop: 14, opacity: files ? 1 : 0.5 }}>{onPhone() ? "Del bildet" : "Last ned bildet"}</button>
    </Overlay>
  );
}

// Boksen på egen profil. items: alle løpene mine, med det som skal stå på bildet.
export default function ShareSeason({ userId, name, isPrivate, items, today, toast, onInvite }) {
  const thisYear = Number(today.slice(0, 4));
  const options = useMemo(() => {
    const year = (x) => Number(x.date.slice(0, 4)), uniq = (l) => [...new Set(l)];
    const seasons = uniq(items.filter((x) => x.date >= today).map(year)).sort();
    const results = uniq(items.filter((x) => x.date <= today && finished(x)).map(year)).sort().reverse().slice(0, 2);
    // Fra november er det neste års sesong folk vil vise
    const late = today.slice(5) >= "11-01" && seasons.includes(thisYear + 1);
    if (late) seasons.sort((a, b) => (b === thisYear + 1) - (a === thisYear + 1));
    return seasons.map((y) => ({ id: "s" + y, kind: "sesong", year: y })).concat(results.map((y) => ({ id: "r" + y, kind: "resultater", year: y })));
  }, [items, today]);
  const [pick, setPick] = useState(null);
  const [prefs, setPrefs] = useState({ token: null, slug: null, hidden: [], show_goals: false });
  const [address, setAddress] = useState(null); // det som skrives i feltet for egen adresse
  const [addressError, setAddressError] = useState("");
  const [ready, setReady] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [preview, setPreview] = useState(false);
  const [hint, setHint] = useState("");
  const [tone, setTone] = useTone();
  useEffect(() => {
    let gone = false;
    supabase.from("shared_plans").select("*").eq("user_id", userId).then(({ data }) => { if (gone) return; if (data && data[0]) setPrefs({ ...data[0], hidden: data[0].hidden || [] }); setReady(true); }, () => { if (!gone) setReady(true); });
    return () => { gone = true; };
  }, [userId]);

  const opt = options.find((o) => o.id === pick) || options[0];
  const season = opt && opt.kind === "sesong";
  const all = !opt ? [] : items.filter((x) => Number(x.date.slice(0, 4)) === opt.year && (season || finished(x))).sort((a, b) => a.date.localeCompare(b.date));
  const shown = all.filter((x) => !prefs.hidden.includes(x.id));
  const rows = shown.map((x) => ({ date: x.date, name: x.name, sub: [x.distance, season && prefs.show_goals && x.goal ? "mål " + x.goal : ""].filter(Boolean).join(" · "), right: season ? "" : x.result }));
  const key = JSON.stringify([opt && opt.id, name, rows]);
  const { files, urls, failed } = useImages(() => drawList({ title: season ? "Min sesong" : "Mine resultater", year: opt ? opt.year : "", name, rows, tone }), (season ? "sesong-" : "resultater-") + (opt ? opt.year : ""), [key, tone]);
  if (!opt) return null;

  const save = async (next, quiet) => {
    const before = prefs;
    setPrefs(next);
    const { error } = await supabase.from("shared_plans").upsert({ user_id: userId, token: next.token, hidden: next.hidden, show_goals: next.show_goals, ...(next.slug !== before.slug ? { slug: next.slug } : {}), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) { setPrefs(before); if (!quiet) toast("Kunne ikke lagre. Prøv igjen."); return quiet ? error : false; }
    return quiet ? null : true;
  };
  const copy = async (p) => { try { await navigator.clipboard.writeText(planUrl(p)); return true; } catch { return false; } };
  const copied = "Lenken er kopiert. Lim den inn med lenkeklistremerket på Instagram.";
  const turnOn = async () => {
    const token = newToken(), writing = copy({ ...prefs, token }); // kopieres før vi venter på databasen, ellers sier iPhone nei
    setAsking(false);
    const saved = await save({ ...prefs, token });
    if (saved) toast(await writing ? copied : "Lenken er på. Trykk «Kopier lenke» én gang til.", 4500);
  };
  // Egen adresse, for eksempel startlista.no/martin. Den slår også på lenken.
  const saveAddress = async (e) => {
    e.preventDefault();
    const slug = ownAddress("/" + address);
    if (!slug) { setAddressError(address.length < 3 ? "Bruk minst tre tegn." : "Den adressen kan ikke brukes. Prøv en annen."); return; }
    const error = await save({ ...prefs, slug, token: prefs.token || newToken() }, true);
    if (error) { setAddressError(error.code === "23505" ? "Den adressen er opptatt. Prøv en annen." : error.code === "23514" ? "Den adressen kan ikke brukes. Prøv en annen." : "Kunne ikke lagre. Prøv igjen."); return; }
    setAddress(null);
    toast("startlista.no/" + slug + " er din", 4500);
  };
  const share = async () => { const r = await shareFiles(files); if (r === "hold") { setHint(HOLD + MULTI(files.length)); setPreview(true); } if (r === "lastet") toast(files.length > 1 ? "Bildene er lastet ned" : "Bildet er lastet ned"); };
  const small = { fontFamily: FONT, fontSize: 13, color: T2, background: "none", border: "none", padding: "6px 0", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 };
  const live = prefs.token && !isPrivate;
  return (
    <section aria-label="Del sesongen" style={{ ...glass, borderRadius: 22, padding: "18px 20px", marginBottom: 14, boxSizing: "border-box" }}>
      {options.length > 1 && <div className="chips" role="group" aria-label="Hva vil du dele?" style={{ display: "flex", gap: 8, overflowX: "auto", scrollbarWidth: "none", margin: "-4px -20px 14px", padding: "4px 20px" }}>{options.map((o) => <Chip key={o.id} on={o.id === opt.id} onClick={() => { setPick(o.id); setAsking(false); }}>{o.kind === "sesong" ? "Sesongen " : "Resultater "}{o.year}</Chip>)}</div>}
      <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
        <button aria-label="Se bildet" onClick={() => { setHint(""); setPreview(true); }} disabled={!urls.length} style={{ width: 94, aspectRatio: "9 / 16", padding: 0, borderRadius: 12, border: "1px solid rgba(255,255,255,0.28)", background: "rgba(255,255,255,0.06)", overflow: "hidden", flexShrink: 0, cursor: "pointer" }}>{urls[0] && <img src={urls[0]} alt="" style={{ width: "100%", height: "100%", display: "block", objectFit: "cover" }} />}</button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.2, margin: 0 }}>{season ? "Del sesongen din" : "Del resultatene dine"}</h2>
          <div style={{ fontSize: 13, color: T2, lineHeight: 1.45, margin: "6px 0 14px" }}>{failed ? "Kunne ikke lage bildet. Last siden på nytt." : season ? "Vis hva du skal løpe i " + opt.year + "." : "Vis hva du fikk til i " + opt.year + "."}</div>
          <button onClick={share} disabled={!files || !shown.length} style={{ ...primary, width: "100%", padding: "11px 0", opacity: files && shown.length ? 1 : 0.5 }}>{onPhone() ? (urls.length > 1 ? "Del bildene" : "Del bildet") : urls.length > 1 ? "Last ned bildene" : "Last ned bildet"}</button>
          {season && <button disabled={!ready} onClick={async () => { if (isPrivate) toast("Kontoen din er privat. Da kan lenken ikke brukes, men bildet kan du dele.", 4500); else if (prefs.token) toast(await copy(prefs) ? copied : planUrl(prefs), 4500); else setAsking(true); }} style={{ ...secondary, width: "100%", padding: "11px 0", marginTop: 8 }}>Kopier lenke</button>}
        </div>
      </div>
      <Tones value={tone} onChange={setTone} style={{ margin: "14px 0 0 -5px" }} />
      {season && !isPrivate && ready && !asking && address === null && (
        <button onClick={() => { setAddressError(""); setAddress(prefs.slug || toAddress(name.split(" ")[0])); }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, width: "100%", textAlign: "left", fontFamily: FONT, color: T1, background: "rgba(255,255,255,0.06)", border: "1px solid " + LINE, borderRadius: 16, padding: "12px 16px", marginTop: 14, cursor: "pointer" }}>
          <span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>{prefs.slug && live ? "startlista.no/" + prefs.slug : "Få din egen adresse"}</span><span style={{ display: "block", fontSize: 12, color: T2, marginTop: 2 }}>{prefs.slug && live ? "Legg den i profilen på Instagram eller Strava" : "Som startlista.no/" + (toAddress(name.split(" ")[0]) || "navn")}</span></span>
          <span style={{ fontSize: 13, color: T2, flexShrink: 0 }}>{prefs.slug && live ? "Endre" : "›"}</span>
        </button>
      )}
      {address !== null && (
        <form onSubmit={saveAddress} style={{ border: "1px solid " + EDGE, borderRadius: 16, padding: "14px 16px", marginTop: 14 }}>
          <label htmlFor="egen-adresse" style={{ fontSize: 14, fontWeight: 600 }}>Din egen adresse</label>
          <div style={{ display: "flex", alignItems: "center", border: "1px solid " + (addressError ? DANGER : EDGE), borderRadius: 14, background: "rgba(12,11,13,0.28)", padding: "0 14px", marginTop: 10 }}><span style={{ fontSize: 16, color: T2 }}>startlista.no/</span><input id="egen-adresse" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={address} onChange={(e) => { setAddress(toAddress(e.target.value)); setAddressError(""); }} style={{ fontFamily: FONT, fontSize: 16, color: "#fff", background: "none", border: "none", outline: "none", padding: "13px 0", flex: 1, minWidth: 0 }} /></div>
          {addressError && <div role="alert" style={{ fontSize: 13, color: DANGER, marginTop: 8 }}>{addressError}</div>}
          <div style={{ fontSize: 13, color: T2, lineHeight: 1.5, marginTop: 10 }}>Alle som har adressen, kan se navnet ditt og de kommende løpene dine, også uten konto. Du kan slå den av når du vil.</div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}><button type="submit" style={{ ...primary, fontSize: 13, padding: "9px 18px" }}>Lagre</button><button type="button" onClick={() => setAddress(null)} style={{ ...secondary, fontSize: 13, padding: "9px 18px" }}>Avbryt</button></div>
        </form>
      )}
      {asking && (
        <div style={{ border: "1px solid " + EDGE, borderRadius: 16, padding: "14px 16px", marginTop: 14 }}>
          <div style={{ fontSize: 14, lineHeight: 1.5 }}>Alle som har lenken, kan se navnet ditt og de kommende løpene dine, også uten konto. Du kan slå den av når du vil.</div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}><button onClick={turnOn} style={{ ...primary, fontSize: 13, padding: "9px 18px" }}>Slå på og kopier</button><button onClick={() => setAsking(false)} style={{ ...secondary, fontSize: 13, padding: "9px 18px" }}>Avbryt</button></div>
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 16px", marginTop: 10 }}>
        <button aria-expanded={choosing} onClick={() => setChoosing(!choosing)} disabled={!ready} style={small}>{choosing ? "Ferdig" : "Velg hva som vises"}</button>
        {onInvite && !choosing && <button onClick={onInvite} style={small}>Inviter en venn</button>}
        {season && live && <button onClick={async () => { if (await save({ ...prefs, token: null })) toast("Lenken er slått av. Den virker ikke lenger."); }} style={small}>Lenken er på. Slå av</button>}
      </div>
      {choosing && (
        <div style={{ borderTop: "1px solid " + LINE, marginTop: 8, paddingTop: 6 }}>
          {all.map((x) => <Tick key={x.id} on={!prefs.hidden.includes(x.id)} onChange={() => save({ ...prefs, hidden: prefs.hidden.includes(x.id) ? prefs.hidden.filter((h) => h !== x.id) : prefs.hidden.concat(x.id) })}>{x.name} <span style={{ color: T2 }}>{x.dateText}</span></Tick>)}
          {season && <div style={{ borderTop: "1px solid " + LINE, marginTop: 6, paddingTop: 6 }}><Tick on={prefs.show_goals} onChange={() => save({ ...prefs, show_goals: !prefs.show_goals })}>Vis tidsmålene mine</Tick></div>}
          {season && <div style={{ fontSize: 12, color: T3, lineHeight: 1.45, paddingTop: 4 }}>Gjelder både bildet og lenken. Tidsmål vises på bildet når du har inntil åtte løp.</div>}
        </div>
      )}
      {preview && <Overlay urls={urls} hint={hint} onClose={() => setPreview(false)}><Tones value={tone} onChange={setTone} style={{ margin: "14px auto 0" }} /><button onClick={share} disabled={!files || !shown.length} style={{ ...primary, width: "100%", marginTop: 14 }}>{onPhone() ? "Del" : "Last ned"}</button></Overlay>}
    </section>
  );
}
