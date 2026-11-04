import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Maximize, Moon, Sun, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RoomBookingPanel } from '@/components/room-booking-panel';
import { PANEL_SCENARIOS, type PanelScenario } from '@/lib/room-booking';
import { useScreenSettings } from '@/lib/use-screen-settings';
import { resolveScreenLogo } from '@/lib/screen-settings';

export const Route = createFileRoute('/room-booking')({
  head:()=>({meta:[{title:'Meridian room panel booking — Lumina DXP'},{name:'description',content:'Explore Meridian touch booking states with Android implementation notes.'},{property:'og:title',content:'Meridian room panel booking — Lumina DXP'},{property:'og:description',content:'Landscape room booking, extension and release designs in light and dark.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
  component: RoomBookingPreview,
});
function RoomBookingPreview(){
  const { settings, ready } = useScreenSettings();
  const theme = 'meridian' as const;
  const [appearance,setAppearance]=useState<'light'|'dark'>('dark');
  const [scenario,setScenario]=useState<PanelScenario>('free');
  const [provider,setProvider]=useState('Google Workspace');
  const [device,setDevice]=useState('wall');
  const [use24h,setUse24h]=useState(true);
  const [privacy,setPrivacy]=useState(false);
  const [pin,setPin]=useState(false);
  const [booking,setBooking]=useState(true);
  const [full,setFull]=useState(false);
  const [workspaceLogo,setWorkspaceLogo]=useState<string|null>(null);
  const [roomLogo,setRoomLogo]=useState<string|null>(null);
  const logo = roomLogo ?? workspaceLogo ?? resolveScreenLogo(settings, 'ms-forum', appearance);
  useEffect(() => { if (ready) { setUse24h(settings.use24h); setPrivacy(settings.privacy); } }, [ready, settings.use24h, settings.privacy]);
  const pickLogo = (setter:(url:string|null)=>void) => (event:React.ChangeEvent<HTMLInputElement>) => { const file=event.target.files?.[0]; if(file) setter(URL.createObjectURL(file)); event.target.value=''; };
  const stageRef=useRef<HTMLDivElement>(null);
  const [scale,setScale]=useState(1);
  useEffect(()=>{
    const el=stageRef.current; if(!el||device!=='wall') return;
    const measure=()=>{ const width=el.clientWidth; const availHeight=window.innerHeight-(full?90:0); setScale(Math.min(width/1920, availHeight/1080)); };
    measure();
    const ro=new ResizeObserver(measure); ro.observe(el);
    window.addEventListener('resize',measure);
    return ()=>{ ro.disconnect(); window.removeEventListener('resize',measure); };
  },[device,full]);
  return <main className={`booking-workbench ${full?'booking-fullscreen':''}`}>
    <header className="booking-preview-heading"><div><Button asChild variant="ghost" size="icon" aria-label="Back to layouts"><Link to="/layouts"><ArrowLeft/></Link></Button><div><p>LUMINA DXP / DESIGN REVIEW</p><h1>Meridian · Room panel booking</h1></div></div><div><span className="booking-demo-label">Interactive demo · no calendar writes</span><Button asChild variant="outline"><a href="/room-booking-android.md" download><FileText/>Android handoff</a></Button></div></header>
    <div className="booking-preview-toolbar"><strong>Meridian</strong><label>State<select aria-label="Preview state" value={scenario} onChange={e=>setScenario(e.target.value as PanelScenario)}>{PANEL_SCENARIOS.map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><Button variant="outline" aria-label={`Switch to ${appearance==='dark'?'light':'dark'}`} onClick={()=>setAppearance(appearance==='dark'?'light':'dark')}>{appearance==='dark'?<Sun/>:<Moon/>}{appearance==='dark'?'Light':'Dark'}</Button><label>Size<select aria-label="Device size" value={device} onChange={e=>setDevice(e.target.value)}><option value="wall">Wall panel · 1920 × 1080</option><option value="phone">Phone · 6″ · 2340 × 1080</option></select></label><Button variant="ghost" size="icon" aria-label="Full screen panel" onClick={()=>setFull(!full)}><Maximize/></Button></div>
    <div className="booking-preview-options"><label>Calendar<select aria-label="Calendar provider" value={provider} onChange={e=>setProvider(e.target.value)}><option>Google Workspace</option><option>Microsoft 365</option></select></label><label><input type="checkbox" checked={booking} onChange={e=>setBooking(e.target.checked)}/>Booking on</label><label><input type="checkbox" checked={use24h} onChange={e=>setUse24h(e.target.checked)}/>24-hour time</label><label><input type="checkbox" checked={privacy} onChange={e=>setPrivacy(e.target.checked)}/>Private meeting titles</label><label><input type="checkbox" checked={pin} onChange={e=>setPin(e.target.checked)}/>Require PIN</label><label>Company logo<input className="booking-file" aria-label="Workspace logo file" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={pickLogo(setWorkspaceLogo)}/>{workspaceLogo ? <span className="booking-file-set">Workspace logo set<button type="button" onClick={()=>setWorkspaceLogo(null)}>Remove</button></span> : <span className="booking-file-btn">Upload…</span>}</label><label>Room logo override<input className="booking-file" aria-label="Room logo override file" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={pickLogo(setRoomLogo)}/>{roomLogo ? <span className="booking-file-set">Room logo set<button type="button" onClick={()=>setRoomLogo(null)}>Remove</button></span> : <span className="booking-file-btn">Upload…</span>}</label>{logo&&workspaceLogo&&roomLogo&&<span>Room logo overrides the workspace logo</span>}{(pin||scenario==='pin'||scenario==='wrong-pin'||scenario==='pin-lockout')&&<span>Demo PIN: 1234</span>}</div>
    <p className="booking-baseline-note">{booking?'Booking on: the action strip appears under the room status.':'Booking off: the panel is the standard read-only Meridian layout — no action strip, no reason text.'}</p>
    <div ref={stageRef} className={`booking-preview-stage booking-device-${device}`} style={device==='wall'?{height:Math.round(scale*1080)}:undefined}>{device==='wall'
      ?<div className="booking-panel-canvas" style={{transform:`translateX(-50%) scale(${scale})`}}><RoomBookingPanel key={`${theme}-${scenario}`} theme={theme} appearance={appearance} scenario={scenario} provider={provider} use24h={use24h} privacy={privacy} pinRequired={pin} bookingEnabled={booking} logo={logo}/></div>
      :<RoomBookingPanel key={`${theme}-${scenario}`} theme={theme} appearance={appearance} scenario={scenario} provider={provider} use24h={use24h} privacy={privacy} pinRequired={pin} bookingEnabled={booking} logo={logo}/>}</div>
    <section className="booking-handoff"><h2>Android handoff</h2><p>Meridian only for now. Touch controls share the same states for Google Workspace and Microsoft 365.</p><div><article><h3>Touch components</h3><p>Duration chip 104 × 64 dp · Primary action 240 × 72 dp · Secondary action 160 × 64 dp · PIN key minimum 72 × 64 dp · Dialog 480 dp wide · Timetable and Information are full-screen panels with a 48 dp close button.</p></article><article><h3>Wall panel · 1920 × 1080</h3><p>Designed natively at 1920 × 1080. 56 dp outer spacing · 24 dp columns · 16 dp control gaps · Room 104 sp · Message 72 sp · Status 40 sp · Buttons 32 sp · Body 24 sp.</p></article><article><h3>Company logo</h3><p>The customer logo replaces the Meridian wordmark at top-left; the room name stays in the small line. A workspace logo is the default and a room can override it. Customers upload light and dark variants; the panel shows the variant matching its appearance.</p></article><article><h3>Phone · 6″ landscape</h3><p>16 dp outer spacing · 16 dp columns · 8 dp control gaps · Room 40 sp · Message 32 sp · Status 24 sp · Buttons 20 sp · Body 16 sp. All touch targets ≥ 56 dp.</p></article></div><details><summary>Assumptions and scope</summary><p>Four-digit PIN; three wrong attempts lock the keypad for 60 seconds; 20-second timeout for PIN, confirmations and errors; 4-second success. Samples use Forum on 4 November at 13:30. Light/dark are selected for review; Android selects them by the room’s time-of-day policy. Phone pixels must be converted using device density, not treated as dp. Live booking, server-side PIN validation and server permission changes must be connected by the Android developer. No offline queue. Customer colours remain configurable through semantic status tokens.</p></details></section>
  </main>;
}
