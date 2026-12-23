// "The first 100 shops to pick a plan keep their stand free". The number shown is always the real count of paying shops.
export const OFFER_TOTAL = 100;
export const STAND_PRICE = "£15";
const SHOW_FROM = 10; // the count only appears once this many places have gone

// taken = how many shops are on a paid plan right now
export const readOffer = (taken) => ({ open: taken < OFFER_TOTAL, taken: taken >= SHOW_FROM ? Math.min(taken, OFFER_TOTAL) : null });

export async function fetchOffer() {
  const res = await fetch("/api/trial?offer");
  if (!res.ok) throw new Error("No offer");
  return (await res.json()).offer;
}
