import { describe, test, expect } from 'bun:test';
import { defaultScreenSettings, effectiveSchedule, resolveScreenLogo, scheduleErrors, conflictingScreenIds, validateLogo } from './screen-settings.ts';
describe('Screen settings rules', () => {
  test('groups without an override inherit the workspace schedule', () => { const s = defaultScreenSettings(); expect(effectiveSchedule(s, 'rooms')).toBe(s.schedule); });
  test('a room logo overrides the workspace logo for the matching appearance', () => { const s = defaultScreenSettings(); s.logos = { light: 'workspace-light', dark: 'workspace-dark' }; s.roomLogos['ms-forum'] = { dark: 'forum-dark' }; expect(resolveScreenLogo(s, 'ms-forum', 'dark')).toBe('forum-dark'); expect(resolveScreenLogo(s, 'ms-forum', 'light')).toBe('workspace-light'); });
  test('removing the room override restores workspace branding', () => { const s = defaultScreenSettings(); s.logos.dark = 'company'; s.roomLogos['ms-forum'] = {}; expect(resolveScreenLogo(s, 'ms-forum', 'dark')).toBe('company'); });
  test('closing before opening is invalid', () => { const s = defaultScreenSettings(); s.schedule.days[0] = { enabled: true, start: '18:00', end: '09:00' }; expect(scheduleErrors(s.schedule)).toHaveLength(1); });
  test('overlapping group schedules identify the shared screen', () => { const s = defaultScreenSettings(); s.groups.lobbies = s.schedule; s.groups.events = s.schedule; expect(conflictingScreenIds(s)).toEqual(['atrium-wall']); });
  test('logo files are limited to supported images under 512 KB', () => { expect(validateLogo({ type: 'image/png', size: 512 * 1024 })).toBeNull(); expect(validateLogo({ type: 'image/png', size: 512 * 1024 + 1 })).not.toBeNull(); expect(validateLogo({ type: 'text/html', size: 1 })).not.toBeNull(); });
});