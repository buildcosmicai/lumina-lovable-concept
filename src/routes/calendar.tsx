import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, BookOpen, CalendarCheck, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, FlaskConical, Gauge, Handshake, Images, Inbox, Keyboard, KeyRound, Layers, ListVideo, MessageSquare, Monitor, PanelLeftOpen, Plus, Settings, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Calendar as DatePicker } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { CALENDARS, DAY_END, ME, ROOMS, addDays, addMonths, applyScoped, calendar, conflictKeys, expand, fmtDate, fmtMonth, fmtTime, localToday, mockBookings, person, room, roomConflicts, startOfWeek, type Booking, type CalendarAccount, type Change, type Occurrence, type Provider, type Room, type Scope } from "@/lib/calendar-data";
import { MonthGrid, ResourceDayView, WeekView, type ColorBy } from "@/components/calendar/calendar-grid";
import { CalendarsSidebar, type RoomFilter } from "@/components/calendar/calendars-sidebar";
import { BookingDialog, newDraft, type Draft } from "@/components/calendar/booking-dialog";
import { BookingPopover, RecurrenceScopeDialog } from "@/components/calendar/booking-popover";
import { ManageCalendars } from "@/components/calendar/manage-calendars";
import { RoomRulesDrawer } from "@/components/calendar/room-rules-drawer";
import { ApprovalsPanel } from "@/components/calendar/approvals-panel";
import { EmptyState } from "@/components/calendar/parts";

type View = "day" | "week" | "month";

export const Route = createFileRoute("/calendar")({
  validateSearch: (s: Record<string, unknown>): { view?: View } => (s["view"] === "day" || s["view"] === "week" || s["view"] === "month" ? { view: s["view"] } : {}),
  head: () => ({ meta: [
    { title: "Calendar — Lumina room bookings" },
    { name: "description", content: "Book and manage meeting rooms across Lumina, Google Workspace and Microsoft 365 calendars." },
    { property: "og:title", content: "Calendar — Lumina room bookings" },
    { property: "og:description", content: "One calendar for every meeting room, with recurring bookings, approvals and conflict checks." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: CalendarPage,
});

const NAV_ITEMS = [
  { label: "Control Center", icon: Gauge, to: "/control-center" as const },
  { label: "Pulse", icon: Activity, to: "/pulse" as const },
  { label: "Screens", icon: Monitor, to: "/screens" as const },
  { label: "Schedules", icon: CalendarDays, to: "/schedules" as const },
  { label: "Calendar", icon: CalendarCheck, to: "/calendar" as const },
  { label: "Media", icon: Images, to: "/media" as const },
  { label: "Playlists", icon: ListVideo, to: "/playlists" as const },
  { label: "Layouts", icon: Layers, to: "/layouts" as const },
  { label: "Licensing", icon: KeyRound, to: "/settings/plan" as const },
  { label: "Users", icon: Users, to: "/users" as const },
  { label: "Partners", icon: Handshake, to: "/partners" as const },
  { label: "AI Assistant", icon: MessageSquare, to: "/assistant" as const },
  { label: "Help", icon: BookOpen, to: "/help" as const },
];

type Mode = "normal" | "loading" | "empty" | "error";
type ScopeReq = { action: "edit" | "move" | "delete"; occ: Occurrence; change: Change | null };
const isoToDate = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1); };
const dateToIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const newId = () => `b-${Math.random().toString(36).slice(2, 8)}`;

function CalendarPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view: View = search.view ?? "week";
  const setView = useCallback((v: View) => navigate({ search: { view: v }, replace: true }), [navigate]);
  const [anchor, setAnchor] = useState(localToday);
  const [bookings, setBookings] = useState<Booking[]>(() => mockBookings(startOfWeek(localToday())));
  const [calendars, setCalendars] = useState<CalendarAccount[]>(CALENDARS);
  const [rooms, setRooms] = useState<Room[]>(ROOMS);
  const [hiddenCals, setHiddenCals] = useState<Set<string>>(new Set());
  const [hiddenRooms, setHiddenRooms] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<RoomFilter>({ site: "all", capacity: 0, equipment: "all" });
  const [colorBy, setColorBy] = useState<ColorBy>("room");
  const [panel, setPanel] = useState(true);
  const [mode, setMode] = useState<Mode>("normal");
  const [failSave, setFailSave] = useState(false);
  const [connected, setConnected] = useState<Record<Provider, boolean>>({ lumina: true, google: true, microsoft: true });
  const [popover, setPopover] = useState<{ occ: Occurrence; rect: DOMRect } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingOcc, setEditingOcc] = useState<Occurrence | null>(null);
  const [scope, setScope] = useState<ScopeReq | null>(null);
  const [roomOpen, setRoomOpen] = useState<Room | null>(null);
  const [manage, setManage] = useState(false);
  const [approvals, setApprovals] = useState(false);
  const [datePick, setDatePick] = useState(false);

  // Keep the shared room list in step with rule edits so helpers read current rules.
  useEffect(() => { rooms.forEach((r) => { const i = ROOMS.findIndex((x) => x.id === r.id); if (i >= 0) ROOMS[i] = r; }); }, [rooms]);
  useEffect(() => { calendars.forEach((c) => { const i = CALENDARS.findIndex((x) => x.id === c.id); if (i >= 0) CALENDARS[i] = c; else CALENDARS.push(c); }); }, [calendars]);

  const failing = mode === "error" ? "c-gws-mcr" : null;
  const shownCalendars = calendars.map((c) => (c.id === failing ? { ...c, sync: "error" as const, errorDetail: "Google returned 503 while syncing." } : c));
  const visibleRooms = rooms.filter((r) => (filter.site === "all" || r.site === filter.site) && r.capacity >= filter.capacity && (filter.equipment === "all" || r.equipment.includes(filter.equipment)));
  const [from, to] = view === "day" ? [anchor, anchor] : view === "week" ? [startOfWeek(anchor), addDays(startOfWeek(anchor), 6)] : [startOfWeek(anchor.slice(0, 8) + "01"), addDays(startOfWeek(anchor.slice(0, 8) + "01"), 41)];
  const source = mode === "empty" ? [] : bookings;
  const all = useMemo(() => expand(source, from, to), [source, from, to]);
  const conflicts = useMemo(() => conflictKeys(all), [all]);
  const occurrences = all.filter((o) => {
    const cal = calendars.find((c) => c.id === o.calendarId);
    if (!cal?.enabled || hiddenCals.has(o.calendarId) || o.calendarId === failing) return false;
    if (o.roomId && (hiddenRooms.has(o.roomId) || !visibleRooms.some((r) => r.id === o.roomId))) return false;
    return true;
  });
  const pending = bookings.filter((b) => b.status === "pending");

  const canEdit = useCallback((o: Occurrence) => !o.external && calendar(o.calendarId)?.sync !== "permission" && (o.organizerId === ME || o.organizerId === "room"), []);

  const step = (dir: number) => setAnchor((a) => (view === "day" ? addDays(a, dir) : view === "week" ? addDays(a, dir * 7) : addMonths(a, dir)));
  const openNew = useCallback((date = localToday(), startMin?: number, roomId?: string) => {
    const now = new Date(); const m = startMin ?? Math.min(DAY_END - 60, Math.max(9 * 60, Math.ceil((now.getHours() * 60 + now.getMinutes()) / 30) * 30));
    setEditingOcc(null); setPopover(null); setDraft(newDraft(date, m, roomId));
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input,textarea,[contenteditable],[role=dialog],[role=listbox]")) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); openNew(anchor); }
      else if (e.key === "t" || e.key === "T") setAnchor(localToday());
      else if (e.key === "1") setView("day"); else if (e.key === "2") setView("week"); else if (e.key === "3") setView("month");
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [anchor, openNew, setView]);

  const commit = (next: Booking[], message: string, check?: { roomId: string | null; date: string; startMin: number; endMin: number; id: string }) => {
    setBookings(next);
    if (check) { const clash = roomConflicts(expand(next, check.date, check.date), check.roomId, check.date, check.startMin, check.endMin, check.id); if (clash.length) { toast.warning("Saved with a conflict", { description: `${room(check.roomId)?.name} is also booked ${fmtTime(clash[0]!.startMin)}–${fmtTime(clash[0]!.endMin)}.` }); return; } }
    toast.success(message);
  };
  const runScoped = (req: ScopeReq, s: Scope) => {
    const next = applyScoped(bookings, req.occ, s, req.change, newId);
    const label = { one: "this occurrence", following: "this and following", all: "all occurrences" }[s];
    commit(next, req.change ? `Updated ${label}` : `Deleted ${label}`, req.change ? { roomId: req.change.roomId ?? req.occ.roomId, date: req.change.date ?? req.occ.date, startMin: req.change.startMin ?? req.occ.startMin, endMin: req.change.endMin ?? req.occ.endMin, id: req.occ.id } : undefined);
    setScope(null); setDraft(null); setPopover(null);
  };
  const onDrop = (o: Occurrence, change: Change) => {
    if (o.recurrence) { setScope({ action: "move", occ: o, change }); return; }
    commit(bookings.map((b) => (b.id === o.id ? { ...b, ...change, calendarId: change.roomId ? room(change.roomId)?.calendarId ?? b.calendarId : b.calendarId } : b)), change.roomId ? `Moved to ${room(change.roomId)?.name}` : `Moved to ${fmtDate(change.date ?? o.date)} ${fmtTime(change.startMin ?? o.startMin)}`, { roomId: change.roomId ?? o.roomId, date: change.date ?? o.date, startMin: change.startMin ?? o.startMin, endMin: change.endMin ?? o.endMin, id: o.id });
  };
  const onSave = (d: Draft, skip: string[], asRoom: boolean) => {
    const r = room(d.roomId);
    if (!d.id) {
      const b: Booking = { ...d, id: newId(), calendarId: r?.calendarId ?? "c-lumina", source: "lumina", status: r?.rules.approval ? "pending" : "confirmed", organizerId: asRoom ? "room" : ME, bookedBy: asRoom ? person(ME)?.name : undefined, exceptions: Object.fromEntries(skip.map((x) => [x, "skip" as const])) };
      commit([...bookings, b], b.status === "pending" ? `Sent for approval — ${r?.name} needs an approver` : `Booked ${r?.name} · ${fmtDate(d.date)} ${fmtTime(d.startMin)}`);
      setDraft(null); return;
    }
    const change: Change = { title: d.title, startMin: d.startMin, endMin: d.endMin, roomId: d.roomId, privacy: d.privacy, online: d.online, description: d.description, attendees: d.attendees, recurrence: d.recurrence };
    if (editingOcc?.recurrence) { setScope({ action: "edit", occ: editingOcc, change: { ...change, date: d.date } }); return; }
    commit(bookings.map((b) => (b.id === d.id ? { ...b, ...change, date: d.date, calendarId: r?.calendarId ?? b.calendarId } : b)), "Booking saved");
    setDraft(null);
  };
  const deleteOcc = (o: Occurrence) => {
    if (o.recurrence) { setScope({ action: "delete", occ: o, change: null }); return; }
    const prev = bookings; setBookings(bookings.filter((b) => b.id !== o.id)); setPopover(null); setDraft(null);
    toast("Booking cancelled", { description: o.title, action: { label: "Undo", onClick: () => setBookings(prev) } });
  };
  const adjust = (o: Occurrence, endMin: number, msg: string) => {
    const clash = roomConflicts(all, o.roomId, o.date, o.startMin, endMin, o.id);
    if (clash.length) { toast.error("Can't extend", { description: `${room(o.roomId)?.name} is booked from ${fmtTime(clash[0]!.startMin)}.` }); return; }
    const next = o.recurrence ? applyScoped(bookings, o, "one", { startMin: o.startMin, endMin }) : bookings.map((b) => (b.id === o.id ? { ...b, endMin } : b));
    setBookings(next); setPopover(null); toast.success(msg);
  };

  const title = view === "month" ? fmtMonth(anchor) : view === "week" ? `${fmtDate(startOfWeek(anchor), false)} – ${fmtDate(addDays(startOfWeek(anchor), 6), false)}` : fmtDate(anchor);
  const gridProps = { occurrences, conflicts, colorBy, canEdit, onSelect: (occ: Occurrence, rect: DOMRect) => setPopover({ occ, rect }), onCreate: (d: string, m: number, r?: string) => openNew(d, m, r), onDrop };

  return <div className="flex h-screen min-w-[1000px] overflow-hidden bg-surface text-foreground">
    <Toaster />
    <aside className="flex h-screen w-16 shrink-0 flex-col items-center border-r border-border bg-surface py-3">
      <Link to="/control-center" aria-label="Control Centre home" className="mb-5 grid size-9 place-items-center rounded-md bg-primary text-primary-foreground shadow-sm"><Layers className="size-4" /></Link>
      <nav aria-label="Primary navigation" className="flex flex-col items-center gap-0.5">{NAV_ITEMS.map((item) => <Button key={item.label} asChild variant="ghost" size="icon" className={cn("size-9 text-muted-foreground", item.to === "/calendar" && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary")}><Link to={item.to} title={item.label} aria-label={item.label} aria-current={item.to === "/calendar" ? "page" : undefined}><item.icon className="size-4" /></Link></Button>)}</nav>
      <Button variant="ghost" size="icon" title="Settings" aria-label="Settings" className="mt-auto size-9 text-muted-foreground" asChild><Link to="/settings"><Settings className="size-4" /></Link></Button>
    </aside>
    {panel && <CalendarsSidebar calendars={shownCalendars} hidden={hiddenCals} onToggleCal={(id) => setHiddenCals((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })} onRetry={(id) => { if (id === failing) setMode("normal"); toast.success("Sync restarted", { description: calendar(id)?.name }); }}
      rooms={visibleRooms} allRooms={rooms} hiddenRooms={hiddenRooms} onToggleRoom={(id) => setHiddenRooms((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })} onOpenRoom={setRoomOpen} filter={filter} onFilter={setFilter} onManage={() => setManage(true)} onCollapse={() => setPanel(false)} />}
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-card px-4">
        {!panel && <Button variant="ghost" size="icon" className="size-8" onClick={() => setPanel(true)} aria-label="Show calendars panel"><PanelLeftOpen className="size-4" /></Button>}
        <div className="mr-2"><h1 className="font-display text-base font-semibold">Calendar</h1><p className="label-caps">Room bookings</p></div>
        <div className="flex items-center gap-1"><Button variant="outline" size="icon" className="size-8" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft className="size-4" /></Button><Button variant="outline" size="sm" className="h-8" onClick={() => setAnchor(localToday())}>Today</Button><Button variant="outline" size="icon" className="size-8" onClick={() => step(1)} aria-label="Next"><ChevronRight className="size-4" /></Button></div>
        <Popover open={datePick} onOpenChange={setDatePick}><PopoverTrigger asChild><Button variant="ghost" className="h-8 font-display text-sm font-semibold" aria-label="Pick a date">{title}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><DatePicker mode="single" selected={isoToDate(anchor)} defaultMonth={isoToDate(anchor)} onSelect={(d) => { if (d) { setAnchor(dateToIso(d)); setDatePick(false); } }} className="p-3 pointer-events-auto" /></PopoverContent></Popover>
        <div className="ml-auto flex items-center gap-2">
          <div role="tablist" aria-label="View" className="flex rounded-md bg-secondary p-0.5">{(["day", "week", "month"] as View[]).map((v, i) => <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} title={`${i + 1}`} className={cn("rounded px-3 py-1 text-xs font-medium capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring", view === v ? "bg-card shadow-sm" : "text-muted-foreground")}>{v}</button>)}</div>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8 text-xs">Colour: {colorBy === "room" ? "Room" : colorBy === "calendar" ? "Calendar" : "Status"}</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuLabel>Colour by</DropdownMenuLabel><DropdownMenuRadioGroup value={colorBy} onValueChange={(v) => setColorBy(v as ColorBy)}><DropdownMenuRadioItem value="room">Room</DropdownMenuRadioItem><DropdownMenuRadioItem value="calendar">Calendar</DropdownMenuRadioItem><DropdownMenuRadioItem value="status">Status</DropdownMenuRadioItem></DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>
          <Button variant={approvals ? "secondary" : "outline"} size="sm" className="h-8 text-xs" onClick={() => setApprovals(!approvals)} aria-pressed={approvals}><Inbox className="size-3.5" />Approvals{pending.length > 0 && <span className="rounded-full bg-primary px-1.5 font-mono text-[10px] text-primary-foreground">{pending.length}</span>}</Button>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label="Preview states"><FlaskConical className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56"><DropdownMenuLabel>Preview states</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={mode} onValueChange={(v) => setMode(v as Mode)}><DropdownMenuRadioItem value="normal">Normal</DropdownMenuRadioItem><DropdownMenuRadioItem value="loading">Loading</DropdownMenuRadioItem><DropdownMenuRadioItem value="empty">Empty</DropdownMenuRadioItem><DropdownMenuRadioItem value="error">Sync problem</DropdownMenuRadioItem></DropdownMenuRadioGroup>
            <DropdownMenuSeparator /><DropdownMenuCheckboxItem checked={!connected.google} onCheckedChange={(v) => setConnected({ ...connected, google: !v })}>Google not connected</DropdownMenuCheckboxItem><DropdownMenuCheckboxItem checked={failSave} onCheckedChange={setFailSave}>Next save fails</DropdownMenuCheckboxItem>
            <DropdownMenuSeparator /><button type="button" className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-secondary" onClick={() => { setAnchor(localToday()); setView("week"); setDraft({ ...newDraft(startOfWeek(localToday()), 13 * 60 + 15, "r-forum"), title: "Conflict demo" }); }}>Open a conflicting booking</button></DropdownMenuContent></DropdownMenu>
          <Button size="sm" className="h-8" onClick={() => openNew(anchor)}><Plus className="size-4" />New booking</Button>
        </div>
      </header>
      {failing && <div role="alert" className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs"><AlertTriangle className="size-4 text-destructive" /><span><strong>Manchester rooms</strong> couldn't sync — Google returned 503. Other calendars are up to date.</span><Button size="sm" variant="outline" className="ml-auto h-7" onClick={() => { setMode("normal"); toast.success("Manchester rooms synced"); }}>Retry</Button></div>}
      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1 overflow-auto bg-card">
          {mode === "loading" ? <LoadingGrid /> : <>
            {view === "week" && <WeekView anchor={anchor} {...gridProps} />}
            {view === "day" && (visibleRooms.filter((r) => !hiddenRooms.has(r.id)).length ? <ResourceDayView date={anchor} rooms={visibleRooms.filter((r) => !hiddenRooms.has(r.id))} {...gridProps} /> : <EmptyState icon={CalendarDays} title="No rooms shown" body="Turn rooms back on in the side panel or clear the filters." />)}
            {view === "month" && <MonthGrid anchor={anchor} occurrences={occurrences} conflicts={conflicts} colorBy={colorBy} onSelect={gridProps.onSelect} onMore={(d) => { setAnchor(d); setView("day"); }} onCreate={(d) => openNew(d)} />}
            {mode === "empty" && <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="pointer-events-auto rounded-xl border border-border bg-card shadow-lg"><EmptyState icon={CalendarPlus} title="No bookings yet" body="Click an empty slot or create a booking to fill this week." action={<Button size="sm" onClick={() => openNew(anchor)}><Plus className="size-3.5" />New booking</Button>} /></div></div>}
          </>}
          <p className="sticky bottom-0 left-0 flex items-center gap-2 border-t border-border bg-card/95 px-4 py-1.5 text-[11px] text-muted-foreground backdrop-blur"><Keyboard className="size-3.5" /><kbd className="rounded border border-border px-1 font-mono">N</kbd> new booking <kbd className="rounded border border-border px-1 font-mono">T</kbd> today <kbd className="rounded border border-border px-1 font-mono">1</kbd>/<kbd className="rounded border border-border px-1 font-mono">2</kbd>/<kbd className="rounded border border-border px-1 font-mono">3</kbd> day, week, month · drag to move, drag the bottom edge to resize</p>
        </main>
        {approvals && <aside aria-label="Approvals" className="w-80 shrink-0 overflow-y-auto border-l border-border bg-card"><div className="flex h-11 items-center justify-between border-b border-border px-4"><p className="font-display text-sm font-semibold">Approvals <span className="font-mono text-xs text-muted-foreground">{pending.length}</span></p><Button variant="ghost" size="icon" className="size-7" onClick={() => setApprovals(false)} aria-label="Close approvals"><X className="size-3.5" /></Button></div>
          <ApprovalsPanel pending={pending} onApprove={(b) => { setBookings(bookings.map((x) => (x.id === b.id ? { ...x, status: "confirmed" } : x))); toast.success(`Approved ${b.title}`); }} onDecline={(b, reason) => { setBookings(bookings.filter((x) => x.id !== b.id)); toast(`Declined ${b.title}`, { description: reason || "No reason given." }); }} /></aside>}
      </div>
    </div>
    {popover && <BookingPopover key={popover.occ.key} occ={popover.occ} rect={popover.rect} canEdit={canEdit(popover.occ)} conflict={conflicts.has(popover.occ.key)} onClose={() => setPopover(null)}
      onEdit={() => { const o = popover.occ; setEditingOcc(o); setDraft({ ...o, id: o.id, date: o.date }); setPopover(null); }}
      onEndNow={() => { const o = popover.occ; const n = new Date(); const now = n.getHours() * 60 + n.getMinutes(); if (o.date !== localToday() || now < o.startMin || now >= o.endMin) { toast.info("End now is for meetings in progress", { description: "This booking isn't running right now." }); return; } adjust(o, Math.max(o.startMin + 5, now), "Meeting ended — room released"); }}
      onExtend={(m) => adjust(popover.occ, Math.min(DAY_END, popover.occ.endMin + m), `Extended by ${m} min`)}
      onCancel={() => deleteOcc(popover.occ)} onRequestChange={() => { toast.success("Change request sent", { description: `${person(popover.occ.organizerId)?.name ?? "The room owner"} will be notified.` }); setPopover(null); }} />}
    <BookingDialog open={!!draft} draft={draft} bookings={source} connected={connected} failSave={failSave} onClose={() => setDraft(null)} onConnect={(p) => { setConnected({ ...connected, [p]: true }); toast.success(`${p === "google" ? "Google" : "Microsoft"} account connected`); }} onSave={onSave}
      onDelete={() => { if (editingOcc) deleteOcc(editingOcc); }} />
    <RecurrenceScopeDialog open={!!scope} action={scope?.action ?? "edit"} onCancel={() => setScope(null)} onConfirm={(s) => scope && runScoped(scope, s)} />
    <RoomRulesDrawer room={roomOpen} calendars={calendars} onClose={() => setRoomOpen(null)} onSave={(r) => { setRooms(rooms.map((x) => (x.id === r.id ? r : x))); setRoomOpen(null); toast.success(`${r.name} rules saved`); }} />
    <ManageCalendars open={manage} onClose={() => setManage(false)} calendars={calendars} onChange={setCalendars} connected={connected} onConnected={(p, v) => setConnected({ ...connected, [p]: v })} />
  </div>;
}

function LoadingGrid() {
  return <div aria-busy="true" aria-label="Loading bookings" className="space-y-3 p-4"><div className="grid grid-cols-7 gap-2">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-8" />)}</div><div className="grid grid-cols-7 gap-2">{Array.from({ length: 7 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-16" style={{ marginTop: (i * 37) % 90 }} /><Skeleton className="h-24" /><Skeleton className="h-10" /></div>)}</div></div>;
}
