import { SCREEN_GROUPS } from './publish-targets';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export type OperatingDay = { enabled: boolean; start: string; end: string };
export type OperatingSchedule = { days: OperatingDay[]; outside: 'off' | 'dim' | 'continue' };
export type LogoPair = { light?: string | undefined; dark?: string | undefined };
export type ScreenSettings = {
  timezone: string;
  schedule: OperatingSchedule;
  groups: Record<string, OperatingSchedule>;
  logos: LogoPair;
  roomLogos: Record<string, LogoPair>;
  assignments: Record<string, string>;
  brightness: number;
  offline: 'cached' | 'blank';
  privacy: boolean;
  use24h: boolean;
};
export const SCREEN_SETTINGS_KEY = 'lumina-screen-settings-v1';
export function defaultScreenSettings(): ScreenSettings {
  return { timezone: 'Europe/Berlin', schedule: { days: WEEKDAYS.map(() => ({ enabled: true, start: '00:00', end: '23:59' })), outside: 'continue' }, groups: {}, logos: {}, roomLogos: {}, assignments: {}, brightness: 80, offline: 'cached', privacy: false, use24h: true };
}
export function effectiveSchedule(settings: ScreenSettings, groupId: string) { return settings.groups[groupId] ?? settings.schedule; }
export function resolveScreenLogo(settings: ScreenSettings, roomId: string, appearance: 'light' | 'dark') { return settings.roomLogos[roomId]?.[appearance] ?? settings.logos[appearance] ?? null; }
export function scheduleErrors(schedule: OperatingSchedule): string[] {
  if (schedule.days.length !== 7) return ['Provide all seven days.'];
  return schedule.days.flatMap((day, i) => day.enabled && (!/^\d{2}:\d{2}$/.test(day.start) || !/^\d{2}:\d{2}$/.test(day.end) || day.start >= day.end || day.end > '23:59') ? [`${WEEKDAYS[i]}: closing time must be after opening time.`] : []);
}
export function conflictingScreenIds(settings: ScreenSettings): string[] {
  const counts = new Map<string, number>();
  for (const group of SCREEN_GROUPS) if (settings.groups[group.id]) for (const id of group.screenIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].filter(([, count]) => count > 1).map(([id]) => id);
}
export function validateLogo(file: Pick<File, 'type' | 'size'>) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return 'Choose a PNG, JPEG or WebP image.';
  if (file.size > 512 * 1024) return 'Choose a logo smaller than 512 KB for this local preview.';
  return null;
}