import { useState, useEffect, lazy, Suspense } from "react";
import Landing from "./Landing.jsx";
import { Backdrop, FONT } from "./theme.jsx";
import { storageKey } from "./config.js";
import { ownAddress } from "./link.js";

// Forsiden for gjester er med fra start. Resten hentes når det trengs, så siden åpner raskere.
let started = null;
const login = () => (started = started || Promise.all([import("./session.js"), import("./supabase.js"), import("./data.js")]).then(([s, b, d]) => ({ ...s, supabase: b.supabase, loadEarly: d.loadEarly })).catch((e) => { started = null; throw e; }));
const mainPage = () => import("./Main.jsx");
// En side som hentes for seg. Er den alt hentet, vises den uten ventebilde imellom.
function later(load) {
  let ready = null;
  const get = () => load().then((m) => { ready = m.default; return m; });
  const Slow = lazy(get);
  const Part = (props) => { const [C] = useState(() => ready || Slow); return <C {...props} />; };
  Part.fetch = () => get().catch(() => {});
  return Part;
}
// Innloggingen må være i gang før noen kan logge inn, så den blir husket
const Auth = later(() => Promise.all([import("./Auth.jsx"), login()]).then(([m]) => m));
const Main = later(mainPage);
const Privacy = lazy(() => import("./Privacy.jsx"));
const NewPassword = lazy(() => import("./NewPassword.jsx"));
const Plan = lazy(() => import("./Plan.jsx"));

// Lenkene i e-postene fra oss ender her. Leses før innloggingen rydder adressen.
const arrival = (() => {
  const hash = new URLSearchParams(window.location.hash.slice(1)), query = new URLSearchParams(window.location.search);
  const get = (k) => hash.get(k) || query.get(k);
  const reset = window.location.pathname === "/reset" || get("type") === "recovery";
  return { reset, broken: !!(get("error_code") || get("error")), token: !!(get("access_token") || get("code")) };
})();

// Er det tegn til at man er innlogget, ventes det på svar. Ellers vises forsiden med én gang.
const maybeLoggedIn = (() => {
  if (arrival.reset || arrival.broken || arrival.token || /(^|; )sl_known=1/.test(document.cookie)) return true;
  try { return !!window.localStorage.getItem(storageKey); } catch { return false; }
})();
if (maybeLoggedIn) { login().catch(() => {}); Main.fetch(); }

const planToken = () => { const m = window.location.pathname.match(/^\/plan\/([A-Za-z0-9]{16,32})\/?$/); return m ? m[1] : ownAddress(window.location.pathname); };

const Waiting = () => <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, color: "#fff", fontSize: 20, fontWeight: 700, letterSpacing: "-0.5px" }}><Backdrop />startlista</div>;

export default function App() { return <Suspense fallback={<Waiting />}><Page /></Suspense>; }

function Page() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(maybeLoggedIn);
  const [showAuth, setShowAuth] = useState(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [recovering, setRecovering] = useState(arrival.reset);
  const [plan, setPlan] = useState(planToken);

  useEffect(() => {
    // Check if URL is /personvern
    if (window.location.pathname === "/personvern") {
      setShowPrivacy(true);
    }

    let gone = false, stop = null;
    login().then(({ loadSession, rememberSession, loadEarly, supabase }) => {
      if (gone) return;
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) loadEarly(session.user.id);
        setSession(session);
        rememberSession(_event, session);
        if (_event === "PASSWORD_RECOVERY") setRecovering(true);
        if (session) setShowAuth(null);
      });
      stop = () => subscription.unsubscribe();
      return loadSession().catch(() => null).then((session) => {
        if (gone) return;
        if (session) { loadEarly(session.user.id); setSession(session); }
        // Lenken er brukt eller for gammel: si fra, og la dem be om en ny med én gang
        else if (arrival.reset || arrival.broken) {
          window.history.replaceState({}, "", "/");
          setShowAuth(arrival.reset ? { mode: "forgot", notice: "Lenken er brukt eller har gått ut. Skriv inn e-posten din, så sender vi en ny." }
            : { mode: "login", notice: "Lenken er brukt eller har gått ut. Prøv å logge inn. Er ikke kontoen bekreftet, kan du få en ny e-post her." });
        }
        setLoading(false);
      });
    }).catch(() => { if (!gone) setLoading(false); });
    return () => { gone = true; if (stop) stop(); };
  }, []);

  // Gjester: hent innloggingssiden mens de ser på forsiden, og siden på innsiden når de er i gang med å logge inn
  useEffect(() => { if (!loading && !session) (showAuth ? Main : Auth).fetch(); }, [loading, session, showAuth]);

  // Listen for navigation to /personvern
  useEffect(() => {
    const handleClick = (e) => {
      const link = e.target.closest("a");
      if (link && link.getAttribute("href") === "/personvern") {
        e.preventDefault();
        setShowPrivacy(true);
        window.history.pushState({}, "", "/personvern");
      }
    };
    const handlePop = () => {
      setShowPrivacy(window.location.pathname === "/personvern");
      setPlan(planToken());
    };
    document.addEventListener("click", handleClick);
    window.addEventListener("popstate", handlePop);
    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("popstate", handlePop);
    };
  }, []);

  if (loading) return <Waiting />;

  if (showPrivacy) {
    return <Privacy onBack={() => { setShowPrivacy(false); window.history.pushState({}, "", plan ? (plan.length >= 16 && /^[A-Za-z0-9]+$/.test(plan) ? "/plan/" : "/") + plan : "/"); }} />;
  }

  // Kommer fra lenken i «glemt passord»-e-posten
  if (recovering && session) return <NewPassword onDone={() => { window.history.replaceState({}, "", "/"); setRecovering(false); }} />;
  if (plan) {
    const leave = () => { window.history.replaceState({}, "", "/"); window.scrollTo(0, 0); setPlan(null); };
    return <Plan token={plan} loggedIn={!!session} onHome={leave} onStart={(mode) => { leave(); setShowAuth({ mode }); }} />;
  }
  if (session) return <Main session={session} />;
  if (showAuth) return <Auth initialMode={showAuth.mode} race={showAuth.race} notice={showAuth.notice} onBack={() => setShowAuth(null)} />;
  return <Landing onGetStarted={(mode, race) => { window.scrollTo(0, 0); setShowAuth({ mode, race }); }} />;
}
