import { useState } from "react";
import { supabase } from "../supabaseClient";
import { readLogin } from "../lib/login.js";
import { Panel } from "./Shell.jsx";

// Log in only. Accounts are made on the admin page, after a shop books a free trial at /trial.
export default function Auth({ openAccount }) {
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!who.trim() || !password) return setError("Fill in all the boxes.");
    const login = readLogin(who);
    if (!login) return setError("That email or phone number doesn't look right.");
    setBusy(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: login, password });
      if (signInError) throw signInError;
      if (!(await openAccount(data.user))) throw new Error("No business found for this account.");
    } catch (err) {
      setError(/fetch|network|load failed/i.test(err.message) ? "Couldn't connect. Check your signal and try again." : err.message || "Something went wrong.");
      setBusy(false);
    }
  };

  return (
    <Panel title="Log in">
      <form className="form" onSubmit={submit}>
        <label className="field"><span>Email or phone number</span>
          <input className="input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={who} onChange={(e) => setWho(e.target.value)} />
        </label>
        <label className="field"><span>Password</span>
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--wide" disabled={busy}>{busy && <span className="spin" />}Log in</button>
      </form>
      <p className="form__swap"><a className="link" href="/forgot">Forgot your password?</a></p>
      <p className="form__swap form__swap--near">New here? <a className="link" href="/trial">Book a free trial</a></p>
    </Panel>
  );
}
