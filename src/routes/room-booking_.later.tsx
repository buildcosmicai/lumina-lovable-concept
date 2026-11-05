import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { FutureBookingPage } from '@/components/future-booking-page';
import { PANEL_SCENARIOS, type PanelScenario } from '@/lib/room-booking';

export const Route = createFileRoute('/room-booking_/later')({
  validateSearch: (search: Record<string, unknown>) => ({
    scenario: PANEL_SCENARIOS.some(([id])=>id===search['scenario']) ? search['scenario'] as PanelScenario : 'free' as PanelScenario,
    appearance: search['appearance'] === 'light' ? 'light' as const : 'dark' as const,
    privacy: search['privacy'] === true || search['privacy'] === 'true', pin: search['pin'] === true || search['pin'] === 'true',
    use24h: search['use24h'] !== false && search['use24h'] !== 'false', booking: search['booking'] !== false && search['booking'] !== 'false',
  }),
  head:()=>({meta:[{title:'Book Forum for later — Meridian · Lumina'},{name:'description',content:'Seven-day touch booking preview with availability, time selection and room PIN confirmation.'},{property:'og:title',content:'Book Forum for later — Meridian · Lumina'},{property:'og:description',content:'Choose a free meeting-room slot today or within the next six days.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
  component: LaterBooking,
});
function LaterBooking() {
  const search=Route.useSearch();
  const navigate=useNavigate();
  const stage=useRef<HTMLDivElement>(null);
  const [scale,setScale]=useState(1);
  useEffect(()=>{const measure=()=>setScale(Math.min(window.innerWidth/1920,(window.innerHeight-36)/1080));measure();window.addEventListener('resize',measure);return()=>window.removeEventListener('resize',measure)},[]);
  return <main className="future-stage" ref={stage}><p className="future-demo">Interactive demo · no calendar writes</p><div className="future-canvas" style={{transform:`translateX(-50%) scale(${scale})`}}><FutureBookingPage scenario={search.scenario} appearance={search.appearance} privacy={search.privacy} pinRequired={search.pin} use24h={search.use24h} bookingEnabled={search.booking} onCancel={()=>navigate({to:'/room-booking'})}/></div></main>;
}