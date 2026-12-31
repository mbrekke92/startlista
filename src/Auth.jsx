import { useState } from "react";
import { supabase } from "./supabase.js";
import { capitalizeName } from "./text.js";
import { confirmPath } from "./link.js";
import { Screen, FONT, ACCENT, T2, DANGER, ACCENT_SOFT, primary, secondary, input } from "./theme.jsx";

const FYLKER = ["Agder", "Akershus", "Buskerud", "Finnmark", "Innlandet", "Møre og Romsdal", "Nordland", "Oslo", "Rogaland", "Telemark", "Troms", "Trøndelag", "Vestfold", "Vestland", "Østfold"];

// Supabase svarer på engelsk
const norwegian = (error) => {
  const m = (error && error.message) || "";
  if (/invalid login/i.test(m)) return "Feil e-post eller passord";
  if (/not confirmed/i.test(m)) return "Du må bekrefte e-postadressen først. Se etter e-posten fra oss, også i søppelposten.";
  if (/expired or is invalid|otp/i.test(m)) return "Koden stemmer ikke, eller den har gått ut. Prøv igjen, eller få en ny.";
  if (/already registered/i.test(m)) return "Det finnes allerede en konto med denne e-postadressen. Logg inn, eller velg «Glemt passord».";
  if (/email rate limit/i.test(m)) return "Mange ber om e-post akkurat nå. Prøv igjen om en liten stund.";
  if (/security purposes|rate limit|too many/i.test(m)) return "Vent et minutt, og prøv igjen.";
  if (/password/i.test(m)) return "Passordet er for enkelt. Velg et lengre eller mindre vanlig passord.";
  if (/email/i.test(m)) return "Sjekk at e-postadressen er riktig skrevet.";
  return "Noe gikk galt. Sjekk nettet, og prøv igjen.";
};

export default function Auth({ initialMode = "login", race, notice, onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [fylke, setFylke] = useState("");
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [error, setError] = useState(notice || "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [wrongPassword, setWrongPassword] = useState(false);
  const [code, setCode] = useState("");

  const resend = async () => {
    setError(""); setMessage(""); setLoading(true);
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) setError(norwegian(error));
    else { setMessage("Vi har sendt en ny e-post."); setCode(""); setMode("confirm"); }
    setLoading(false);
  };
  // Med koden fra e-posten blir man i samme vindu, også når siden er åpnet inne i Messenger eller Instagram
  const handleCode = async (e) => {
    e.preventDefault();
    setError(""); setMessage(""); setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    if (error) setError(norwegian(error));
    setLoading(false);
  };

  const inputStyle = input;
  const selectStyle = {
    ...inputStyle, appearance: "none", WebkitAppearance: "none",
    backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23FFFFFF' fill-opacity='0.7' d='M6 8L1 3h10z'/%3E%3C/svg%3E\")",
    backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center", paddingRight: 36,
  };
  const labelStyle = { fontFamily: FONT, fontSize: 12, fontWeight: 500, color: T2, marginBottom: 6, display: "block" };
  const hint = { fontSize: 12, color: T2, marginTop: 6 };
  const linkStyle = { fontFamily: FONT, fontSize: 13, color: T2, background: "none", border: "none", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 };
  const brand = <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.4px", marginBottom: 26 }}>startlista</div>;
  const title = { fontSize: 28, fontWeight: 500, letterSpacing: "-0.03em", margin: "0 0 22px" };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(""); setMessage(""); setUnconfirmed(false); setWrongPassword(false);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError(norwegian(error)); setUnconfirmed(/not confirmed/i.test(error.message || "")); setWrongPassword(/invalid login/i.test(error.message || "")); }
    setLoading(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError(""); setMessage("");
    if (!acceptPrivacy) { setError("Du må godta personvernerklæringen"); return; }
    if (!firstName.trim() || !lastName.trim() || !fylke) { setError("Alle felt må fylles ut"); return; }
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + confirmPath(), data: { first_name: capitalizeName(firstName), last_name: capitalizeName(lastName), city: fylke, accepted_privacy: true } } });
    setLoading(false);
    if (signUpError) { setError(norwegian(signUpError)); return; }
    // Finnes kontoen fra før, sendes det ingen e-post. Si fra, så ingen blir sittende og vente.
    if (data.user && data.user.identities && !data.user.identities.length) { setError(norwegian({ message: "already registered" })); return; }
    if (!data.session) { setCode(""); setMode("confirm"); }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError(""); setMessage("");
    if (!email) { setError("Skriv inn e-postadressen din"); return; }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset",
    });
    if (error) setError(norwegian(error));
    else setMode("sent");
    setLoading(false);
  };

  const notices = <>
    {error && <div role="alert" style={{ fontSize: 13, lineHeight: 1.45, color: DANGER, background: "rgba(255,120,120,0.12)", padding: "9px 12px", borderRadius: 8 }}>{error}</div>}
    {message && <div role="status" style={{ fontSize: 13, lineHeight: 1.45, color: ACCENT, background: ACCENT_SOFT, padding: "9px 12px", borderRadius: 8 }}>{message}</div>}
  </>;

  if (mode === "sent") {
    return (
      <Screen>
        {brand}
        <h1 style={{ ...title, marginBottom: 10 }}>Sjekk e-posten din</h1>
        <div style={{ fontSize: 15, color: T2, lineHeight: 1.55 }}>Finnes det en konto med <strong style={{ color: "#fff", overflowWrap: "anywhere" }}>{email}</strong>, får du snart en lenke der du velger nytt passord. Etterpå er du logget inn. Finner du den ikke, så se i søppelposten.</div>
        <div style={{ display: "grid", gap: 14, justifyItems: "start", marginTop: 22 }}>
          {notices}
          <button onClick={handleForgotPassword} disabled={loading} style={{ ...secondary, opacity: loading ? 0.6 : 1 }}>Send på nytt</button>
          <button onClick={() => { setMode("forgot"); setError(""); setMessage(""); }} style={{ ...linkStyle, padding: 0 }}>Prøv en annen e-postadresse</button>
          <button onClick={() => { setMode("login"); setError(""); setMessage(""); }} style={{ ...linkStyle, padding: 0 }}>Tilbake til innlogging</button>
        </div>
      </Screen>
    );
  }

  if (mode === "confirm") {
    return (
      <Screen>
        {brand}
        <h1 style={{ ...title, marginBottom: 10 }}>Skriv inn koden</h1>
        <div style={{ fontSize: 15, color: T2, lineHeight: 1.55 }}>Vi har sendt en e-post til <strong style={{ color: "#fff", overflowWrap: "anywhere" }}>{email}</strong>. Skriv inn koden fra den, eller trykk på lenken i den. Finner du den ikke, så se i søppelposten.</div>
        <form onSubmit={handleCode} style={{ marginTop: 22 }}>
          <label htmlFor="kode" style={labelStyle}>Kode fra e-posten</label>
          <input id="kode" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ ...inputStyle, fontSize: 24, letterSpacing: "0.22em", fontVariantNumeric: "tabular-nums" }} autoFocus />
          <button type="submit" disabled={loading || code.length < 6} style={{ ...primary, width: "100%", fontSize: 15, padding: "13px", marginTop: 12, opacity: loading || code.length < 6 ? 0.5 : 1 }}>{loading ? "Vennligst vent..." : "Fortsett"}</button>
        </form>
        <div style={{ display: "grid", gap: 14, justifyItems: "start", marginTop: 20 }}>
          {notices}
          <button onClick={resend} disabled={loading} style={{ ...linkStyle, padding: 0 }}>Send e-posten på nytt</button>
          <button onClick={() => { setMode("register"); setError(""); setMessage(""); }} style={{ ...linkStyle, padding: 0 }}>Feil adresse? Endre den</button>
          <button onClick={() => { setMode("login"); setError(""); setMessage(""); }} style={{ ...linkStyle, padding: 0 }}>Tilbake til innlogging</button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
        {onBack && <button type="button" onClick={onBack} style={{ ...linkStyle, textDecoration: "none", padding: 0, marginBottom: 22 }}>‹ Til forsiden</button>}
        {brand}
        <h1 style={title}>{mode === "login" ? "Logg inn" : mode === "register" ? "Opprett konto" : "Glemt passord"}</h1>
        {mode === "forgot" && <p style={{ fontSize: 14, color: T2, lineHeight: 1.5, margin: "-10px 0 20px" }}>Skriv inn e-posten du registrerte deg med, så sender vi en lenke.</p>}
        {mode === "register" && <p style={{ fontSize: 14, color: T2, lineHeight: 1.5, margin: "-10px 0 20px" }}>{race ? <>Gratis. Etterpå går du rett til <strong style={{ color: "#fff", fontWeight: 600 }}>{race}</strong>.</> : "Gratis, og tar under ett minutt."}</p>}

        <form onSubmit={mode === "forgot" ? handleForgotPassword : mode === "login" ? handleLogin : handleRegister} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mode === "register" && (
            <>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <label htmlFor="fornavn" style={labelStyle}>Fornavn</label>
                  <input id="fornavn" type="text" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} style={inputStyle} required />
                </div>
                <div style={{ flex: 1 }}>
                  <label htmlFor="etternavn" style={labelStyle}>Etternavn</label>
                  <input id="etternavn" type="text" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} style={inputStyle} required />
                </div>
              </div>
              <div>
                <label htmlFor="fylke" style={labelStyle}>Fylke</label>
                <select id="fylke" value={fylke} onChange={(e) => setFylke(e.target.value)} style={selectStyle} required>
                  <option value="">Velg fylke</option>
                  {FYLKER.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
                <div style={hint}>Så du finner løpere i nærheten.</div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="epost" style={labelStyle}>E-post</label>
            <input id="epost" type="email" name="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} required />
            {mode === "register" && <div style={hint}>Til innlogging og viktige meldinger. Vises aldri for andre.</div>}
          </div>

          {mode !== "forgot" && (
            <div>
              <label htmlFor="passord" style={labelStyle}>Passord</label>
              <div style={{ position: "relative" }}>
                <input id="passord" type={showPassword ? "text" : "password"} name="password" autoCapitalize="none" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} style={{ ...inputStyle, paddingRight: 72 }} minLength={6} required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Skjul passord" : "Vis passord"} style={{ ...linkStyle, textDecoration: "none", position: "absolute", right: 4, top: 0, bottom: 0, padding: "0 12px" }}>{showPassword ? "Skjul" : "Vis"}</button>
              </div>
              {mode === "register" && <div style={hint}>Minst 6 tegn.</div>}
            </div>
          )}

          {mode === "register" && (
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: T2, cursor: "pointer" }}>
              <input type="checkbox" checked={acceptPrivacy} onChange={(e) => setAcceptPrivacy(e.target.checked)} style={{ marginTop: 2 }} />
              <span>Jeg godtar <a href="/personvern" target="_blank" style={{ color: ACCENT }}>personvernerklæringen</a></span>
            </label>
          )}

          {notices}
          {mode === "login" && wrongPassword && <button type="button" onClick={() => { setMode("forgot"); setError(""); setMessage(""); }} style={secondary}>Få lenke til nytt passord</button>}
          {mode === "login" && unconfirmed && <button type="button" onClick={resend} disabled={loading} style={secondary}>Send e-posten på nytt</button>}

          <button type="submit" disabled={loading} style={{ ...primary, width: "100%", fontSize: 15, padding: "13px", opacity: loading ? 0.6 : 1, marginTop: 6 }}>
            {loading ? "Vennligst vent..." : mode === "login" ? "Logg inn" : mode === "register" ? "Opprett konto" : "Send lenke"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 20, display: "flex", flexDirection: "column", gap: 8 }}>
          {mode === "login" && (
            <>
              <button onClick={() => { setMode("forgot"); setError(""); setMessage(""); }} style={linkStyle}>Glemt passord?</button>
              <button onClick={() => { setMode("register"); setError(""); setMessage(""); }} style={linkStyle}>Har du ikke konto? Opprett en her</button>
            </>
          )}
          {mode === "register" && (
            <button onClick={() => { setMode("login"); setError(""); setMessage(""); }} style={linkStyle}>Har du allerede konto? Logg inn</button>
          )}
          {mode === "forgot" && (
            <button onClick={() => { setMode("login"); setError(""); setMessage(""); }} style={linkStyle}>Tilbake til innlogging</button>
          )}
        </div>
    </Screen>
  );
}
