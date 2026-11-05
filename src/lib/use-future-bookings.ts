import { useEffect, useState } from 'react';
import { FUTURE_STORAGE_KEY, type FutureEvent } from './future-booking';

export function useFutureBookings() {
  const [events, setEvents] = useState<FutureEvent[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const rows: unknown = JSON.parse(sessionStorage.getItem(FUTURE_STORAGE_KEY) ?? '[]');
      if (Array.isArray(rows)) setEvents(rows.filter((e): e is FutureEvent => e && typeof e.id === 'string' && typeof e.title === 'string' && Number.isInteger(e.day) && Number.isFinite(e.start) && Number.isFinite(e.end)));
    } catch { /* A discarded demo session starts empty. */ }
    setReady(true);
  }, []);
  const addEvent = (event: FutureEvent) => {
    const next = [...events, event];
    setEvents(next);
    sessionStorage.setItem(FUTURE_STORAGE_KEY, JSON.stringify(next));
  };
  return { events, addEvent, ready };
}