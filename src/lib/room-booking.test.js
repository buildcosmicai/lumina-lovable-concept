import { describe, test, expect } from 'bun:test';
import { availableDurations, canEndEarly, canExtend, applyPanelAction, bookingReason, scenarioRoom, PIN_ATTEMPT_LIMIT, PIN_LOCKOUT_SECONDS } from './room-booking.ts';
describe('Door-panel booking rules', () => {
  test('20 minutes offers only 15', () => expect(availableDurations(scenarioRoom('short'))).toEqual([15]));
  test('defaults offer 15, 30 and 60', () => expect(availableDurations(scenarioRoom('free'))).toEqual([15,30,60]));
  test('under 15 minutes hides booking', () => expect(availableDurations(scenarioRoom('limited'))).toEqual([]));
  test('starting soon cannot overrun next meeting', () => expect(availableDurations(scenarioRoom('soon'))).toEqual([]));
  test('extension adds exactly 15 minutes', () => expect(applyPanelAction(scenarioRoom('busy'), 'extend').current.end).toBe(885));
  test('back-to-back cannot extend', () => expect(canExtend(scenarioRoom('back-to-back'))).toBe(false));
  test('panel booking has fixed title and no organizer', () => expect(applyPanelAction(scenarioRoom('free'),'book',30).current).toMatchObject({title:'Booked at panel', organizer:'', start:810, end:840}));
  test('offline action is never queued or applied', () => { const room = scenarioRoom('offline'); expect(applyPanelAction(room,'book',15)).toBe(room); });
  test('removed permission hides durations', () => expect(availableDurations(scenarioRoom('server-disabled'))).toEqual([]));
  test('outside allowed hours blocks booking', () => expect(availableDurations(scenarioRoom('hours'))).toEqual([]));
  test('end early releases current meeting', () => expect(applyPanelAction(scenarioRoom('busy'),'end').current).toBeUndefined());
  test('60 minute booking cannot cross a 20 minute window', () => { const room=scenarioRoom('short'); expect(applyPanelAction(room,'book',60)).toBe(room); });
});
describe('Booking-off baseline', () => {
  test('booking switched off gives no reason line', () => expect(bookingReason(scenarioRoom('disabled'))).toBe(''));
  test('booking off offers no durations', () => expect(availableDurations(scenarioRoom('disabled'))).toEqual([]));
  test('reason lines remain for booking-on rooms', () => { expect(bookingReason(scenarioRoom('hours'))).toBe('Outside booking hours'); expect(bookingReason(scenarioRoom('limited'))).toBe('Less than 15 minutes free'); });
});
describe('Two kinds of busy meeting', () => {
  test('panel-booked meeting can extend and end early', () => { const room = scenarioRoom('busy'); expect(room.panelBooked).toBe(true); expect(room.current.title).toBe('Booked at panel'); expect(canExtend(room)).toBe(true); expect(canEndEarly(room)).toBe(true); });
  test('calendar-booked meeting cannot extend or end early', () => { const room = scenarioRoom('busy-external'); expect(room.panelBooked).toBe(false); expect(canExtend(room)).toBe(false); expect(canEndEarly(room)).toBe(false); });
  test('extend and end are no-ops on calendar-booked meetings', () => { const room = scenarioRoom('busy-external'); expect(applyPanelAction(room,'extend')).toBe(room); expect(applyPanelAction(room,'end')).toBe(room); });
});
describe('PIN lockout', () => {
  test('lockout follows three wrong attempts for one minute', () => { expect(PIN_ATTEMPT_LIMIT).toBe(3); expect(PIN_LOCKOUT_SECONDS).toBe(60); });
});
