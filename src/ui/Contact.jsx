// The two optional boxes for a customer's name and email.
// autoComplete lets the phone offer to fill both in with one tap.
export const EMPTY = { name: "", email: "" };
export const EMAIL_HELP = "Check that email, or leave it blank.";

export const tidyContact = (c) => ({ name: c.name.trim().slice(0, 80), email: c.email.trim() });
export const emailOk = (email) => !email || (email.length <= 254 && /^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[^\s@<>"',;:?&.]{2,}$/.test(email));

export default function Contact({ value, onChange }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <div className="rv__who">
      <label className="field">
        <span>Name</span>
        <input className="input" name="name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" maxLength={80} value={value.name} onChange={set("name")} />
      </label>
      <label className="field">
        <span>Email</span>
        <input className="input" type="email" name="email" autoComplete="email" enterKeyHint="send" maxLength={254} value={value.email} onChange={set("email")} />
      </label>
    </div>
  );
}
