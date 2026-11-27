import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Link2, Loader2, Trash2, Video, X, RefreshCw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ME, PEOPLE, PROVIDER_LABEL, ROOMS, calendar, expand, fmtDate, fmtTime, freeSlots, parseTime, person, room, roomConflicts, seriesConflicts, type Booking, type Provider } from "@/lib/calendar-data";
import { Avatar, ConflictIcon, ProviderBadge, ResponseTag, calVar } from "./parts";
import { RecurrenceEditor } from "./recurrence-editor";

export type Draft = Omit<Booking, "id" | "calendarId" | "source" | "status"> & { id?: string };

export function newDraft(date: string, startMin: number, roomId?: string): Draft {
  return { title: "", roomId: roomId ?? "r-forum", date, startMin, endMin: Math.min(startMin + 60, 20 * 60), organizerId: ME, attendees: [{ personId: ME, response: "accepted" }], privacy: "title", online: false, description: "" };
}

type Props = {
  open: boolean; draft: Draft | null; bookings: Booking[]; connected: Record<Provider, boolean>; failSave: boolean;
  onClose: () => void; onConnect: (p: Provider) => void;
  onSave: (d: Draft, skip: string[], asRoomAccount: boolean) => void; onDelete: (d: Draft) => void;
};

export function BookingDialog({ open, draft, bookings, connected, failSave, onClose, onConnect, onSave, onDelete }: Props) {
  const [d, setD] = useState<Draft | null>(draft);
  const [custom, setCustom] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<"title" | "time" | "room", string>>>({});
  const [saving, setSaving] = useState(false);
  const [providerError, setProviderError] = useState(false);
  const [skip, setSkip] = useState(true);
  const [query, setQuery] = useState("");
  const [startText, setStartText] = useState(""); const [endText, setEndText] = useState("");
  useEffect(() => { setD(draft); setErrors({}); setProviderError(false); setCustom(false); setSaving(false); setStartText(draft ? fmtTime(draft.startMin) : ""); setEndText(draft ? fmtTime(draft.endMin) : ""); }, [draft]);

  const occ = useMemo(() => (d ? expand(bookings, d.date, d.date) : []), [bookings, d]);
  if (!d) return null;
  const r = room(d.roomId);
  const cal = r ? calendar(r.calendarId) : undefined;
  const provider = cal?.provider ?? "lumina";
  const needsConnect = provider !== "lumina" && !connected[provider];
  const clashes = roomConflicts(occ, d.roomId, d.date, d.startMin, d.endMin, d.id);
  const suggestions = r && clashes.length ? freeSlots(occ, r, d.date, d.endMin - d.startMin, d.startMin - 120, d.id) : [];
  const altRooms = clashes.length ? ROOMS.filter((x) => x.id !== d.roomId && x.capacity >= d.attendees.length && !roomConflicts(occ, x.id, d.date, d.startMin, d.endMin, d.id).length).slice(0, 3) : [];
  const seriesClash = d.recurrence ? seriesConflicts(bookings, { ...d, id: d.id ?? "__draft" }).filter((x) => x !== d.date) : [];
  const set = (p: Partial<Draft>) => setD({ ...d, ...p });

  const validate = () => {
    const e: Partial<Record<"title" | "time" | "room", string>> = {};
    if (!d.title.trim()) e.title = "Add a title so people know what the meeting is.";
    if (d.endMin <= d.startMin) e.time = "End time must be after the start time.";
    else if (r && d.endMin - d.startMin > r.rules.maxMinutes) e.time = `${r.name} allows bookings up to ${r.rules.maxMinutes / 60} hours.`;
    else if (r && (d.startMin < r.rules.workStart || d.endMin > r.rules.workEnd)) e.time = `${r.name} is bookable ${fmtTime(r.rules.workStart)}–${fmtTime(r.rules.workEnd)}.`;
    if (!d.roomId) e.room = "Choose a room.";
    setErrors(e); return !Object.keys(e).length;
  };
  const save = () => {
    if (!validate()) return;
    setSaving(true); setProviderError(false);
    setTimeout(() => { setSaving(false); if (failSave) { setProviderError(true); return; } onSave(d, skip ? seriesClash : [], needsConnect); }, 700);
  };
  const time = (which: "start" | "end", text: string) => { const v = parseTime(text); if (v !== null) set(which === "start" ? { startMin: v, endMin: Math.max(v + 15, v + (d.endMin - d.startMin)) } : { endMin: v }); };
  const matches = query ? PEOPLE.filter((p) => !d.attendees.some((a) => a.personId === p.id) && `${p.name} ${p.email}`.toLowerCase().includes(query.toLowerCase())).slice(0, 4) : [];

  return <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
    <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[560px]">
      <SheetHeader className="border-b border-border px-5 py-4"><SheetTitle className="font-display">{d.id ? "Edit booking" : "New booking"}</SheetTitle><SheetDescription>{d.id ? "Changes are written back to the room's calendar." : "Book a room on any connected calendar."}</SheetDescription></SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {providerError && <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" /><div className="flex-1"><p className="font-semibold">{PROVIDER_LABEL[provider]} didn't accept the booking</p><p className="text-muted-foreground">The calendar service timed out. Nothing was saved.</p></div><Button size="sm" variant="outline" onClick={save}><RefreshCw className="size-3" />Retry</Button></div>}
        {needsConnect && <div className="rounded-md border border-warning/50 bg-warning/10 p-3 text-xs"><div className="flex items-start gap-2"><Link2 className="mt-0.5 size-4 shrink-0 text-warning-foreground" /><div className="flex-1"><p className="font-semibold">You have not connected your {PROVIDER_LABEL[provider]} account</p><p className="mt-0.5 text-muted-foreground">This booking will be made by the room account and show you as “Booked by”.</p></div><Button size="sm" onClick={() => onConnect(provider)}>Connect</Button></div></div>}

        <div><Label htmlFor="bk-title" className="label-caps">Title</Label><Input id="bk-title" value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Sprint planning" aria-invalid={!!errors.title} className={cn("mt-1 h-10 text-base", errors.title && "border-destructive")} />{errors.title && <p className="mt-1 text-xs text-destructive">{errors.title}</p>}</div>

        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <div><Label className="label-caps">Room</Label>
            <Select value={d.roomId ?? ""} onValueChange={(v) => set({ roomId: v })}><SelectTrigger className="mt-1 h-10" aria-label="Room"><SelectValue placeholder="Choose a room" /></SelectTrigger>
              <SelectContent>{ROOMS.map((x) => { const busy = roomConflicts(occ, x.id, d.date, d.startMin, d.endMin, d.id).length > 0; return <SelectItem key={x.id} value={x.id}><span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: calVar(x.color) }} />{x.name}<span className="font-mono text-[10px] text-muted-foreground">{x.capacity}p · {x.equipment.join(", ")}</span><span className={cn("text-[10px] font-semibold", busy ? "text-destructive" : "text-accent")}>{busy ? "Busy" : "Free"}</span></span></SelectItem>; })}</SelectContent></Select></div>
          <div className="pb-2">{cal && <span className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Set by the room"><ProviderBadge provider={cal.provider} />{cal.name}</span>}</div>
        </div>

        <div><div className="grid grid-cols-3 gap-2">
          <div><Label htmlFor="bk-date" className="label-caps">Date</Label><Input id="bk-date" type="date" value={d.date} onChange={(e) => e.target.value && set({ date: e.target.value })} className="mt-1 h-10" /></div>
          <div><Label htmlFor="bk-s" className="label-caps">Start</Label><Input id="bk-s" value={startText} onChange={(e) => { setStartText(e.target.value); time("start", e.target.value); }} onBlur={() => { setStartText(fmtTime(d.startMin)); setEndText(fmtTime(d.endMin)); }} className={cn("mt-1 h-10 font-mono", errors.time && "border-destructive")} /></div>
          <div><Label htmlFor="bk-e" className="label-caps">End</Label><Input id="bk-e" value={endText} onChange={(e) => { setEndText(e.target.value); time("end", e.target.value); }} onBlur={() => setEndText(fmtTime(d.endMin))} className={cn("mt-1 h-10 font-mono", errors.time && "border-destructive")} /></div>
        </div>{errors.time && <p className="mt-1 text-xs text-destructive">{errors.time}</p>}
          <p className="mt-1.5 text-[11px] text-muted-foreground">All-day: off · room bookings are timed</p></div>

        {r && <AvailabilityStrip occ={occ.filter((o) => o.roomId === r.id && o.id !== d.id)} start={r.rules.workStart} end={r.rules.workEnd} sel={d} clash={clashes.length > 0} />}
        {clashes.length > 0 && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-destructive"><ConflictIcon />Room is busy {fmtTime(Math.min(...clashes.map((c) => c.startMin)))}–{fmtTime(Math.max(...clashes.map((c) => c.endMin)))} · {suggestions.length + altRooms.length} suggestions</p>
          {suggestions.length > 0 && <><p className="label-caps mt-2">Free in {r?.name}</p><div className="mt-1 flex flex-wrap gap-1.5">{suggestions.map((s) => <Button key={s.startMin} size="sm" variant="outline" className="h-8 font-mono text-xs" onClick={() => { set(s); setStartText(fmtTime(s.startMin)); setEndText(fmtTime(s.endMin)); }}>{fmtTime(s.startMin)}–{fmtTime(s.endMin)}</Button>)}</div></>}
          {altRooms.length > 0 && <><p className="label-caps mt-2">Other rooms free at this time</p><div className="mt-1 flex flex-wrap gap-1.5">{altRooms.map((x) => <Button key={x.id} size="sm" variant="outline" className="h-8 text-xs" onClick={() => set({ roomId: x.id })}><span className="size-2 rounded-full" style={{ background: calVar(x.color) }} />{x.name} · {x.capacity}p</Button>)}</div></>}
        </div>}

        <RecurrenceEditor value={d.recurrence} onChange={(rec) => set({ recurrence: rec })} date={d.date} custom={custom} onCustom={setCustom} />
        {seriesClash.length > 0 && <div className="rounded-md border border-warning/50 bg-warning/10 p-3 text-xs"><p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="size-3.5" />{seriesClash.length} occurrence{seriesClash.length > 1 ? "s" : ""} clash with existing bookings</p><div className="mt-1.5 flex flex-wrap gap-1">{seriesClash.slice(0, 8).map((x) => <span key={x} className="rounded bg-card px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-border">{fmtDate(x)}</span>)}{seriesClash.length > 8 && <span className="text-muted-foreground">+{seriesClash.length - 8}</span>}</div>
          <label className="mt-2 flex items-center gap-2"><Switch checked={skip} onCheckedChange={setSkip} aria-label="Skip clashing dates" />Skip those dates</label></div>}

        <div><Label className="label-caps flex items-center gap-1"><Users className="size-3" />Attendees</Label>
          <div className="mt-1 flex flex-wrap gap-1.5 rounded-md border border-input p-1.5">{d.attendees.map((a) => { const p = person(a.personId); return <span key={a.personId} className="flex items-center gap-1 rounded-full bg-secondary py-0.5 pl-0.5 pr-1.5 text-xs"><Avatar id={a.personId} size="xs" />{p?.name}<ResponseTag r={a.response} />{a.personId !== ME && <button type="button" aria-label={`Remove ${p?.name}`} onClick={() => set({ attendees: d.attendees.filter((x) => x.personId !== a.personId) })}><X className="size-3" /></button>}</span>; })}
            <div className="relative min-w-32 flex-1"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Add people…" aria-label="Add attendee" className="h-7 w-full bg-transparent px-1 text-sm outline-none" />
              {matches.length > 0 && <div role="listbox" className="absolute left-0 top-8 z-50 w-64 rounded-md border border-border bg-popover p-1 shadow-lg">{matches.map((p) => <button key={p.id} role="option" aria-selected={false} type="button" onClick={() => { set({ attendees: [...d.attendees, { personId: p.id, response: "pending" }] }); setQuery(""); }} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-secondary"><Avatar id={p.id} /><span><span className="block font-medium">{p.name}</span><span className="text-muted-foreground">{p.email}</span></span></button>)}</div>}</div></div></div>

        <div><Label htmlFor="bk-desc" className="label-caps">Description</Label><Textarea id="bk-desc" value={d.description} onChange={(e) => set({ description: e.target.value })} rows={3} className="mt-1" /></div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center justify-between rounded-md border border-border p-3 text-sm"><span className="flex items-center gap-2"><Video className="size-4 text-muted-foreground" />Online meeting</span><Switch checked={d.online} onCheckedChange={(v) => set({ online: v })} /></label>
          <div className="rounded-md border border-border p-2"><p className="label-caps px-1">Room panel shows</p><div className="mt-1 flex gap-1">{(["title", "busy"] as const).map((v) => <button key={v} type="button" aria-pressed={d.privacy === v} onClick={() => set({ privacy: v })} className={cn("flex-1 rounded px-2 py-1 text-xs", d.privacy === v ? "bg-primary text-primary-foreground" : "bg-secondary")}>{v === "title" ? "Title" : "“Busy”"}</button>)}</div></div>
        </div>

        <div className="flex items-center gap-3 rounded-md bg-surface p-3"><Avatar id={needsConnect ? "room" : d.organizerId} size="md" /><div className="text-xs"><p className="label-caps">Organizer</p><p className="font-medium">{needsConnect ? `${r?.name ?? "Room"} room account` : person(d.organizerId)?.name}{!needsConnect && d.organizerId === ME && " (you)"}</p>{needsConnect && <p className="text-muted-foreground">Booked by {person(ME)?.name}</p>}</div></div>
      </div>
      <div className="flex items-center gap-2 border-t border-border bg-card px-5 py-3">
        {d.id && <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(d)}><Trash2 className="size-4" />Delete booking</Button>}
        <Button variant="outline" className="ml-auto" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving} className="min-w-24">{saving ? <><Loader2 className="size-4 animate-spin" />Saving</> : "Save"}</Button>
      </div>
    </SheetContent>
  </Sheet>;
}

function AvailabilityStrip({ occ, start, end, sel, clash }: { occ: { key: string; startMin: number; endMin: number; title: string }[]; start: number; end: number; sel: { startMin: number; endMin: number }; clash: boolean }) {
  const pct = (m: number) => `${((Math.max(start, Math.min(end, m)) - start) / (end - start)) * 100}%`;
  return <div><div className="flex items-center justify-between"><p className="label-caps">Room today</p><p className="flex gap-3 text-[10px] text-muted-foreground"><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-muted-foreground/40" />Busy</span><span className="flex items-center gap-1"><span className="size-2 rounded-sm border-2 border-primary" />Your time</span></p></div>
    <div className="relative mt-1.5 h-9 overflow-hidden rounded-md border border-border bg-accent/10" aria-label="Room availability">
      {occ.map((o) => <div key={o.key} title={`${o.title} ${fmtTime(o.startMin)}–${fmtTime(o.endMin)}`} className="absolute inset-y-0 bg-muted-foreground/35" style={{ left: pct(o.startMin), width: `calc(${pct(o.endMin)} - ${pct(o.startMin)})` }} />)}
      <div className={cn("absolute inset-y-0.5 rounded border-2", clash ? "border-destructive bg-destructive/15" : "border-primary bg-primary/20")} style={{ left: pct(sel.startMin), width: `calc(${pct(sel.endMin)} - ${pct(sel.startMin)})` }} />
    </div>
    <div className="mt-0.5 flex justify-between font-mono text-[9px] text-muted-foreground"><span>{fmtTime(start)}</span><span>{fmtTime((start + end) / 2)}</span><span>{fmtTime(end)}</span></div></div>;
}
