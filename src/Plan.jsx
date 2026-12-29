import { useState, useEffect } from "react";
import { supabase } from "./supabase.js";
import { racePath } from "./link.js";
import { Backdrop, FONT, T1, T2, T3, LINE, glass, primary, secondary, eyebrow, bigNumber } from "./theme.jsx";

const MONTHS = ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"];

// Siden en løper deler selv: startlista.no/plan/… Vises også uten konto.
export default function Plan({ token, loggedIn, onStart, onHome }) {
  const [plan, setPlan] = useState(undefined);
  useEffect(() => {
    let gone = false;
    const meta = document.createElement("meta");
    meta.name = "robots"; meta.content = "noindex"; document.head.appendChild(meta);
    supabase.rpc("public_plan", { p_token: token }).then(({ data, error }) => { if (!gone) setPlan(error ? "feil" : data || null); }, () => { if (!gone) setPlan("feil"); });
    return () => { gone = true; meta.remove(); };
  }, [token]);
  const ok = plan && plan !== "feil";
  const races = ok ? plan.races : [];
  const years = [...new Set(races.map((r) => r.date.slice(0, 4)))];
  return (
    <div style={{ minHeight: "100vh", fontFamily: FONT, color: T1 }}>
      <Backdrop />
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "calc(18px + env(safe-area-inset-top)) 16px 48px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px" }}>
          <button onClick={onHome} style={{ fontFamily: FONT, color: T1, background: "none", border: "none", padding: 0, fontWeight: 700, fontSize: 18, letterSpacing: "-0.5px", cursor: "pointer" }}>startlista</button>
          {!loggedIn && <button onClick={() => onStart("login")} style={{ ...secondary, fontSize: 13, padding: "9px 20px" }}>Logg inn</button>}
        </div>
        {plan === undefined && <div aria-busy="true" style={{ height: 420 }} />}
        {plan !== undefined && !ok && (
          <div style={{ padding: "70px 4px 0" }}>
            <h1 style={{ fontSize: 34, fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.12, margin: "0 0 12px" }}>{plan === "feil" ? "Kunne ikke hente planen" : "Denne lenken er slått av"}</h1>
            <p style={{ fontSize: 15, color: T2, lineHeight: 1.55, margin: "0 0 24px" }}>{plan === "feil" ? "Sjekk nettet, og last siden på nytt." : "Løperen deler ikke planen sin lenger, eller lenken er skrevet feil."}</p>
            <button onClick={onHome} style={primary}>Til startlista</button>
          </div>
        )}
        {ok && (
          <>
            <h1 style={{ fontSize: "clamp(38px, 10.5vw, 54px)", fontWeight: 500, letterSpacing: "-0.045em", lineHeight: 1.04, margin: "44px 4px 0", overflowWrap: "anywhere" }}>{plan.first_name} {plan.last_name} <span style={{ color: T3 }}>skal løpe dette.</span></h1>
            <div style={{ fontSize: 15, color: T2, margin: "14px 4px 24px" }}>{races.length === 1 ? "1 kommende løp" : races.length + " kommende løp"}</div>
            {!races.length && <section style={{ ...glass, borderRadius: 22, padding: "20px", fontSize: 15, color: T2 }}>Ingen planlagte løp akkurat nå.</section>}
            {years.map((y) => (
              <section key={y} style={{ ...glass, borderRadius: 22, padding: "18px 20px 6px", marginBottom: 14 }}>
                <h2 style={{ ...eyebrow, marginBottom: 4 }}>{y}</h2>
                {races.filter((r) => r.date.startsWith(y)).map((r, i) => (
                  <a key={r.id} href={racePath(r.id)} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderTop: i ? "1px solid " + LINE : "none", color: T1, textDecoration: "none" }}>
                    <span style={{ width: 34, textAlign: "center", flexShrink: 0 }}><span style={{ ...bigNumber, fontSize: 23, display: "block" }}>{Number(r.date.slice(8))}</span><span style={{ fontSize: 11, color: T2 }}>{MONTHS[Number(r.date.slice(5, 7)) - 1]}</span></span>
                    <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 600, letterSpacing: "-0.2px" }}>{r.name.trim()}</span><span style={{ display: "block", fontSize: 12, color: T2, marginTop: 2 }}>{[(r.location || "").trim(), r.event || r.distance, r.goal ? (/^Etappe/.test(r.goal) ? r.goal : "mål " + r.goal) : ""].filter(Boolean).join(" · ")}</span></span>
                    <span aria-hidden="true" style={{ color: T3 }}>›</span>
                  </a>
                ))}
              </section>
            ))}
            <section style={{ ...glass, borderRadius: 22, padding: "24px 22px", marginTop: 14 }}>
              <h2 style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.15, margin: "0 0 8px" }}>Hva er ditt neste løp?</h2>
              <p style={{ fontSize: 14, color: T2, lineHeight: 1.55, margin: "0 0 18px" }}>{loggedIn ? "Legg inn løpene dine, og del sesongen din du også." : "Lag din egen plan, og se hvem andre som skal løpe det samme. Gratis, og tar under ett minutt."}</p>
              <button onClick={() => loggedIn ? onHome() : onStart("register")} style={{ ...primary, fontSize: 15, padding: "13px 28px" }}>{loggedIn ? "Til startlista" : "Lag din egen"}</button>
            </section>
          </>
        )}
        <footer style={{ padding: "28px 4px 0", fontSize: 12, color: T2 }}>startlista.no · <a href="/personvern" style={{ color: T2 }}>Personvern</a></footer>
      </div>
    </div>
  );
}
