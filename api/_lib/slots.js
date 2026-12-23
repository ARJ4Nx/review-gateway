// Works out which visit times can be booked. All times are UK time.
const HOUR = 3600000;
const DAY = 24 * HOUR;
const NOTICE_HOURS = 24; // nobody can book a visit sooner than this
const DAYS_AHEAD = 28;

// Each number is the hour a visit starts. Visits are an hour apart, which leaves time to travel.
const WEEKDAY = [16, 17]; // 4pm to 6pm
const SATURDAY = [10, 11, 12, 13]; // 10am to 2pm
const ALL_DAY = [10, 11, 12, 13, 14, 15, 16]; // 10am to 5pm

// Dates (first and last, both included) that are open all day, every day of the week. Add new ones here each year.
const OPEN_ALL_DAY = [
  ["2026-12-19", "2027-01-04"],
  ["2027-02-12", "2027-02-21"],
  ["2027-03-26", "2027-04-11"],
  ["2027-05-03", "2027-05-03"],
  ["2027-05-29", "2027-06-06"],
  ["2027-07-05", "2027-07-05"],
  ["2027-07-22", "2027-08-25"],
];
const CLOSED = ["2026-12-25", "2026-12-26", "2027-01-01", "2027-03-28", "2027-12-25", "2027-12-26", "2028-01-01"];

const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
});
export function london(ms) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

// UK clocks are either level with UTC or an hour ahead, so try both and keep the one that matches
function toUtc(date, hour) {
  const base = Date.parse(`${date}T00:00:00Z`) + hour * HOUR;
  for (const ms of [base, base - HOUR]) {
    const l = london(ms);
    if (l.date === date && l.hour === hour) return ms;
  }
  return null;
}

export function hoursFor(date) {
  if (CLOSED.includes(date)) return [];
  if (OPEN_ALL_DAY.some(([from, to]) => date >= from && date <= to)) return ALL_DAY;
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (day === 0) return [];
  return day === 6 ? SATURDAY : WEEKDAY;
}

// Every time that could be booked, before taking away the ones already taken
export function allSlots(now = Date.now()) {
  const start = Date.parse(`${london(now).date}T12:00:00Z`);
  const out = [];
  for (let i = 0; i <= DAYS_AHEAD; i += 1) {
    const date = new Date(start + i * DAY).toISOString().slice(0, 10);
    for (const hour of hoursFor(date)) {
      const ms = toUtc(date, hour);
      if (ms !== null && ms >= now + NOTICE_HOURS * HOUR) out.push({ date, at: new Date(ms).toISOString() });
    }
  }
  return out;
}

// The areas we always visit. Anywhere else can send a request, which the owner accepts or declines.
// Keep this the same as HOME_AREA in src/screens/Trial.jsx: Rochester, Strood, Chatham, Walderslade and Gillingham
const AREAS = ["ME1", "ME2", "ME4", "ME5", "ME7"];
export function readPostcode(value) {
  const raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/.exec(raw);
  return m ? { postcode: `${m[1]} ${m[2]}`, covered: AREAS.includes(m[1]) } : null;
}

export const sayWhen = (iso) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true });
