import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, format, getDaysInMonth, startOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, MapPin, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { meetingTime, type MeetingEvent } from '@/lib/meeting-rooms';
import type { PanelRoom } from '@/lib/room-booking';

const TODAY = new Date(2026, 10, 4, 12); // Wednesday, 4 November 2026 — matches the panel sample
const IDLE_CLOSE_MS = 45_000;
const REFRESH_MS = 300_000;

type AgendaEvent = { start: number; end: number; title: string; organizer: string; panelBooked?: boolean };

function agendaFor(offset: number, room: PanelRoom): AgendaEvent[] {
  if (offset === 0) {
    const events: AgendaEvent[] = [];
    if (room.current) events.push({ start: room.current.start, end: room.current.end, title: room.current.title, organizer: room.current.organizer, panelBooked: room.panelBooked });
    events.push({ start: room.next, end: room.next + 45, title: 'Creative workshop', organizer: 'Taylor Brooks' });
    events.push({ start: 960, end: 1005, title: 'Leadership review', organizer: 'Sam Rivera' });
    return events.sort((a, b) => a.start - b.start);
  }
  const day = addDays(TODAY, offset);
  if (day.getDay() === 0 || day.getDay() === 6) return [];
  const sets: AgendaEvent[][] = [
    [{ start: 540, end: 585, title: 'Design sync', organizer: 'Alex Morgan' }, { start: 720, end: 780, title: 'Product roadmap', organizer: 'Jamie Chen' }, { start: 900, end: 960, title: 'Creative workshop', organizer: 'Taylor Brooks' }],
    [{ start: 600, end: 660, title: 'Customer review', organizer: 'Sam Rivera' }, { start: 840, end: 900, title: 'Sprint planning', organizer: 'Alex Morgan' }],
  ];
  return sets[offset % sets.length] ?? [];
}

function useIdleClose(onClose: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reset = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(onClose, IDLE_CLOSE_MS);
  }, [onClose]);
  useEffect(() => { reset(); return () => clearTimeout(timer.current); }, [reset]);
  return reset;
}

function useRefreshTick(online: boolean) {
  const [updated, setUpdated] = useState(() => new Date(2026, 10, 4, 13, 30));
  useEffect(() => {
    if (!online) return;
    const interval = setInterval(() => setUpdated(new Date()), REFRESH_MS);
    return () => clearInterval(interval);
  }, [online]);
  return updated;
}

export function BookingTimetable({ room, provider, timezone, use24h, privacy, limited, onClose }: { room: PanelRoom; provider: string; timezone: string; use24h: boolean; privacy: boolean; limited: boolean; onClose: () => void }) {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [offset, setOffset] = useState(0);
  const maxOffset = limited ? 1 : 6;
  const resetIdle = useIdleClose(onClose);
  const updated = useRefreshTick(room.online);
  useEffect(() => { if (!room.online) onClose(); }, [room.online, onClose]);
  useEffect(() => { if (offset > maxOffset) setOffset(maxOffset); }, [maxOffset, offset]);
  const time = (n: number) => meetingTime(n, use24h);
  const selectedDay = addDays(TODAY, offset);
  const weekDays = Array.from({ length: maxOffset + 1 }, (_, i) => addDays(TODAY, i));
  const monthStart = startOfMonth(TODAY);
  const monthDays = Array.from({ length: getDaysInMonth(TODAY) }, (_, i) => addDays(monthStart, i));
  const inWindow = (day: Date) => { const diff = Math.round((day.getTime() - TODAY.getTime()) / 86_400_000); return diff >= 0 && diff <= maxOffset; };
  const row = (event: AgendaEvent) => <article key={`${event.start}-${event.title}`} className="booking-sheet-event"><p>{time(event.start)} — {time(event.end)}</p><h3>{event.panelBooked ? 'Booked at panel' : privacy ? 'Reserved meeting' : event.title}</h3>{!event.panelBooked && !privacy && event.organizer && <small>{event.organizer}</small>}</article>;
  const agenda = (day: Date) => { const diff = Math.round((day.getTime() - TODAY.getTime()) / 86_400_000); const events = inWindow(day) ? agendaFor(diff, room) : []; return events.length ? events.map(row) : <p className="booking-sheet-empty">No meetings scheduled.</p>; };
  return <div className="booking-sheet" role="dialog" aria-label="Room timetable" onPointerDown={resetIdle} onKeyDown={resetIdle}>
    <header className="booking-sheet-header"><div><h2>Forum / Timetable</h2><p>Read-only agenda</p></div><Button variant="ghost" className="booking-sheet-close" aria-label="Close timetable" onClick={onClose}><X /></Button></header>
    <div className="booking-sheet-nav">
      <div role="group" aria-label="Agenda view">{(['day', 'week', 'month'] as const).map(p => <Button key={p} variant="ghost" className={`booking-secondary booking-sheet-view ${period === p ? 'selected' : ''}`} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p.charAt(0).toUpperCase() + p.slice(1)}</Button>)}</div>
      <div className="booking-sheet-days">
        <Button variant="ghost" className="booking-secondary booking-sheet-arrow" aria-label="Previous day" disabled={offset === 0} onClick={() => setOffset(o => Math.max(0, o - 1))}><ChevronLeft /></Button>
        <span className="booking-sheet-date">{format(selectedDay, 'EEE, d MMM yyyy')}</span>
        <Button variant="ghost" className="booking-secondary booking-sheet-arrow" aria-label="Next day" disabled={offset >= maxOffset} onClick={() => setOffset(o => Math.min(maxOffset, o + 1))}><ChevronRight /></Button>
        <Button variant="ghost" className={`booking-secondary booking-sheet-view ${offset === 0 ? 'selected' : ''}`} onClick={() => setOffset(0)}>Today</Button>
      </div>
    </div>
    <p className="booking-sheet-note">Calendar · {timezone}{limited && ' · full agenda unavailable (today and tomorrow only)'}</p>
    {!room.online ? <p className="booking-sheet-empty">Calendar unavailable. Availability cannot be confirmed.</p>
      : period === 'day' ? <div className="booking-sheet-agenda">{agenda(selectedDay)}</div>
      : period === 'week' ? <div className="booking-sheet-week">{weekDays.map(day => <section key={day.toISOString()} className={Math.round((day.getTime() - TODAY.getTime()) / 86_400_000) === offset ? 'selected' : ''}><h3>{format(day, 'EEE, d MMM')}</h3>{agenda(day)}</section>)}</div>
      : <><div className="booking-sheet-month">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d}>{d}</span>)}{Array.from({ length: (monthStart.getDay() + 6) % 7 }, (_, i) => <span key={i} />)}{monthDays.map(day => { const diff = Math.round((day.getTime() - TODAY.getTime()) / 86_400_000); const open = inWindow(day); return <Button key={day.toISOString()} variant="ghost" className={`booking-sheet-day ${diff === offset ? 'selected' : ''}`} disabled={!open} aria-label={open ? `Show agenda for ${format(day, 'd MMMM')}` : `${format(day, 'd MMMM')} unavailable`} onClick={() => setOffset(diff)}>{format(day, 'd')}</Button>; })}</div><h3 className="booking-sheet-chosen">{format(selectedDay, 'EEEE, d MMMM')}</h3><div className="booking-sheet-agenda">{agenda(selectedDay)}</div></>}
    <footer className="booking-sheet-footer"><span>{provider} · Updated {format(updated, 'HH:mm')} · refreshes every 5 minutes</span><span>Closes after 45 seconds without touch</span></footer>
  </div>;
}

export function BookingInfo({ timezone, onClose }: { timezone: string; onClose: () => void }) {
  const resetIdle = useIdleClose(onClose);
  return <div className="booking-sheet" role="dialog" aria-label="Room information" onPointerDown={resetIdle} onKeyDown={resetIdle}>
    <header className="booking-sheet-header"><div><h2>Forum</h2><p>Room information</p></div><Button variant="ghost" className="booking-sheet-close" aria-label="Close room information" onClick={onClose}><X /></Button></header>
    <div className="booking-sheet-info">
      <p><MapPin />Level 02 · East wing</p>
      <p><Users />12 people</p>
      <p><MapPin />Forum · {timezone}</p>
    </div>
    <footer className="booking-sheet-footer"><span>Closes after 45 seconds without touch</span></footer>
  </div>;
}
