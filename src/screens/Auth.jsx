import { useState } from "react";
import { supabase } from "../supabaseClient";
import { createBusiness, noticeShop } from "../lib/data.js";
import { readLogin } from "../lib/login.js";
import { Panel } from "./Shell.jsx";

export default function Auth({ mode, setMode, onAuthed, openAccount }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password || (signup && !name.trim())) return setError("Fill in all the boxes.");
    const login = readLogin(email);
    if (!login) return setError("That email or phone number doesn't look right.");
    setBusy(true);
    try {
      if (signup) {
        const { data, error: signUpError } = await supabase.auth.signUp({ email: login, password });
        if (signUpError) throw signUpError;
        let userId = data.user?.id;

        if (!data.session) {
          const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email: login, password });
          if (signInError) throw new Error("Check your email to confirm your account, then log in.");
          userId = signInData.user.id;
        }
        if (!userId) throw new Error("Something went wrong creating your account. Try logging in instead.");
        const biz = await createBusiness(userId, name.trim());
        noticeShop(biz.slug);
        onAuthed(biz.slug);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: login, password });
        if (signInError) throw signInError;
        const opened = await openAccount(data.user);
        if (!opened) throw new Error("No business found for this account.");
      }
    } catch (err) {
      setError(/fetch|network|load failed/i.test(err.message) ? "Couldn't connect. Check your signal and try again." : err.message || "Something went wrong.");
      setBusy(false);
    }
  };

  return (
    <Panel title={signup ? "Create your account" : "Log in"}>
      <form className="form" onSubmit={submit}>
        {signup && (
          <label className="field"><span>Business name</span>
            <input className="input" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label className="field"><span>Email or phone number</span>
          <input className="input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field"><span>Password</span>
          <input className="input" type="password" autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--wide" disabled={busy}>
          {busy && <span className="spin" />}{signup ? "Create account" : "Log in"}
        </button>
        {signup && (
          <p className="form__small">
            By creating an account you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.
          </p>
        )}
      </form>
      <p className="form__swap">
        {signup ? "Already have an account? " : "New here? "}
        <button type="button" className="link" onClick={() => { setError(""); setMode(signup ? "login" : "signup"); }}>{signup ? "Log in" : "Create an account"}</button>
      </p>
    </Panel>
  );
}
