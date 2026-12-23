// Checks for the name and email a customer can give.
export const tidyContact = (c) => ({ name: c.name.trim().slice(0, 80), email: c.email.trim() });
export const emailOk = (email) => !email || (email.length <= 254 && /^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[^\s@<>"',;:?&.]{2,}$/.test(email));
