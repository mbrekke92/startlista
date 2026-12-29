import { useState, useEffect } from "react";
import { supabase } from "./supabase.js";
import Auth from "./Auth.jsx";
import Landing from "./Landing.jsx";
import Main from "./Main.jsx";
import Privacy from "./Privacy.jsx";
import NewPassword from "./NewPassword.jsx";
import Plan from "./Plan.jsx";
import { Backdrop, FONT } from "./theme.jsx";
import { loadSession, rememberSession } from "./session.js";

// Lenkene i e-postene fra oss ender her. Leses før Supabase rydder adressen.
const arrival = (() => {
  const hash = new URLSearchParams(window.location.hash.slice(1)), query = new URLSearchParams(window.location.search);
  const get = (k) => hash.get(k) || query.get(k);
  const reset = window.location.pathname === "/reset" || get("type") === "recovery";
  return { reset, broken: !!(get("error_code") || get("error")) };
})();

const planToken = () => { const m = window.location.pathname.match(/^\/plan\/([A-Za-z0-9]{16,32})\/?$/); return m ? m[1] : null; };

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAuth, setShowAuth] = useState(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [recovering, setRecovering] = useState(arrival.reset);
  const [plan, setPlan] = useState(planToken);

  useEffect(() => {
    // Check if URL is /personvern
    if (window.location.pathname === "/personvern") {
      setShowPrivacy(true);
    }

    loadSession().catch(() => null).then((session) => {
      if (session) setSession(session);
      // Lenken er brukt eller for gammel: si fra, og la dem be om en ny med én gang
      else if (arrival.reset || arrival.broken) {
        window.history.replaceState({}, "", "/");
        setShowAuth(arrival.reset ? { mode: "forgot", notice: "Lenken er brukt eller har gått ut. Skriv inn e-posten din, så sender vi en ny." }
          : { mode: "login", notice: "Lenken er brukt eller har gått ut. Prøv å logge inn. Er ikke kontoen bekreftet, kan du få en ny e-post her." });
      }
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      rememberSession(_event, session);
      if (_event === "PASSWORD_RECOVERY") setRecovering(true);
      if (session) setShowAuth(null);
    });
    return () => subscription.unsubscribe();
  }, []);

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

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, color: "#fff", fontSize: 20, fontWeight: 700, letterSpacing: "-0.5px" }}><Backdrop />startlista</div>
    );
  }

  if (showPrivacy) {
    return <Privacy onBack={() => { setShowPrivacy(false); window.history.pushState({}, "", plan ? "/plan/" + plan : "/"); }} />;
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
