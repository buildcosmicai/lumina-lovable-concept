// Calendar workspace: typed mock data plus pure date, recurrence and conflict helpers.
// Client-safe and framework-free so it can be unit tested and swapped for a real API.

export type Provider = "lumina" | "google" | "microsoft";
export type SyncState = "synced" | "syncing" | "error" | "reauth" | "permission";
export type Response = "accepted" | "tentative" | "declined" | "pending";
export type BookingSource = "panel" | "lumina" | "outlook" | "google";
export type CalColor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type CalendarAccount = {
  id: string; name: string; provider: Provider; account: string; owner: string;
  color: CalColor; sync: SyncState; lastSyncMin: number; enabled: boolean; errorDetail?: string | undefined;
};

export type RoomRules = {
  workStart: number; workEnd: number; maxMinutes: number; allowLater: boolean;
  approval: boolean; pin: boolean; screens: string[];
};

export type Room = {
  id: string; name: string; site: string; capacity: number; equipment: string[];
  color: CalColor; calendarId: string; rules: RoomRules;
};

export type Person = { id: string; name: string; initials: string; email: string; title: string };

export type Recurrence = {
  freq: "daily" | "weekly" | "monthly";
  interval: number;
  weekdays: number[]; // 0 = Sunday
  monthlyMode: "day" | "nth";
  end: { type: "never" } | { type: "until"; until: string } | { type: "count"; count: number };
};

export type Exception = "skip" | { startMin: number; endMin: number; roomId?: string | undefined; date?: string | undefined };

export type Booking = {
  id: string; title: string; roomId: string | null; calendarId: string;
  date: string; startMin: number; endMin: number;
  organizerId: string; // a person id, or "room" for the room account
  bookedBy?: string | undefined;
  attendees: { personId: string; response: Response }[];
  source: BookingSource; status: "confirmed" | "pending";
  privacy: "title" | "busy"; online: boolean; description: string;
  recurrence?: Recurrence | undefined; exceptions?: Record<string, Exception> | undefined;
  external?: boolean; // not a room booking, e.g. a personal calendar event
};

export type Occurrence = Booking & { occurrenceDate: string; key: string; seriesStart: string };

export const DAY_START = 7 * 60;
export const DAY_END = 20 * 60;
export const ME = "u-priya";

/* ---------- dates (ISO yyyy-mm-dd, timezone-safe) ---------- */
const pad = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const fromISO = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)); };
export const addDays = (iso: string, n: number) => { const d = fromISO(iso); d.setUTCDate(d.getUTCDate() + n); return toISO(d); };
export const addMonths = (iso: string, n: number) => { const d = fromISO(iso); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); return toISO(d); };
export const weekday = (iso: string) => fromISO(iso).getUTCDay();
export const diffDays = (a: string, b: string) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
export const startOfWeek = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7)); // Monday
export const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const fmtTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const parseTime = (s: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim()); if (!m) return null; const v = Number(m[1]) * 60 + Number(m[2]); return v >= 0 && v <= 1440 ? v : null; };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const fmtDate = (iso: string, withDay = true) => { const d = fromISO(iso); return `${withDay ? DAY_NAMES[d.getUTCDay()] + " " : ""}${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const fmtMonth = (iso: string) => { const d = fromISO(iso); return `${["January","February","March","April","May","June","July","August","September","October","November","December"][d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const ORD = ["first", "second", "third", "fourth", "last"];
export const nthOfMonth = (iso: string) => Math.min(4, Math.floor((fromISO(iso).getUTCDate() - 1) / 7));

/* ---------- recurrence ---------- */
function matches(rule: Recurrence, start: string, iso: string) {
  const days = diffDays(start, iso);
  if (days < 0) return false;
  if (rule.freq === "daily") return days % rule.interval === 0;
  if (rule.freq === "weekly") {
    const weeks = Math.floor(diffDays(startOfWeek(start), iso) / 7);
    return weeks % rule.interval === 0 && rule.weekdays.includes(weekday(iso));
  }
  const s = fromISO(start), d = fromISO(iso);
  const months = (d.getUTCFullYear() - s.getUTCFullYear()) * 12 + d.getUTCMonth() - s.getUTCMonth();
  if (months % rule.interval !== 0) return false;
  if (rule.monthlyMode === "day") return d.getUTCDate() === s.getUTCDate();
  return weekday(iso) === weekday(start) && nthOfMonth(iso) === nthOfMonth(start);
}

/** Dates of a series in order, from its start, bounded by its end rule and the `until` scan limit. */
export function seriesDates(rule: Recurrence, start: string, scanUntil: string, max = 400): string[] {
  const out: string[] = [];
  const hardEnd = rule.end.type === "until" && rule.end.until < scanUntil ? rule.end.until : scanUntil;
  for (let iso = start; iso <= hardEnd && out.length < max; iso = addDays(iso, 1)) {
    if (matches(rule, start, iso)) {
      out.push(iso);
      if (rule.end.type === "count" && out.length >= rule.end.count) break;
    }
  }
  return out;
}

export function nextDates(rule: Recurrence, start: string, count = 5) {
  return seriesDates(rule, start, addDays(start, 800), count);
}

export function recurrenceSummary(rule: Recurrence | undefined, start: string) {
  if (!rule) return "Does not repeat";
  const every = (unit: string) => (rule.interval === 1 ? `Every ${unit}` : `Every ${rule.interval} ${unit}s`);
  let base: string;
  if (rule.freq === "daily") base = every("day");
  else if (rule.freq === "weekly") {
    const days = [...rule.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_NAMES[d]);
    base = `${every("week")} on ${days.length > 1 ? days.slice(0, -1).join(", ") + " and " + days.at(-1) : days[0] ?? "—"}`;
  } else base = rule.monthlyMode === "day"
    ? `${every("month")} on day ${fromISO(start).getUTCDate()}`
    : `${every("month")} on the ${ORD[nthOfMonth(start)]} ${DAY_NAMES[weekday(start)]}`;
  if (rule.end.type === "until") return `${base} until ${fmtDate(rule.end.until, false)}`;
  if (rule.end.type === "count") return `${base}, ${rule.end.count} times`;
  return base;
}

/** Expand stored bookings (single and recurring with exceptions) into occurrences within [from, to]. */
export function expand(bookings: Booking[], from: string, to: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (const b of bookings) {
    const dates = b.recurrence ? seriesDates(b.recurrence, b.date, to) : [b.date];
    for (const d of dates) {
      const ex = b.exceptions?.[d];
      if (ex === "skip") continue;
      const date = ex?.date ?? d;
      if (date < from || date > to) continue;
      out.push({ ...b, date, startMin: ex?.startMin ?? b.startMin, endMin: ex?.endMin ?? b.endMin, roomId: ex?.roomId ?? b.roomId, occurrenceDate: d, key: `${b.id}@${d}`, seriesStart: b.date });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);
}

/* ---------- conflicts & suggestions ---------- */
export const overlaps = (a: { startMin: number; endMin: number }, b: { startMin: number; endMin: number }) => a.startMin < b.endMin && b.startMin < a.endMin;

export function roomConflicts(occ: Occurrence[], roomId: string | null, date: string, startMin: number, endMin: number, ignoreId?: string) {
  if (!roomId) return [];
  return occ.filter((o) => o.roomId === roomId && o.date === date && o.id !== ignoreId && !o.external && overlaps(o, { startMin, endMin }));
}

/** Keys of occurrences that clash with another booking in the same room. */
export function conflictKeys(occ: Occurrence[]) {
  const keys = new Set<string>();
  for (let i = 0; i < occ.length; i++) for (let j = i + 1; j < occ.length; j++) {
    const a = occ[i]!, b = occ[j]!;
    if (a.roomId && a.roomId === b.roomId && a.date === b.date && !a.external && !b.external && overlaps(a, b)) { keys.add(a.key); keys.add(b.key); }
  }
  return keys;
}

export function freeSlots(occ: Occurrence[], room: Room, date: string, length: number, after = room.rules.workStart, ignoreId?: string, limit = 3) {
  const out: { startMin: number; endMin: number }[] = [];
  for (let s = Math.max(after, room.rules.workStart); s + length <= room.rules.workEnd && out.length < limit; s += 15) {
    if (!roomConflicts(occ, room.id, date, s, s + length, ignoreId).length) { out.push({ startMin: s, endMin: s + length }); s += length - 15; }
  }
  return out;
}

/** For a planned series, return the occurrence dates where the room is already taken. */
export function seriesConflicts(bookings: Booking[], draft: Pick<Booking, "roomId" | "date" | "startMin" | "endMin" | "recurrence" | "id">) {
  if (!draft.roomId) return [];
  const dates = draft.recurrence ? nextDates(draft.recurrence, draft.date, 60) : [draft.date];
  const last = dates.at(-1) ?? draft.date;
  const occ = expand(bookings.filter((b) => b.id !== draft.id), draft.date, last);
  return dates.filter((d) => roomConflicts(occ, draft.roomId, d, draft.startMin, draft.endMin).length > 0);
}

/* ---------- recurring edit scope ---------- */
export type Scope = "one" | "following" | "all";
export type Change = Partial<Pick<Booking, "title" | "startMin" | "endMin" | "roomId" | "date" | "privacy" | "online" | "description" | "attendees" | "recurrence">>;

/** Apply a move/edit or delete (change = null) to a series with the chosen scope. Returns the new booking list. */
export function applyScoped(bookings: Booking[], occ: Occurrence, scope: Scope, change: Change | null, newId = () => `b-${Math.random().toString(36).slice(2, 8)}`): Booking[] {
  const base = bookings.find((b) => b.id === occ.id);
  if (!base) return bookings;
  if (!base.recurrence || scope === "all") {
    if (!change) return bookings.filter((b) => b.id !== base.id);
    const shift = change.date && !base.recurrence ? {} : { date: base.date };
    return bookings.map((b) => (b.id === base.id ? { ...b, ...change, ...(base.recurrence ? shift : {}) } : b));
  }
  if (scope === "one") {
    const ex: Exception = change ? { startMin: change.startMin ?? occ.startMin, endMin: change.endMin ?? occ.endMin, roomId: change.roomId ?? occ.roomId ?? undefined, date: change.date ?? occ.date } : "skip";
    const rest = change ? { title: base.title } : {};
    return bookings.map((b) => (b.id === base.id ? { ...b, ...rest, exceptions: { ...b.exceptions, [occ.occurrenceDate]: ex } } : b));
  }
  // following: end the old series the day before, start a new one from this occurrence
  const until = addDays(occ.occurrenceDate, -1);
  const ended = { ...base, recurrence: { ...base.recurrence, end: { type: "until" as const, until } } };
  const kept = bookings.map((b) => (b.id === base.id ? ended : b)).filter((b) => b.id !== base.id || until >= base.date);
  if (!change) return kept;
  const end = base.recurrence.end.type === "count" ? { type: "never" as const } : base.recurrence.end;
  return [...kept, { ...base, ...change, id: newId(), date: change.date ?? occ.occurrenceDate, exceptions: {}, recurrence: change.recurrence ?? { ...base.recurrence, end } }];
}

/* ---------- mock data ---------- */
export const PEOPLE: Person[] = [
  { id: "u-priya", name: "Priya Raman", initials: "PR", email: "priya.raman@northwind.io", title: "Workplace lead" },
  { id: "u-tom", name: "Tom Okafor", initials: "TO", email: "tom.okafor@northwind.io", title: "Product designer" },
  { id: "u-lena", name: "Lena Fischer", initials: "LF", email: "lena.fischer@northwind.io", title: "Head of sales" },
  { id: "u-marco", name: "Marco Silva", initials: "MS", email: "marco.silva@northwind.io", title: "Engineering manager" },
  { id: "u-aiko", name: "Aiko Tanaka", initials: "AT", email: "aiko.tanaka@northwind.io", title: "People partner" },
  { id: "u-sam", name: "Sam Whitfield", initials: "SW", email: "sam.whitfield@northwind.io", title: "Finance analyst" },
  { id: "u-noor", name: "Noor Haddad", initials: "NH", email: "noor.haddad@northwind.io", title: "Front desk" },
];
export const person = (id: string) => PEOPLE.find((p) => p.id === id);

export const CALENDARS: CalendarAccount[] = [
  { id: "c-lumina", name: "Lumina rooms", provider: "lumina", account: "Native", owner: "Workspace", color: 1, sync: "synced", lastSyncMin: 0, enabled: true },
  { id: "c-gws", name: "London HQ rooms", provider: "google", account: "rooms@northwind.io", owner: "Priya Raman", color: 3, sync: "synced", lastSyncMin: 1, enabled: true },
  { id: "c-gws-mcr", name: "Manchester rooms", provider: "google", account: "mcr-rooms@northwind.io", owner: "Priya Raman", color: 5, sync: "syncing", lastSyncMin: 4, enabled: true },
  { id: "c-m365", name: "Bristol studio", provider: "microsoft", account: "facilities@northwind.onmicrosoft.com", owner: "Marco Silva", color: 6, sync: "synced", lastSyncMin: 2, enabled: true },
  { id: "c-m365-exec", name: "Executive suite", provider: "microsoft", account: "exec@northwind.onmicrosoft.com", owner: "Lena Fischer", color: 7, sync: "permission", lastSyncMin: 38, enabled: true, errorDetail: "Microsoft needs Calendars.ReadWrite consent before bookings can be edited." },
];

const rules = (o: Partial<RoomRules> = {}): RoomRules => ({ workStart: 8 * 60, workEnd: 18 * 60, maxMinutes: 240, allowLater: true, approval: false, pin: false, screens: [], ...o });
export const ROOMS: Room[] = [
  { id: "r-forum", name: "Forum", site: "London HQ", capacity: 12, equipment: ["Display", "Video bar", "Whiteboard"], color: 1, calendarId: "c-gws", rules: rules({ pin: true, screens: ["Forum door panel"] }) },
  { id: "r-atlas", name: "Atlas", site: "London HQ", capacity: 6, equipment: ["Display", "Video bar"], color: 2, calendarId: "c-gws", rules: rules({ screens: ["Atlas door panel"] }) },
  { id: "r-harbour", name: "Harbour", site: "London HQ", capacity: 4, equipment: ["Display"], color: 3, calendarId: "c-lumina", rules: rules({ maxMinutes: 120 }) },
  { id: "r-mill", name: "The Mill", site: "Manchester", capacity: 10, equipment: ["Display", "Video bar"], color: 4, calendarId: "c-gws-mcr", rules: rules({ screens: ["Mill panel"] }) },
  { id: "r-loft", name: "Loft", site: "Bristol", capacity: 8, equipment: ["Display", "Whiteboard"], color: 5, calendarId: "c-m365", rules: rules({ pin: true }) },
  { id: "r-board", name: "Boardroom", site: "London HQ", capacity: 16, equipment: ["Display", "Video bar", "Phone"], color: 7, calendarId: "c-m365-exec", rules: rules({ approval: true, maxMinutes: 180, allowLater: true, screens: ["Boardroom panel", "Exec lobby"] }) },
];
export const room = (id: string | null) => ROOMS.find((r) => r.id === id);
export const calendar = (id: string) => CALENDARS.find((c) => c.id === id);

const att = (...ids: [string, Response][]) => ids.map(([personId, response]) => ({ personId, response }));
const b = (o: Partial<Booking> & Pick<Booking, "id" | "title" | "roomId" | "date" | "startMin" | "endMin" | "organizerId">): Booking => {
  const r = room(o.roomId);
  return { calendarId: r?.calendarId ?? "c-lumina", attendees: [], source: "lumina", status: "confirmed", privacy: "title", online: false, description: "", ...o };
};

/** Mock bookings anchored to the given Monday so the current week always has activity. */
export function mockBookings(monday: string): Booking[] {
  const d = (n: number) => addDays(monday, n);
  return [
    b({ id: "b-standup", title: "Product stand-up", roomId: "r-atlas", date: addDays(monday, -14), startMin: 9 * 60 + 30, endMin: 9 * 60 + 45, organizerId: "u-tom", source: "google", online: true,
      attendees: att(["u-tom", "accepted"], ["u-marco", "accepted"], ["u-priya", "tentative"]),
      recurrence: { freq: "weekly", interval: 1, weekdays: [1, 2, 3, 4, 5], monthlyMode: "day", end: { type: "never" } },
      exceptions: { [d(2)]: "skip", [d(3)]: { startMin: 10 * 60, endMin: 10 * 60 + 15 } } }),
    b({ id: "b-sales", title: "Pipeline review", roomId: "r-forum", date: addDays(monday, -7), startMin: 10 * 60, endMin: 11 * 60, organizerId: "u-lena", source: "google",
      attendees: att(["u-lena", "accepted"], ["u-sam", "accepted"], ["u-priya", "pending"]),
      recurrence: { freq: "weekly", interval: 1, weekdays: [1, 3], monthlyMode: "day", end: { type: "until", until: addDays(monday, 60) } } }),
    b({ id: "b-design", title: "Design critique", roomId: "r-harbour", date: d(1), startMin: 14 * 60, endMin: 15 * 60 + 30, organizerId: ME, source: "lumina", attendees: att(["u-priya", "accepted"], ["u-tom", "accepted"], ["u-aiko", "declined"]), description: "Bring printed flows." }),
    b({ id: "b-panel", title: "Walk-in meeting", roomId: "r-forum", date: d(0), startMin: 13 * 60, endMin: 13 * 60 + 45, organizerId: "room", bookedBy: "Jonas (visitor)", source: "panel" }),
    b({ id: "b-noacct", title: "Client call — Halden", roomId: "r-loft", date: d(2), startMin: 11 * 60, endMin: 12 * 60, organizerId: "room", bookedBy: "Aiko Tanaka", source: "lumina", privacy: "busy" }),
    b({ id: "b-board", title: "Quarterly board prep", roomId: "r-board", date: d(3), startMin: 15 * 60, endMin: 17 * 60, organizerId: "u-marco", source: "outlook", status: "pending", attendees: att(["u-marco", "accepted"], ["u-lena", "pending"]) }),
    b({ id: "b-board2", title: "Investor update dry run", roomId: "r-board", date: d(4), startMin: 9 * 60, endMin: 10 * 60 + 30, organizerId: "u-lena", source: "outlook", status: "pending", recurrence: { freq: "monthly", interval: 1, weekdays: [], monthlyMode: "nth", end: { type: "count", count: 6 } } }),
    b({ id: "b-mill", title: "Manchester team sync", roomId: "r-mill", date: d(1), startMin: 11 * 60, endMin: 12 * 60, organizerId: "u-sam", source: "google", online: true }),
    b({ id: "b-clash", title: "Interview loop", roomId: "r-forum", date: d(0), startMin: 13 * 60 + 30, endMin: 14 * 60 + 30, organizerId: "u-aiko", source: "google", attendees: att(["u-aiko", "accepted"], ["u-marco", "tentative"]) }),
    b({ id: "b-workshop", title: "Roadmap workshop", roomId: "r-forum", date: d(2), startMin: 13 * 60, endMin: 16 * 60, organizerId: ME, source: "lumina", attendees: att(["u-priya", "accepted"], ["u-lena", "accepted"], ["u-marco", "accepted"], ["u-tom", "tentative"]) }),
    b({ id: "b-lunch", title: "Lunch with Lena", roomId: null, calendarId: "c-gws", date: d(3), startMin: 12 * 60 + 30, endMin: 13 * 60 + 30, organizerId: "u-lena", source: "google", external: true }),
    b({ id: "b-1to1", title: "1:1 Priya / Marco", roomId: "r-harbour", date: d(0), startMin: 16 * 60, endMin: 16 * 60 + 30, organizerId: "u-marco", source: "outlook", privacy: "busy",
      recurrence: { freq: "weekly", interval: 2, weekdays: [1], monthlyMode: "day", end: { type: "never" } } }),
    b({ id: "b-loft", title: "Studio review", roomId: "r-loft", date: d(4), startMin: 14 * 60, endMin: 15 * 60, organizerId: "u-tom", source: "outlook" }),
    b({ id: "b-train", title: "New starter induction", roomId: "r-atlas", date: d(4), startMin: 10 * 60, endMin: 12 * 60, organizerId: "u-aiko", source: "google" }),
    b({ id: "b-month", title: "All-hands", roomId: "r-forum", date: addDays(monday, 9), startMin: 16 * 60, endMin: 17 * 60, organizerId: "u-lena", source: "google" }),
  ];
}

export const SITES = ["London HQ", "Manchester", "Bristol"];
export const EQUIPMENT = ["Display", "Video bar", "Whiteboard", "Phone"];
export const PROVIDER_LABEL: Record<Provider, string> = { lumina: "Lumina", google: "Google", microsoft: "Microsoft" };
export const SOURCE_LABEL: Record<BookingSource, string> = { panel: "Room panel", lumina: "Lumina", outlook: "Outlook", google: "Google" };
