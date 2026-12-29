import { useState } from "react";
import { supabase } from "./supabase.js";
import { Screen, T2, DANGER, primary, input } from "./theme.jsx";

export default function NewPassword({ onDone }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setError("");
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) setError("Kunne ikke lagre passordet. Prøv et annet, eller be om en ny lenke.");
    else onDone();
  };

  return (
    <Screen>
      <form onSubmit={save}>
        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.4px", marginBottom: 26 }}>startlista</div>
        <h1 style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.03em", margin: "0 0 22px" }}>Velg nytt passord</h1>
        <label htmlFor="new-password" style={{ display: "block", fontSize: 12, fontWeight: 500, color: T2, marginBottom: 6 }}>Nytt passord (minst 6 tegn)</label>
        <input id="new-password" type="password" autoComplete="new-password" value={password} minLength={6} required autoFocus onChange={(e) => setPassword(e.target.value)} style={input} />
        {error && <div role="alert" style={{ fontSize: 13, color: DANGER, marginTop: 10 }}>{error}</div>}
        <button type="submit" disabled={saving} style={{ ...primary, width: "100%", fontSize: 15, padding: "13px", marginTop: 16, opacity: saving ? 0.6 : 1 }}>{saving ? "Lagrer..." : "Lagre passord"}</button>
      </form>
    </Screen>
  );
}
