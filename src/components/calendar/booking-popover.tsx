import { useEffect, useRef, useState } from "react";
import { CalendarCheck, Clock, ExternalLink, Lock, MapPin, MessageSquarePlus, Pencil, Square, Timer, Video, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { SOURCE_LABEL, calendar, fmtDate, fmtTime, person, recurrenceSummary, room, type Occurrence, type Scope } from "@/lib/calendar-data";
import { Avatar, ConflictIcon, ProviderBadge, RecurIcon, ResponseTag } from "./parts";

type Props = {
  occ: Occurrence; rect: DOMRect; canEdit: boolean; conflict: boolean;
  onClose: () => void; onEdit: () => void; onEndNow: () => void; onExtend: (min: number) => void; onCancel: () => void; onRequestChange: () => void;
};

export function BookingPopover({ occ, rect, canEdit, conflict, onClose, onEdit, onEndNow, onExtend, onCancel, onRequestChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest("[role=button],[role=dialog]")) onClose(); };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key); ref.current?.focus();
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [onClose]);
  const r = room(occ.roomId); const cal = calendar(occ.calendarId);
  const W = 340;
  const left = rect.right + W + 12 < window.innerWidth ? rect.right + 8 : Math.max(8, rect.left - W - 8);
  const top = Math.min(Math.max(8, rect.top), window.innerHeight - 460);
  const provider = cal?.provider;
  const openIn = provider === "google" ? "Open in Google" : provider === "microsoft" ? "Open in Outlook" : null;
  const [extend, setExtend] = useState(false);

  return <div ref={ref} tabIndex={-1} role="dialog" aria-label={`Booking details: ${occ.title}`} className="fixed z-50 max-h-[80vh] overflow-y-auto rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none" style={{ left, top, width: W }}>
    <div className="flex items-start gap-2 border-b border-border p-4">
      <div className="min-w-0 flex-1"><div className="mb-1 flex flex-wrap items-center gap-1.5">{cal && <ProviderBadge provider={cal.provider} />}{occ.status === "pending" && <span className="rounded bg-warning/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-warning-foreground">Pending approval</span>}{occ.external && <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider">Not a room booking</span>}{conflict && <span className="flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-destructive"><ConflictIcon />Conflict</span>}</div>
        <h3 className="font-display text-lg font-semibold leading-tight">{occ.title}</h3></div>
      <Button variant="ghost" size="icon" className="size-7" onClick={onClose} aria-label="Close details"><X className="size-4" /></Button>
    </div>
    <div className="space-y-2.5 p-4 text-sm">
      <p className="flex items-center gap-2"><Clock className="size-4 text-muted-foreground" />{fmtDate(occ.date)} · <span className="font-mono">{fmtTime(occ.startMin)}–{fmtTime(occ.endMin)}</span></p>
      {occ.recurrence && <p className="flex items-center gap-2 text-muted-foreground"><RecurIcon />{recurrenceSummary(occ.recurrence, occ.seriesStart)}</p>}
      <p className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" />{r ? `${r.name} · ${r.site}` : "No room"}</p>
      {occ.online && <p className="flex items-center gap-2"><Video className="size-4 text-muted-foreground" />Online meeting link attached</p>}
      {occ.privacy === "busy" && <p className="flex items-center gap-2 text-muted-foreground"><Lock className="size-4" />Room panel shows “Busy”</p>}
      <div className="flex items-center gap-2 rounded-md bg-surface p-2"><Avatar id={occ.organizerId} size="md" /><div className="text-xs">{occ.organizerId === "room" ? <><p className="font-medium">{r?.name} room account</p><p className="text-muted-foreground">Booked by <strong className="text-foreground">{occ.bookedBy}</strong> · no signed-in organizer</p></> : <><p className="font-medium">{person(occ.organizerId)?.name}</p><p className="text-muted-foreground">Organizer</p></>}</div></div>
      {occ.attendees.length > 0 && <div><p className="label-caps mb-1">Attendees</p><ul className="space-y-1">{occ.attendees.map((a) => <li key={a.personId} className="flex items-center gap-2 text-xs"><Avatar id={a.personId} size="xs" /><span className="flex-1">{person(a.personId)?.name}</span><ResponseTag r={a.response} /></li>)}</ul></div>}
      <dl className="grid grid-cols-2 gap-2 border-t border-border pt-2.5 text-xs"><div><dt className="label-caps">Calendar</dt><dd>{cal?.name}</dd></div><div><dt className="label-caps">Booked from</dt><dd>{SOURCE_LABEL[occ.source]}</dd></div></dl>
    </div>
    <div className="space-y-2 border-t border-border p-3">
      {occ.external ? <p className="text-xs text-muted-foreground">This is an event on a connected personal calendar, shown for context. It can only be changed in {provider === "google" ? "Google Calendar" : "Outlook"}.</p>
        : canEdit ? <>
          <div className="flex flex-wrap gap-1.5"><Button size="sm" onClick={onEdit}><Pencil className="size-3.5" />Edit</Button><Button size="sm" variant="outline" onClick={onEndNow}><Square className="size-3.5" />End now</Button><Button size="sm" variant="outline" aria-expanded={extend} onClick={() => setExtend(!extend)}><Timer className="size-3.5" />Extend</Button></div>
          {extend && <div className="flex gap-1.5">{[15, 30, 60].map((m) => <Button key={m} size="sm" variant="secondary" className="flex-1 font-mono" onClick={() => onExtend(m)}>+{m} min</Button>)}</div>}
          <Button size="sm" variant="ghost" className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onCancel}><XCircle className="size-3.5" />Cancel booking</Button>
        </> : <div className="rounded-md bg-secondary/60 p-2 text-xs"><p className="font-medium">Owned by {occ.organizerId === "room" ? "the room account" : person(occ.organizerId)?.name}</p><p className="text-muted-foreground">You can view this booking but not change it.</p><Button size="sm" variant="outline" className="mt-2" onClick={onRequestChange}><MessageSquarePlus className="size-3.5" />Request a change</Button></div>}
      {openIn && <Button size="sm" variant="ghost" className="w-full justify-start text-muted-foreground" onClick={onClose}><ExternalLink className="size-3.5" />{openIn}</Button>}
    </div>
  </div>;
}

const SCOPES: { v: Scope; label: string; help: string }[] = [
  { v: "one", label: "This occurrence", help: "Only this date changes. The rest of the series stays as it is." },
  { v: "following", label: "This and following", help: "Splits the series here. Earlier dates keep the old details." },
  { v: "all", label: "All occurrences", help: "Every date in the series changes, including past ones." },
];

export function RecurrenceScopeDialog({ open, action, onCancel, onConfirm }: { open: boolean; action: "edit" | "move" | "delete"; onCancel: () => void; onConfirm: (s: Scope) => void }) {
  const [scope, setScope] = useState<Scope>("one");
  useEffect(() => { if (open) setScope("one"); }, [open]);
  const verb = action === "delete" ? "Delete" : action === "move" ? "Move" : "Save";
  return <Dialog open={open} onOpenChange={(o) => !o && onCancel()}><DialogContent className="sm:max-w-md">
    <DialogHeader><DialogTitle className="flex items-center gap-2 font-display"><CalendarCheck className="size-4 text-primary" />{action === "delete" ? "Delete recurring booking" : action === "move" ? "Move recurring booking" : "Edit recurring booking"}</DialogTitle><DialogDescription>This booking is part of a series. What should change?</DialogDescription></DialogHeader>
    <RadioGroup value={scope} onValueChange={(v) => setScope(v as Scope)} className="gap-2">{SCOPES.map((s) => <Label key={s.v} htmlFor={`scope-${s.v}`} className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"><RadioGroupItem id={`scope-${s.v}`} value={s.v} className="mt-0.5" /><span><span className="block text-sm font-semibold">{s.label}</span><span className="text-xs text-muted-foreground">{s.help}</span></span></Label>)}</RadioGroup>
    <DialogFooter><Button variant="outline" onClick={onCancel}>Cancel</Button><Button variant={action === "delete" ? "destructive" : "default"} onClick={() => onConfirm(scope)}>{verb}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
