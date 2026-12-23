import { useState } from "react";
import { isPhoneLogin, readLogin } from "../lib/login.js";
import { SUPPORT_EMAIL } from "../lib/plans.js";
import { callApi } from "../lib/data.js";
import { Panel } from "./Shell.jsx";

// Asks for the shop's email and sends a link to choose a new password
export default function Forgot() {
  const [who, setWho] = useState("");
  const [state, setState] = useState("ask"); // ask | busy | sent | phone
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const login = readLogin(who);
    if (!login) return setError("That email or phone number doesn't look right.");
    if (isPhoneLogin(login)) return setState("phone");
    setState("busy");
    try {
      await callApi("forgot-password", { login: who });
      setState("sent");
    } catch (err) {
      setError(/fetch|network|load failed/i.test(err.message) ? "Couldn't connect. Check your signal and try again." : err.message);
      setState("ask");
    }
  };

  if (state === "sent") {
    return (
      <Panel title="Check your email">
        <p className="form__lead" role="status">If {who.trim()} has an account, we've sent it a link to choose a new password. It can take a minute. Look in your junk folder too.</p>
        <p className="form__swap">Nothing there? <button type="button" className="link" onClick={() => setState("ask")}>Try again</button></p>
        <p className="form__swap"><a className="link" href="/login">Back to log in</a></p>
      </Panel>
    );
  }
  if (state === "phone") {
    return (
      <Panel title="We'll help you back in">
        <p className="form__lead" role="status">You log in with a phone number, so we can't email you a link. Email us and we'll sort it out.</p>
        <a className="btn btn--wide form__after" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("I can't log in")}`}>Email {SUPPORT_EMAIL}</a>
        <p className="form__swap"><button type="button" className="link" onClick={() => setState("ask")}>Use an email instead</button></p>
      </Panel>
    );
  }
  return (
    <Panel title="Forgot your password?">
      <p className="form__lead">Type the email you log in with. We'll send you a link to choose a new password.</p>
      <form className="form" onSubmit={submit}>
        <label className="field"><span>Email or phone number</span>
          <input className="input" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={who} onChange={(e) => setWho(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--wide" disabled={state === "busy"}>{state === "busy" && <span className="spin" />}Send the link</button>
      </form>
      <p className="form__swap"><a className="link" href="/login">Back to log in</a></p>
    </Panel>
  );
}
