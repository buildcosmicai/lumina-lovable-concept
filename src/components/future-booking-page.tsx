import { useEffect, useRef, useState } from 'react';
import { addDays, format } from 'date-fns';
import { ArrowLeft, ArrowRight, Check, Clock3, GripVertical, LoaderCircle, Minus, Plus, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { RoomPinKeypad } from './room-pin-keypad';
import { BOOKING_TODAY, DEMO_HOURS, futureAgenda, futureTitle, nearestFreeSlot, needsRoomPin, recheckFutureSlot, snapMinutes, validateFutureSlot, type Slot, type FutureEvent } from '@/lib/future-booking';
import { PIN_ATTEMPT_LIMIT, PIN_LOCKOUT_SECONDS, scenarioRoom, type PanelScenario } from '@/lib/room-booking';
import { meetingTime } from '@/lib/meeting-rooms';
import { useFutureBookings } from '@/lib/use-future-bookings';

export function FutureBookingPage({ scenario, appearance, privacy, pinRequired, use24h, bookingEnabled, onCancel }: { scenario: PanelScenario; appearance: 'light'|'dark'; privacy: boolean; pinRequired: boolean; use24h: boolean; bookingEnabled: boolean; onCancel: () => void }) {
  const room = { ...scenarioRoom(scenario), enabled: scenarioRoom(scenario).enabled && bookingEnabled };
  const { events: added, addEvent, ready } = useFutureBookings();
  const [slot, setSlot] = useState<Slot>({ day: 0, start: 810, end: 840 });
  const [raceEvents, setRaceEvents] = useState<FutureEvent[]>([]);
  const [state, setState] = useState<'idle'|'pin'|'working'|'success'|'conflict'|'race'|'not-allowed'|'offline'>('idle');
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockRemain, setLockRemain] = useState(0);
  const pending = useRef(false);
  const track = useRef<HTMLDivElement>(null);
  const events = futureAgenda(slot.day, room, [...added, ...raceEvents]);
  const hours = DEMO_HOURS;
  const issue = state === 'success' ? null : validateFutureSlot(slot, room.now, hours, events);
  const nearest = nearestFreeSlot(slot, room.now, hours, events);
  const time = (n: number) => meetingTime(n, use24h);
  const day = addDays(BOOKING_TODAY, slot.day);
  const disabled = !ready || state === 'working' || state === 'success' || Boolean(issue) || !room.online || !room.enabled;
  useEffect(() => {
    if (!lockRemain) return;
    const timer = setTimeout(() => { setLockRemain(n => n - 1); if (lockRemain === 1) setAttempts(0); }, 1000);
    return () => clearTimeout(timer);
  }, [lockRemain]);
  useEffect(() => {
    if (state !== 'pin') return;
    const timer = setTimeout(() => { setState('idle'); setPin(''); setWrong(false); }, 20000);
    return () => clearTimeout(timer);
  }, [state]);
  useEffect(() => {
    if (state !== 'working') return;
    const timer = setTimeout(() => {
      pending.current = false;
      const result = recheckFutureSlot(slot, room, hours, events);
      if (result !== 'success') { setState(result); return; }
      if (scenario === 'conflict' && raceEvents.length === 0) {
        setRaceEvents([{ id: 'race', ...slot, title: 'Reserved meeting', private: true, organizer: '' }]); setState('race'); return;
      }
      addEvent({ id: `future-${Date.now()}`, ...slot, title: 'Booked at panel', organizer: '', panelBooked: true });
      setState('success');
    }, 900);
    return () => clearTimeout(timer);
  }, [state]);
  const execute = () => { if (pending.current) return; pending.current = true; setState('working'); };
  const confirm = () => {
    const result = recheckFutureSlot(slot, room, hours, events);
    if (result !== 'success') { setState(result); return; }
    if (needsRoomPin(pinRequired, scenario)) { setPin(''); setWrong(false); setState('pin'); } else execute();
  };
  const digit = (value: string) => {
    if (lockRemain > 0 || pin.length >= 4) return;
    const next = pin + value; setPin(next); setWrong(false);
    if (next.length !== 4) return;
    if (next === '1234') { setAttempts(0); execute(); }
    else { const count = attempts + 1; setAttempts(count); setPin(''); setWrong(true); if (count >= PIN_ATTEMPT_LIMIT) { setLockRemain(PIN_LOCKOUT_SECONDS); setWrong(false); } }
  };
  const edit = (next: Slot) => { if (state === 'working' || state === 'success') return; setSlot(next); setState('idle'); };
  const drag = (event: React.PointerEvent, handle: 'start'|'end') => {
    if (state === 'working' || state === 'success') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (x: number) => { const rect = track.current?.getBoundingClientRect(); if (!rect) return; const value = Math.max(360, Math.min(1200, snapMinutes(360 + (x-rect.left)/rect.width*840))); setSlot(previous => ({ ...previous, [handle]: value })); setState('idle'); };
    move(event.clientX);
  };
  const position = (n: number) => `${(n - 360) / 840 * 100}%`;
  const stepper = (which: 'start'|'end', unit: 'hour'|'minute') => <div className="future-stepper"><span>{unit}</span><Button variant="ghost" aria-label={`Increase ${which} ${unit}`} disabled={state==='working'||state==='success'||slot[which]+(unit==='hour'?60:5)>1435} onClick={()=>edit({...slot,[which]:slot[which]+(unit==='hour'?60:5)})}><Plus/></Button><strong>{String(unit==='hour'?Math.floor(slot[which]/60):slot[which]%60).padStart(2,'0')}</strong><Button variant="ghost" aria-label={`Decrease ${which} ${unit}`} disabled={state==='working'||state==='success'||slot[which]-(unit==='hour'?60:5)<0} onClick={()=>edit({...slot,[which]:slot[which]-(unit==='hour'?60:5)})}><Minus/></Button></div>;
  const notice = !room.online || state==='offline' ? 'Calendar offline. Nothing has been queued.' : !room.enabled || state==='not-allowed' ? 'Booking is not allowed for this room.' : state==='race' ? 'Someone just booked it. Choose another time.' : issue?.reason;
  return <section className={`future-page booking-${appearance}`} data-testid="future-booking">
    <header className="future-header"><div><p>MERIDIAN / FORUM · ROOM 02</p><h1>Book for later<span>.</span></h1></div>{state!=='success'&&<Button className="booking-secondary" onClick={onCancel} disabled={state==='working'}><ArrowLeft/>Cancel</Button>}</header>
    <div className="future-dates" aria-label="Booking date">{Array.from({length:7},(_,offset)=><Button key={offset} aria-pressed={slot.day===offset} className={`future-date ${slot.day===offset?'selected':''}`} disabled={state==='working'||state==='success'} onClick={()=>{ const next={...slot,day:offset}; edit(nearestFreeSlot(next,room.now,hours,futureAgenda(offset,room,[...added,...raceEvents]))??next); }}><span>{offset===0?'Today':format(addDays(BOOKING_TODAY,offset),'EEEE')}</span><strong>{format(addDays(BOOKING_TODAY,offset),'d MMM')}</strong></Button>)}</div>
    <div className="future-content"><div className="future-timing"><div className="future-day-heading"><h2>{format(day,'EEEE, d MMMM')}</h2><span><Clock3/>Working hours {time(hours.start)} — {time(hours.end)}</span></div>
      <div className="future-timeline" ref={track}><div className="future-outside" style={{left:position(360),width:`${(hours.start-360)/840*100}%`}}><span>Outside hours</span></div><div className="future-outside" style={{left:position(hours.end),right:0}}><span>Outside hours</span></div>{slot.day===0&&<div className="future-past" style={{left:position(hours.start),width:`${(room.now-hours.start)/840*100}%`}}><span>Past</span></div>}{events.map(event=><div key={event.id} className="future-block" style={{left:position(event.start),width:`${(event.end-event.start)/840*100}%`}} aria-label={`${futureTitle(event,privacy)} ${time(event.start)} to ${time(event.end)}`}><span>{time(event.start)}</span><strong>{futureTitle(event,privacy)}</strong></div>)}<div className={`future-selection ${issue?'invalid':''}`} style={{left:position(Math.max(360,Math.min(1200,slot.start))),width:`${Math.max(0,Math.min(1200,slot.end)-Math.max(360,slot.start))/840*100}%`}}/>{(['start','end'] as const).map(handle=><Button key={handle} role="slider" aria-label={`${handle} time handle`} aria-valuemin={360} aria-valuemax={1200} aria-valuenow={slot[handle]} aria-valuetext={time(slot[handle])} className={`future-handle future-handle-${handle}`} style={{left:position(Math.max(360,Math.min(1200,slot[handle])))}} disabled={state==='working'||state==='success'} onPointerDown={e=>drag(e,handle)} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){const rect=track.current?.getBoundingClientRect();if(rect)edit({...slot,[handle]:Math.max(360,Math.min(1200,snapMinutes(360+(e.clientX-rect.left)/rect.width*840)))})}}} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();edit({...slot,[handle]:Math.max(360,Math.min(1200,slot[handle]+(e.key==='ArrowRight'?5:-5)))})}}}><GripVertical/><span>{handle==='start'?'Start':'End'}</span></Button>)}</div>
      <div className="future-ticks">{Array.from({length:15},(_,i)=><span key={i}>{String(i+6).padStart(2,'0')}</span>)}</div>
      <div className="future-time-controls"><section><p>START · {time(slot.start)}</p><div>{stepper('start','hour')}{stepper('start','minute')}</div></section><ArrowRight/><section><p>END · {time(slot.end)}</p><div>{stepper('end','hour')}{stepper('end','minute')}</div></section><div className="future-duration"><Clock3/><strong aria-live="polite">{slot.end-slot.start}<small>minutes</small></strong><span>5 min — 4 hours</span></div></div>
      <div className={`future-notice ${notice?'warning':''}`} role={notice?'alert':'status'}>{state==='success'?<><Check/><div><strong>Meeting booked</strong><p>{format(day,'EEE, d MMM')} · {time(slot.start)} — {time(slot.end)}</p></div></>:state==='working'?<><LoaderCircle className="animate-spin"/><strong>Checking availability…</strong></>:<><ShieldCheck/><div><strong>{notice??'This time is available'}</strong>{issue?.clash&&<p>{futureTitle(issue.clash,privacy)} · {time(issue.clash.start)} — {time(issue.clash.end)}</p>}{state==='race'&&<p>{privacy?'Busy':'Reserved meeting'} · {time(slot.start)} — {time(slot.end)}</p>}</div>{notice&&room.online&&room.enabled&&<Button className="booking-secondary" disabled={!nearest} onClick={()=>{if(nearest)edit(nearest)}}>Nearest free slot</Button>}</>}</div>
    </div><aside className="future-agenda"><p>DAY’S MEETINGS</p>{events.length?events.map(event=><article key={event.id}><span>{time(event.start)} — {time(event.end)}</span><h3>{futureTitle(event,privacy)}</h3></article>):<p>No meetings scheduled.</p>}</aside></div>
    <footer className="future-footer"><div><strong>{format(day,'EEE, d MMM')} · {time(slot.start)} — {time(slot.end)}</strong><p>{state==='success'?'Cancel this booking in the calendar.':'Forum · Europe/Berlin · availability checked again on confirmation'}</p></div>{state==='success'?<Button className="booking-primary" onClick={onCancel}>Done<Check/></Button>:<Button className="booking-primary" disabled={disabled} onClick={confirm}>Confirm<ArrowRight/></Button>}</footer>
    <Dialog open={state==='pin'} onOpenChange={open=>{if(!open){setState('idle');setPin('')}}}><DialogContent className={`booking-modal booking-${appearance}`}><DialogTitle>Enter room PIN</DialogTitle><DialogDescription>Enter the four-digit PIN to confirm this booking.</DialogDescription><RoomPinKeypad pin={pin} wrong={wrong} attempts={attempts} lockRemain={lockRemain} onDigit={digit} onDelete={()=>setPin(pin.slice(0,-1))} onCancel={()=>{setState('idle');setPin('')}}/></DialogContent></Dialog>
  </section>;
}