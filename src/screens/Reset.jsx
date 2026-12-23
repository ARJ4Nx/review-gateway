import { useRef, useState } from "react";
import { supabase } from "../supabaseClient";
import { Panel } from "./Shell.jsx";

// Opened from the link in the "Choose a new password" email: /reset#t=<code>
export default function Reset({ openAccount, onDone }) {
  const [code] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("t") || "");
  const user = useRef(null); // the code only works once, so remember when it has been accepted
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [dead, setDead] = useState(!code);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!password || !again) return setError("Fill in both boxes.");
    if (password.length < 10) return setError("Your password needs at least 10 characters.");
    if (new TextEncoder().encode(password).length > 72) return setError("That password is too long. Use 72 characters or fewer.");
    if (password !== again) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      if (!user.current) {
        const { data, error: codeError } = await supabase.auth.verifyOtp({ token_hash: code, type: "recovery" });
        if (codeError) {
          if (codeError.name === "AuthRetryableFetchError") throw codeError;
          return setDead(true);
        }
        user.current = data.user;
      }
      // A shop that has never logged in goes to its first login page instead, which asks for a password there
      if (user.current.app_metadata?.must_change_password !== true) {
        const { error: saveError } = await supabase.auth.updateUser({ password });
        if (saveError && saveError.code !== "same_password") throw saveError;
        await supabase.auth.signOut({ scope: "others" }); // log out anyone still using the old password
      }
      if (await openAccount(user.current)) return onDone();
      throw new Error("No business found for this account.");
    } catch (err) {
      setError(
        /fetch|network|load failed/i.test(err.message) ? "Couldn't connect. Check your signal and try again."
          : err.code === "weak_password" ? "That password is too easy to guess. Try another one."
            : err.message || "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (dead) {
    return (
      <Panel title="This link has run out">
        <p className="form__lead">Each link works once, for a short time. If you asked more than once, only the newest email works.</p>
        <a className="btn btn--wide form__after" href="/forgot">Send me a new link</a>
      </Panel>
    );
  }
  const type = show ? "text" : "password";
  return (
    <Panel title="Choose a new password">
      <form className="form" onSubmit={submit}>
        <label className="field"><span>New password (at least 10 characters)</span>
          <input className="input" type={type} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="field"><span>Type the new password again</span>
          <input className="input" type={type} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <label className="form__check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password</label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--wide" disabled={busy}>{busy && <span className="spin" />}Save and log in</button>
      </form>
    </Panel>
  );
}
