import type { MeetingEvent } from './meeting-rooms';

export type PanelTheme = 'meridian';
export type BookingAction = 'book' | 'extend' | 'end';
export const PANEL_SCENARIOS = [
  ['free', 'Free · bookable'], ['short', 'Free · 20 minutes'], ['disabled', 'Booking switched off'],
  ['hours', 'Outside booking hours'], ['limited', 'Less than 15 minutes'], ['soon', 'Starting soon'],
  ['busy', 'Busy · booked at panel'], ['busy-external', 'Busy · booked in calendar'], ['back-to-back', 'Busy · back-to-back'],
  ['pin', 'PIN required'], ['wrong-pin', 'Wrong PIN'], ['pin-lockout', 'PIN locked out'],
  ['confirm', 'End confirmation'], ['working', 'Working'],
  ['success', 'Success'], ['conflict', 'Conflict'], ['failure', 'Failure'], ['offline', 'Offline'],
  ['server-disabled', 'Permission removed'],
] as const;
export type PanelScenario = typeof PANEL_SCENARIOS[number][0];
export type PanelRoom = { now: number; next: number; current?: MeetingEvent | undefined; enabled: boolean; withinHours: boolean; online: boolean; panelBooked: boolean };
export const PIN_ATTEMPT_LIMIT = 3;
export const PIN_LOCKOUT_SECONDS = 60;
export function scenarioRoom(scenario: PanelScenario): PanelRoom {
  const busy = ['busy', 'busy-external', 'back-to-back', 'confirm', 'server-disabled'].includes(scenario);
  const panelBooked = ['busy', 'back-to-back', 'confirm'].includes(scenario);
  return { now: 810, next: scenario === 'short' ? 830 : scenario === 'limited' ? 820 : scenario === 'soon' ? 815 : scenario === 'back-to-back' ? 870 : 900,
    current: busy ? (panelBooked
      ? { id: 'panel', title: 'Booked at panel', organizer: '', start: 780, end: 870, private: false }
      : { id: 'current', title: 'Product roadmap', organizer: 'Jamie Chen', start: 780, end: 870, private: false }) : undefined,
    enabled: !['disabled', 'server-disabled'].includes(scenario), withinHours: scenario !== 'hours', online: scenario !== 'offline', panelBooked };
}
export function availableDurations(room: PanelRoom) {
  if (!room.enabled || !room.withinHours || !room.online || room.current) return [];
  return [15, 30, 60].filter(minutes => minutes <= room.next - room.now);
}
export function canExtend(room: PanelRoom) {
  return Boolean(room.current && room.panelBooked && room.enabled && room.online && room.withinHours && room.current.end + 15 <= room.next);
}
export function canEndEarly(room: PanelRoom) {
  return Boolean(room.current && room.panelBooked && room.enabled && room.online && room.withinHours);
}
export function applyPanelAction(room: PanelRoom, action: BookingAction, duration = 15): PanelRoom {
  if (!room.online || !room.enabled || !room.withinHours) return room;
  if (action === 'book' && availableDurations(room).includes(duration)) return { ...room, current: { id: 'panel', title: 'Booked at panel', organizer: '', start: room.now, end: room.now + duration, private: false }, panelBooked: true };
  if (action === 'extend' && canExtend(room) && room.current) return { ...room, current: { ...room.current, end: room.current.end + 15 } };
  if (action === 'end' && canEndEarly(room)) return { ...room, current: undefined, panelBooked: false };
  return room;
}
export function bookingReason(room: PanelRoom) {
  if (!room.enabled) return '';
  if (!room.online) return "Can't book right now. Try again, or book from your calendar.";
  if (!room.withinHours) return 'Outside booking hours';
  if (!room.current && room.next - room.now < 15) return 'Less than 15 minutes free';
  return '';
}
