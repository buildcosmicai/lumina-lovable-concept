import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Info, Users, Plus, ArrowRight, Check, LoaderCircle, Delete, WifiOff, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { meetingTime, visibleMeetingTitle, visibleOrganizer, DEFAULT_MEETING } from '@/lib/meeting-rooms';
import { availableDurations, applyPanelAction, bookingReason, canEndEarly, canExtend, scenarioRoom, PIN_ATTEMPT_LIMIT, PIN_LOCKOUT_SECONDS, type PanelScenario, type PanelTheme, type BookingAction } from '@/lib/room-booking';
import { BookingInfo, BookingTimetable } from '@/components/room-booking-panels';

type Feedback = 'idle' | 'pin' | 'confirm' | 'working' | 'success' | 'conflict' | 'failure';
export function RoomBookingPanel({ theme, appearance, scenario, provider, use24h, privacy, pinRequired, bookingEnabled, logo }: { theme: PanelTheme; appearance: 'light' | 'dark'; scenario: PanelScenario; provider: string; use24h: boolean; privacy: boolean; pinRequired: boolean; bookingEnabled: boolean; logo?: string | null }) {
  const [room, setRoom] = useState(() => scenarioRoom(scenario));
  const [duration, setDuration] = useState(15);
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const [message, setMessage] = useState('');
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockRemain, setLockRemain] = useState(0);
  const [action, setAction] = useState<BookingAction>('book');
  const [extra, setExtra] = useState<'info' | 'agenda' | null>(null);
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const locked = lockRemain > 0;
  const time = (n: number) => meetingTime(n, use24h);
  useEffect(() => {
    pending.current = false; clearTimeout(timer.current); setRoom(scenarioRoom(scenario)); setDuration(15); setPin(''); setWrong(scenario === 'wrong-pin');
    setAttempts(scenario === 'wrong-pin' ? 1 : 0); setLockRemain(scenario === 'pin-lockout' ? PIN_LOCKOUT_SECONDS : 0);
    setFeedback(['pin','wrong-pin','pin-lockout'].includes(scenario) ? 'pin' : scenario === 'confirm' ? 'confirm' : ['working','success','conflict','failure'].includes(scenario) ? scenario as Feedback : 'idle');
    setAction(scenario === 'confirm' ? 'end' : 'book');
    setMessage(scenario === 'success' ? 'Booked until 14:00' : '');
    if (scenario === 'success') setRoom(applyPanelAction(scenarioRoom('free'), 'book', 30));
    if (scenario === 'conflict') setRoom(scenarioRoom('busy-external'));
    return () => clearTimeout(timer.current);
  }, [scenario]);
  useEffect(() => {
    if (!locked) return;
    const interval = setInterval(() => setLockRemain(remaining => { if (remaining <= 1) { setAttempts(0); setPin(''); setWrong(false); return 0; } return remaining - 1; }), 1000);
    return () => clearInterval(interval);
  }, [locked]);
  useEffect(() => {
    if (feedback === 'idle') return;
    const timeout = setTimeout(() => { pending.current = false; if (feedback === 'working') { const next=applyPanelAction(room,action,duration); setRoom(next); setMessage(action==='end' ? 'Meeting ended. Room is free.' : `${action==='extend' ? 'Extended' : 'Booked'} until ${time(next.current?.end ?? room.now)}`); setFeedback('success'); } else { setFeedback('idle'); setPin(''); setWrong(false); } }, feedback === 'working' ? 1500 : feedback === 'success' ? 4000 : 20000);
    return () => clearTimeout(timeout);
  }, [feedback, room, action, duration, use24h]);
  const enabled = room.enabled && bookingEnabled;
  const effectiveRoom = { ...room, enabled };
  const run = (nextAction: BookingAction) => {
    if (pending.current || !room.online || !enabled || !room.withinHours) return;
    setAction(nextAction); setPin(''); setWrong(false);
    if (nextAction === 'end') { setFeedback('confirm'); return; }
    if (pinRequired || scenario === 'pin' || scenario === 'wrong-pin' || scenario === 'pin-lockout') { setFeedback('pin'); return; }
    pending.current = true; setFeedback('working');
  };
  const execute = () => { if (pending.current) return; pending.current = true; setFeedback('working'); };
  const digits = (digit: string) => {
    if (locked || pin.length >= 4) return;
    const next = pin + digit; setPin(next); setWrong(false);
    if (next.length === 4) {
      if (next === '1234') { setAttempts(0); execute(); }
      else { const misses = attempts + 1; setAttempts(misses); setPin(''); if (misses >= PIN_ATTEMPT_LIMIT) { setLockRemain(PIN_LOCKOUT_SECONDS); setWrong(false); } else setWrong(true); }
    }
  };
  const busy = Boolean(room.current);
  const phase = busy ? 'busy' : room.next-room.now <= 5 ? 'soon' : 'free';
  const status = phase === 'busy' ? 'Busy' : phase === 'soon' ? 'Starting soon' : 'Free';
  const minutes = room.current ? room.current.end-room.now : room.next-room.now;
  const durations = availableDurations(effectiveRoom);
  const config = { ...DEFAULT_MEETING, hideTitles: privacy, showOrganizer: !privacy };
  const overlay = feedback === 'pin' || feedback === 'confirm';
  const reason = bookingReason(effectiveRoom);
  return <section className={`booking-panel booking-${theme} booking-${appearance} booking-${phase}`} data-testid="booking-panel" data-phase={phase}>
    <header className="booking-header"><div className="booking-brand">{logo ? <img className="booking-logo" src={logo} alt="Company logo"/> : <><span className="booking-mark"/>{theme.toUpperCase()}</>}<small>{logo ? 'ROOM 02' : 'LUMINA / ROOM 02'}</small></div><div className="booking-tools"><Button variant="ghost" className="booking-secondary" onClick={()=>setExtra('agenda')}><CalendarDays />Timetable</Button><Button variant="ghost" className="booking-secondary booking-icon" aria-label="Room information" onClick={()=>setExtra('info')}><Info /></Button></div></header>
    <div className="booking-identity"><div><p>LEVEL 02 / EAST WING</p><h1>Forum<span>.</span></h1><p><Users />12 people</p></div><div className="booking-clock"><strong>{time(room.now)}</strong><span>Wednesday, 4 November</span></div></div>
    <div className="booking-main"><div className="booking-message"><p className="booking-status"><i />{status}</p><h2>{busy ? <>A little focus.<br/><em>A bigger idea.</em></> : phase==='soon' ? <>A moment before<br/><em>the next idea.</em></> : <>A little space.<br/><em>Make it yours.</em></>}</h2><p className="booking-until">{busy ? `Busy until ${time(room.current?.end ?? room.now)}` : `Free until ${time(room.next)}`}</p><div className="booking-focus"><span>{busy ? 'HAPPENING NOW' : 'UP NEXT'}</span><h3>{room.current ? visibleMeetingTitle(room.current,config) : privacy ? 'Reserved meeting' : 'Creative workshop'}</h3>{room.current && visibleOrganizer(room.current,config) && <p>{visibleOrganizer(room.current,config)}</p>}</div></div>
    <div className="booking-dial" role="img" aria-label={`${minutes} minutes ${busy ? 'remaining' : 'free'}`}><svg viewBox="0 0 400 400" aria-hidden="true"><circle className="booking-dial-guide" cx="200" cy="200" r="188"/><circle className="booking-dial-track" cx="200" cy="200" r="162"/><circle className="booking-dial-progress" cx="200" cy="200" r="162" pathLength="100" strokeDasharray={`${Math.min(100,minutes)} 100`} transform="rotate(-90 200 200)"/><circle className="booking-dial-guide" cx="200" cy="200" r="130"/>{Array.from({length:48},(_,i)=><line key={i} className="booking-dial-tick" x1="200" y1="15" x2="200" y2={i%4===0 ? '29':'22'} transform={`rotate(${i*7.5} 200 200)`}/>)}</svg><div><span>{busy?'FREE IN':'OPEN FOR'}</span><strong>{minutes}<small>min</small></strong><p>{status}</p></div></div>
    <aside className="booking-agenda"><span>THE REST OF TODAY</span>{[room.next,960].map((start,i)=><article key={start}><p>{time(start)} — {time(start+45)}</p><h3>{privacy ? 'Reserved meeting' : i===0?'Creative workshop':'Leadership review'}</h3></article>)}</aside></div>
    {enabled && <div className="booking-action-area">{feedback==='working' ? <div className="booking-feedback" role="status"><LoaderCircle className="animate-spin"/><strong>{action==='end'?'Ending meeting…':action==='extend'?'Extending…':'Booking…'}</strong></div> : feedback==='success' ? <div className="booking-feedback" role="status"><Check/><strong>{message}</strong></div> : feedback==='conflict'||feedback==='failure' ? <div className="booking-feedback booking-notice" role="alert"><div><strong>{feedback==='conflict'?'Someone booked this room just now.':"Can't book right now. Try again, or book from your calendar."}</strong><p>{feedback==='conflict'?`Busy until ${time(room.current?.end ?? 870)}`:'Nothing has been queued.'}</p></div><Button className="booking-secondary" onClick={()=>setFeedback('idle')}>Dismiss</Button>{feedback==='failure'&&<Button className="booking-primary" onClick={()=>run('book')}>Try again</Button>}</div> : <>
      {!busy && durations.length>0 && <><div className="booking-durations" role="group" aria-label="Booking duration">{durations.map(n=><Button variant="outline" className={`booking-chip ${duration===n?'selected':''}`} aria-pressed={duration===n} key={n} onClick={()=>setDuration(n)}>{n===60?'1 hour':`${n} min`}</Button>)}</div><Button className="booking-primary" onClick={()=>run('book')}>Book now<ArrowRight/></Button></>}
      {busy && room.online && room.withinHours && (room.panelBooked ? <><div className="booking-extension"><Button className="booking-primary" disabled={!canExtend(effectiveRoom)} onClick={()=>run('extend')}><Plus/>Extend 15 min</Button>{!canExtend(effectiveRoom)&&<p>Next meeting starts at {time(room.next)}</p>}</div><Button className="booking-secondary" onClick={()=>run('end')}>End early</Button></> : <p className="booking-quiet">Booked in the calendar</p>)}
      {reason&&<p className="booking-reason">{!room.online&&<WifiOff/>}{reason}</p>}
    </>}</div>}
    <footer className="booking-footer"><span>{room.online?'Calendar connected':'Calendar offline'} · {provider}</span><span>FORUM / LUMINA DXP</span></footer>
    <Dialog open={overlay} onOpenChange={open=>{if(!open)setFeedback('idle')}}><DialogContent className={`booking-modal booking-${theme} booking-${appearance}`} onOpenAutoFocus={event=>{event.preventDefault(); document.getElementById('booking-safe')?.focus();}}><DialogTitle>{feedback==='confirm'?'End this meeting now?':'Enter room PIN'}</DialogTitle><DialogDescription>{feedback==='confirm'?'The room will become available immediately.':locked?'Too many attempts.':'Enter the four-digit PIN to continue.'}</DialogDescription>{feedback==='confirm'?<div className="booking-modal-actions"><Button id="booking-safe" className="booking-secondary" onClick={()=>setFeedback('idle')}>Keep</Button><Button className="booking-primary" onClick={()=>{if(pinRequired){setFeedback('pin');setPin('');}else execute()}}>End meeting</Button></div>:locked?<div className="booking-lockout" role="alert"><Lock/><strong>Too many attempts. Try again in 1 minute.</strong><p aria-live="polite">Keypad locked · resets in {lockRemain} seconds</p><Button id="booking-safe" className="booking-secondary" onClick={()=>setFeedback('idle')}>Close</Button></div>:<><div className="booking-pin-value" aria-label={`${pin.length} of 4 digits entered`}>{[0,1,2,3].map(i=><i key={i} className={pin.length>i?'filled':''}/>)}</div><p className="booking-pin-error" role="status">{wrong?`Wrong PIN. ${PIN_ATTEMPT_LIMIT-attempts} ${PIN_ATTEMPT_LIMIT-attempts===1?'attempt':'attempts'} left.`:' '}</p><div className="booking-pin-pad">{[1,2,3,4,5,6,7,8,9].map(n=><Button className="booking-secondary" key={n} onClick={()=>digits(String(n))}>{n}</Button>)}<Button id="booking-safe" className="booking-secondary" onClick={()=>setFeedback('idle')}>Cancel</Button><Button className="booking-secondary" onClick={()=>digits('0')}>0</Button><Button className="booking-secondary" aria-label="Delete digit" onClick={()=>setPin(pin.slice(0,-1))}><Delete/></Button></div></>}</DialogContent></Dialog>
    <Dialog open={extra!==null} onOpenChange={open=>{if(!open)setExtra(null)}}><DialogContent className={`booking-modal booking-sheet-modal booking-${theme} booking-${appearance}`}>{extra==='agenda'?<BookingTimetable room={effectiveRoom} provider={provider} timezone="Europe/Berlin" use24h={use24h} privacy={privacy} limited={false} onClose={()=>setExtra(null)}/>:<BookingInfo timezone="Europe/Berlin" onClose={()=>setExtra(null)}/>}</DialogContent></Dialog>
  </section>;
}
