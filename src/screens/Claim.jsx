import { useState } from "react";
import { supabase } from "../supabaseClient";
import { callApi } from "../lib/data.js";
import { readLogin, showLogin } from "../lib/login.js";
import { Panel } from "./Shell.jsx";

// First login on a pre-made account.
// The owner cannot reach the dashboard until this is done. The server checks everything again.
export default function Claim({ user, onClaimed, onLogout, onNeedLogin }) {
  const [email, setEmail] = useState(showLogin(user.email));
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password || !again) return setError("Fill in all the boxes.");
    if (!readLogin(email)) return setError("That email or phone number doesn't look right.");
    if (password.length < 10) return setError("Your password needs at least 10 characters.");
    if (password !== again) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      const saved = await callApi("claim-account", { email, password });
      // The old login has ended, so log straight back in with the new details
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: saved.email, password });
      if (signInError) {
        onNeedLogin();
        return;
      }
      await onClaimed(data.user);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  const type = show ? "text" : "password";
  return (
    <Panel title="Make this account yours">
      <p className="form__lead">Choose your own password, and check your email or phone number. You'll log in with these from now on.</p>
      <form className="form" onSubmit={submit}>
        <label className="field"><span>Your email or phone number</span>
          <input className="input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field"><span>New password (at least 10 characters)</span>
          <input className="input" type={type} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="field"><span>Type the new password again</span>
          <input className="input" type={type} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <label className="form__check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password</label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--wide" disabled={busy}>{busy && <span className="spin" />}Save and open my dashboard</button>
        <p className="form__small">
          By continuing you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>. Your stand is <a href="/terms#stand" target="_blank">on loan</a> until you pick a paid plan.
        </p>
      </form>
      <p className="form__swap"><button type="button" className="link" onClick={onLogout}>Log out</button></p>
    </Panel>
  );
}
