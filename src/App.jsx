import { useState, useEffect } from "react";
import { supabase } from "./supabase.js";
import Auth from "./Auth.jsx";
import Landing from "./Landing.jsx";
import Main from "./Main.jsx";
import Privacy from "./Privacy.jsx";
import NewPassword from "./NewPassword.jsx";
import { Backdrop, FONT } from "./theme.jsx";
import { loadSession, rememberSession } from "./session.js";

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAuth, setShowAuth] = useState(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [recovering, setRecovering] = useState(window.location.pathname === "/reset");

  useEffect(() => {
    // Check if URL is /personvern
    if (window.location.pathname === "/personvern") {
      setShowPrivacy(true);
    }

    loadSession().catch(() => null).then((session) => {
      if (session) setSession(session);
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
    return <Privacy onBack={() => { setShowPrivacy(false); window.history.pushState({}, "", "/"); }} />;
  }

  // Kommer fra lenken i «glemt passord»-e-posten
  if (recovering && session) return <NewPassword onDone={() => { window.history.replaceState({}, "", "/"); setRecovering(false); }} />;
  if (session) return <Main session={session} />;
  if (showAuth) return <Auth initialMode={showAuth.mode} race={showAuth.race} onBack={() => setShowAuth(null)} />;
  return <Landing onGetStarted={(mode, race) => { window.scrollTo(0, 0); setShowAuth({ mode, race }); }} />;
}
