import { useEffect, useState } from 'react';
import { defaultScreenSettings, SCREEN_SETTINGS_KEY, type ScreenSettings } from './screen-settings';

export function readScreenSettings(): ScreenSettings {
  const raw = window.localStorage.getItem(SCREEN_SETTINGS_KEY);
  if (!raw) return defaultScreenSettings();
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.schedule?.days) || parsed.schedule.days.length !== 7) throw new Error('Saved screen settings could not be read.');
  return { ...defaultScreenSettings(), ...parsed };
}
export function useScreenSettings() {
  const [settings, setSettings] = useState(defaultScreenSettings);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const load = () => { try { setSettings(readScreenSettings()); } catch { setError('Saved settings could not be read. Save again to replace them.'); } setReady(true); };
    load(); window.addEventListener('storage', load); window.addEventListener('screen-settings-saved', load);
    return () => { window.removeEventListener('storage', load); window.removeEventListener('screen-settings-saved', load); };
  }, []);
  function save(value: ScreenSettings) {
    try { window.localStorage.setItem(SCREEN_SETTINGS_KEY, JSON.stringify(value)); window.dispatchEvent(new Event('screen-settings-saved')); setError(''); return true; }
    catch { setError('This browser could not save the settings. Try smaller logos or free some browser storage.'); return false; }
  }
  return { settings, setSettings, ready, error, save };
}