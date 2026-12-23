// Shops can log in with an email or a phone number. Used by the website and by the server functions.
// Our login system only knows emails, so a phone number is stored as a made-up address on our own domain.
// Nothing is ever sent to that address, and showLogin turns it back into the number.
const PHONE_HOST = "@phone.reviewgateway.co.uk";

// Returns the address to log in with, or null if it isn't a real email or phone number
export function readLogin(value) {
  const s = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (s.includes("@")) {
    const ok = s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && !s.endsWith(PHONE_HOST);
    return ok ? s : null;
  }
  // 07700 900123, +44 7700 900123 and 0044 7700 900123 are all the same number
  const plain = s.replace(/[\s().-]/g, "").replace(/^00/, "+").replace(/^\+440/, "+44").replace(/^0/, "+44");
  const ok = plain.startsWith("+44") ? /^\+44\d{9,10}$/.test(plain) : /^\+[1-9]\d{7,14}$/.test(plain);
  return ok ? `${plain.slice(1)}${PHONE_HOST}` : null;
}

export const isPhoneLogin = (email) => email.endsWith(PHONE_HOST);

export function showLogin(email) {
  if (!email?.endsWith(PHONE_HOST)) return email || "";
  const number = email.slice(0, -PHONE_HOST.length);
  return number.startsWith("44") ? `0${number.slice(2)}` : `+${number}`;
}
