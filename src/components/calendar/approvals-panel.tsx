import { useState } from "react";
import { Check, Inbox, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate, fmtTime, person, recurrenceSummary, room, type Booking } from "@/lib/calendar-data";
import { Avatar, EmptyState, RecurIcon } from "./parts";

export function ApprovalsPanel({ pending, onApprove, onDecline }: { pending: Booking[]; onApprove: (b: Booking) => void; onDecline: (b: Booking, reason: string) => void }) {
  const [declining, setDeclining] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  if (!pending.length) return <EmptyState icon={Inbox} title="Nothing to approve" body="Bookings for rooms that need approval will wait here." />;
  return <ul className="divide-y divide-border">{pending.map((b) => { const r = room(b.roomId); return <li key={b.id} className="p-4">
    <div className="flex items-start gap-3"><Avatar id={b.organizerId} size="md" /><div className="min-w-0 flex-1"><p className="font-semibold">{b.title}</p><p className="text-xs text-muted-foreground">{person(b.organizerId)?.name ?? `Booked by ${b.bookedBy}`} · {r?.name}</p><p className="mt-1 font-mono text-[11px]">{fmtDate(b.date)} · {fmtTime(b.startMin)}–{fmtTime(b.endMin)}</p>{b.recurrence && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground"><RecurIcon />{recurrenceSummary(b.recurrence, b.date)}</p>}</div></div>
    {declining === b.id ? <div className="mt-3 flex gap-2"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" aria-label="Decline reason" className="h-8 text-sm" autoFocus /><Button size="sm" variant="destructive" onClick={() => { onDecline(b, reason); setDeclining(null); setReason(""); }}>Decline</Button><Button size="sm" variant="ghost" onClick={() => setDeclining(null)}>Back</Button></div>
      : <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => onApprove(b)}><Check className="size-3.5" />Approve</Button><Button size="sm" variant="outline" onClick={() => setDeclining(b.id)}><X className="size-3.5" />Decline</Button></div>}
  </li>; })}</ul>;
}
