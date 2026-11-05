import type { PanelRoom } from './room-booking';

export const BOOKING_TODAY = new Date(2026, 10, 4, 12);
export type FutureEvent = { id: string; day: number; start: number; end: number; title: string; organizer: string; private?: boolean; panelBooked?: boolean };
export type WorkingHours = { start: number; end: number };
export const DEMO_HOURS: WorkingHours = { start: 480, end: 1080 };
export const snapMinutes = (value: number) => Math.round(value / 5) * 5;
export function futureAgenda(day: number, room: PanelRoom, added: FutureEvent[] = []): FutureEvent[] {
  const events: FutureEvent[] = day === 0 ? [
    ...(room.current ? [{ ...room.current, day, panelBooked: room.panelBooked }] : []),
    { id: 'next', day, start: room.next, end: room.next + 45, title: 'Creative workshop', organizer: 'Taylor Brooks' },
    { id: 'review', day, start: 960, end: 1005, title: 'Leadership review', organizer: 'Sam Rivera', private: true },
  ] : [
    { id: `sync-${day}`, day, start: 540, end: 585, title: 'Design sync', organizer: 'Alex Morgan' },
    { id: `roadmap-${day}`, day, start: 720, end: 780, title: 'Product roadmap', organizer: 'Jamie Chen', private: true },
    { id: `workshop-${day}`, day, start: 900, end: 960, title: 'Creative workshop', organizer: 'Taylor Brooks' },
  ];
  return [...events, ...added.filter(event => event.day === day)].sort((a, b) => a.start - b.start);
}
export function futureTitle(event: FutureEvent, busyOnly: boolean) {
  return busyOnly ? 'Busy' : event.private ? 'Reserved meeting' : event.title;
}
export type Slot = { day: number; start: number; end: number };
export function validateFutureSlot(slot: Slot, now: number, hours: WorkingHours | null, events: FutureEvent[]) {
  if (!Number.isInteger(slot.day) || slot.day < 0 || slot.day > 6) return { reason: 'Choose today or one of the next six days.' };
  if (![slot.start, slot.end].every(n => Number.isFinite(n) && n % 5 === 0)) return { reason: 'Times must use five-minute steps.' };
  if (slot.end - slot.start < 5) return { reason: 'Choose at least 5 minutes.' };
  if (slot.end - slot.start > 240) return { reason: 'A meeting can be no longer than 4 hours.' };
  if (slot.day === 0 && slot.start < now) return { reason: 'The start time is in the past.' };
  if (!hours || slot.start < hours.start || slot.end > hours.end) return { reason: 'Outside room working hours.' };
  const clash = events.find(event => event.day === slot.day && slot.start < event.end && slot.end > event.start);
  return clash ? { reason: 'This time overlaps an existing meeting.', clash } : null;
}
export function nearestFreeSlot(slot: Slot, now: number, hours: WorkingHours | null, events: FutureEvent[]): Slot | null {
  if (!hours || slot.day < 0 || slot.day > 6) return null;
  const length = Math.min(240, Math.max(5, snapMinutes(slot.end - slot.start)));
  const earliest = Math.ceil(Math.max(hours.start, slot.day === 0 ? now : 0) / 5) * 5;
  const candidates: Slot[] = [];
  for (let start = earliest; start + length <= hours.end; start += 5) {
    const candidate = { day: slot.day, start, end: start + length };
    if (!validateFutureSlot(candidate, now, hours, events)) candidates.push(candidate);
  }
  return candidates.sort((a, b) => Math.abs(a.start - slot.start) - Math.abs(b.start - slot.start) || a.start - b.start)[0] ?? null;
}
export function recheckFutureSlot(slot: Slot, room: PanelRoom, hours: WorkingHours | null, events: FutureEvent[]) {
  if (!room.online) return 'offline';
  if (!room.enabled) return 'not-allowed';
  return validateFutureSlot(slot, room.now, hours, events) ? 'conflict' : 'success';
}
export const needsRoomPin = (required: boolean, scenario: string) => required || ['pin', 'wrong-pin', 'pin-lockout'].includes(scenario);
export const FUTURE_STORAGE_KEY = 'lumina-future-bookings-demo';