import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from "react";
import { Lock, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { DAY_END, DAY_NAMES, DAY_START, addDays, calendar, fmtDate, fmtTime, fromISO, localToday, room, startOfWeek, type CalColor, type Occurrence, type Room, type Change } from "@/lib/calendar-data";
import { Avatar, ConflictIcon, PendingIcon, ProviderBadge, RecurIcon, calVar } from "./parts";

export type ColorBy = "room" | "calendar" | "status";
export const HOUR = 52;
const SNAP = 15;
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60);

export function eventColor(o: Occurrence, by: ColorBy, conflict: boolean): CalColor {
  if (by === "status") return conflict ? 5 : o.external ? 8 : o.status === "pending" ? 1 : 4;
  if (by === "calendar") return calendar(o.calendarId)?.color ?? 8;
  return room(o.roomId)?.color ?? 8;
}

type GridProps = {
  occurrences: Occurrence[]; conflicts: Set<string>; colorBy: ColorBy;
  onSelect: (o: Occurrence, rect: DOMRect) => void;
  onCreate: (date: string, startMin: number, roomId?: string) => void;
  onDrop: (o: Occurrence, change: Change) => void;
  canEdit: (o: Occurrence) => boolean;
};

function useNow() {
  const [now, setNow] = useState<{ date: string; min: number } | null>(null);
  useEffect(() => { const tick = () => { const d = new Date(); setNow({ date: localToday(), min: d.getHours() * 60 + d.getMinutes() }); }; tick(); const t = setInterval(tick, 60000); return () => clearInterval(t); }, []);
  return now;
}

/** Assign side-by-side lanes to overlapping events in one column. */
function lanes(items: Occurrence[]) {
  const out = new Map<string, { lane: number; of: number }>();
  let cluster: Occurrence[] = [], end = -1, laneEnds: number[] = [];
  const flush = () => { const of = laneEnds.length; cluster.forEach((o) => { const v = out.get(o.key)!; out.set(o.key, { ...v, of }); }); cluster = []; laneEnds = []; };
  for (const o of [...items].sort((a, b) => a.startMin - b.startMin)) {
    if (o.startMin >= end) flush();
    let lane = laneEnds.findIndex((e) => e <= o.startMin);
    if (lane < 0) { lane = laneEnds.length; laneEnds.push(o.endMin); } else laneEnds[lane] = o.endMin;
    out.set(o.key, { lane, of: 1 }); cluster.push(o); end = Math.max(end, o.endMin);
  }
  flush();
  return out;
}

type Drag = { key: string; mode: "move" | "resize"; x: number; y: number; dMin: number; dCol: number; moved: boolean };

function TimeGrid({ columns, colKey, header, ...p }: GridProps & { columns: { id: string; date: string; roomId?: string; label: React.ReactNode; today?: boolean }[]; colKey: (o: Occurrence) => string | null; header?: string }) {
  const now = useNow();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const colW = () => (bodyRef.current ? (bodyRef.current.clientWidth - 56) / columns.length : 100);

  useEffect(() => { bodyRef.current?.parentElement?.scrollTo({ top: HOUR * 1.2 }); }, []);

  const start = (e: RPE, o: Occurrence, mode: Drag["mode"]) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (!p.canEdit(o)) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ key: o.key, mode, x: e.clientX, y: e.clientY, dMin: 0, dCol: 0, moved: false });
  };
  const move = (e: RPE) => {
    if (!drag) return;
    const dMin = Math.round(((e.clientY - drag.y) / HOUR) * 60 / SNAP) * SNAP;
    const dCol = drag.mode === "move" ? Math.round((e.clientX - drag.x) / colW()) : 0;
    setDrag({ ...drag, dMin, dCol, moved: drag.moved || Math.abs(e.clientY - drag.y) > 4 || Math.abs(e.clientX - drag.x) > 4 });
  };
  const end = (e: RPE, o: Occurrence) => {
    const d = drag; setDrag(null);
    if (!d || !d.moved) { p.onSelect(o, (e.currentTarget as HTMLElement).getBoundingClientRect()); return; }
    const idx = columns.findIndex((c) => c.id === colKey(o));
    const target = columns[Math.max(0, Math.min(columns.length - 1, idx + d.dCol))]!;
    if (d.mode === "resize") { const endMin = Math.max(o.startMin + SNAP, Math.min(DAY_END, o.endMin + d.dMin)); if (endMin !== o.endMin) p.onDrop(o, { endMin }); return; }
    const len = o.endMin - o.startMin;
    const startMin = Math.max(DAY_START, Math.min(DAY_END - len, o.startMin + d.dMin));
    const change: Change = { startMin, endMin: startMin + len };
    if (target.roomId) change.roomId = target.roomId; else change.date = target.date;
    if (startMin !== o.startMin || target.id !== colKey(o)) p.onDrop(o, change);
  };

  return <div className="min-w-[720px]">
    <div className="sticky top-0 z-20 grid border-b border-border bg-card" style={{ gridTemplateColumns: `56px repeat(${columns.length}, minmax(0,1fr))` }}>
      <div className="label-caps flex items-end px-2 pb-2">{header}</div>
      {columns.map((c) => <div key={c.id} role="columnheader" className={cn("border-l border-border px-2 py-2", c.today && "bg-primary/10")}>{c.label}</div>)}
    </div>
    <div ref={bodyRef} role="grid" aria-label="Bookings time grid" className="relative grid" style={{ gridTemplateColumns: `56px repeat(${columns.length}, minmax(0,1fr))`, height: (HOURS.length) * HOUR }}>
      <div className="relative">{HOURS.map((h) => <span key={h} className="absolute right-2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground" style={{ top: ((h - DAY_START) / 60) * HOUR }}>{h === DAY_START ? "" : fmtTime(h)}</span>)}</div>
      {columns.map((c, ci) => {
        const r = c.roomId ? room(c.roomId) : undefined;
        const ws = r?.rules.workStart ?? 8 * 60, we = r?.rules.workEnd ?? 18 * 60;
        const items = p.occurrences.filter((o) => colKey(o) === c.id);
        const lay = lanes(items);
        return <div key={c.id} role="gridcell" aria-label={typeof c.label === "string" ? c.label : c.date} className={cn("relative border-l border-border", c.today && "bg-primary/[0.04]")}
          onClick={(e) => { if (e.target !== e.currentTarget) return; const y = e.nativeEvent.offsetY; const m = DAY_START + Math.floor((y / HOUR) * 60 / 30) * 30; p.onCreate(c.date, m, c.roomId); }}>
          <div className="pointer-events-none absolute inset-x-0 top-0 bg-muted/60" style={{ height: ((ws - DAY_START) / 60) * HOUR }} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-muted/60" style={{ top: ((we - DAY_START) / 60) * HOUR }} />
          {HOURS.map((h) => <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-border/60" style={{ top: ((h - DAY_START) / 60) * HOUR }} />)}
          {now && now.date === c.date && now.min > DAY_START && now.min < DAY_END && <div aria-label={`Now ${fmtTime(now.min)}`} className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-destructive" style={{ top: ((now.min - DAY_START) / 60) * HOUR }}>{ci === 0 || c.roomId ? <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-destructive" /> : null}</div>}
          {items.map((o) => {
            const l = lay.get(o.key)!;
            const dragging = drag?.key === o.key;
            const s = o.startMin + (dragging && drag.mode === "move" ? drag.dMin : 0);
            const e2 = o.endMin + (dragging ? drag.dMin : 0);
            const style: CSSProperties = { top: ((Math.max(DAY_START, s) - DAY_START) / 60) * HOUR + 1, height: Math.max(18, ((Math.min(DAY_END, dragging && drag.mode === "resize" ? Math.max(o.startMin + 15, e2) : e2) - Math.max(DAY_START, s)) / 60) * HOUR - 2), left: `calc(${(l.lane / l.of) * 100}% + 2px)`, width: `calc(${100 / l.of}% - 4px)`, transform: dragging ? `translateX(${drag.dCol * 100 * l.of}%)` : undefined };
            return <EventBlock key={o.key} o={o} style={style} color={eventColor(o, p.colorBy, p.conflicts.has(o.key))} conflict={p.conflicts.has(o.key)} dragging={dragging} editable={p.canEdit(o)}
              onPointerDown={(e) => start(e, o, "move")} onPointerMove={move} onPointerUp={(e) => end(e, o)}
              onResizeDown={(e) => start(e, o, "resize")} onKeyOpen={(el) => p.onSelect(o, el.getBoundingClientRect())} />;
          })}
        </div>;
      })}
    </div>
  </div>;
}

export function eventLabel(o: Occurrence, conflict: boolean) {
  const r = room(o.roomId);
  return [o.title, `${fmtDate(o.date)} ${fmtTime(o.startMin)} to ${fmtTime(o.endMin)}`, r?.name ?? "No room", o.organizerId === "room" ? `Room account, booked by ${o.bookedBy}` : `Organizer ${o.organizerId}`, o.recurrence && "recurring", o.status === "pending" && "pending approval", conflict && "conflict"].filter(Boolean).join(", ");
}

function EventBlock({ o, style, color, conflict, dragging, editable, onPointerDown, onPointerMove, onPointerUp, onResizeDown, onKeyOpen }: { o: Occurrence; style: CSSProperties; color: CalColor; conflict: boolean; dragging: boolean; editable: boolean; onPointerDown: (e: RPE) => void; onPointerMove: (e: RPE) => void; onPointerUp: (e: RPE) => void; onResizeDown: (e: RPE) => void; onKeyOpen: (el: HTMLElement) => void }) {
  const r = room(o.roomId);
  const cal = calendar(o.calendarId);
  const short = o.endMin - o.startMin <= 30;
  return <div role="button" tabIndex={0} aria-label={eventLabel(o, conflict)}
    onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onKeyOpen(e.currentTarget); } }}
    className={cn("group absolute z-[5] select-none overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight shadow-sm outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring", editable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer", dragging && "z-30 opacity-90 shadow-lg ring-2 ring-primary", o.status === "pending" && "border-dashed", o.external && "opacity-80", conflict && "ring-1 ring-destructive")}
    style={{ ...style, background: `color-mix(in oklab, ${calVar(color)} ${o.external ? 8 : 18}%, var(--card))`, borderLeftColor: calVar(color), ...(o.status === "pending" ? { backgroundImage: `repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in oklab, ${calVar(color)} 12%, transparent) 6px 12px)` } : {}) }}>
    <div className="flex items-start gap-1">
      <p className="min-w-0 flex-1 truncate font-semibold">{o.privacy === "busy" && <Lock className="mr-0.5 inline size-2.5" aria-label="Shown as busy on panel" />}{o.title}</p>
      <span className="flex shrink-0 items-center gap-0.5 text-muted-foreground">{conflict && <ConflictIcon />}{o.status === "pending" && <PendingIcon />}{o.recurrence && <RecurIcon />}{cal && <ProviderBadge provider={cal.provider} compact />}</span>
    </div>
    {!short && <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">{fmtTime(o.startMin)}–{fmtTime(o.endMin)}{r ? ` · ${r.name}` : " · Personal"}</p>}
    {!short && <div className="mt-1 flex items-center gap-1 truncate text-[10px]">
      {o.organizerId === "room" ? <><Avatar id="room" size="xs" /><UserRound className="size-2.5 text-muted-foreground" aria-hidden /><span className="truncate italic">Booked by {o.bookedBy}</span></> : <><Avatar id={o.organizerId} size="xs" /><span className="truncate text-muted-foreground">{o.organizerId === "u-priya" ? "You" : ""}</span></>}
    </div>}
    {editable && <div onPointerDown={onResizeDown} aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize opacity-0 group-hover:opacity-100" style={{ background: calVar(color) }} />}
  </div>;
}

export function WeekView({ anchor, ...p }: GridProps & { anchor: string }) {
  const mon = startOfWeek(anchor);
  const today = localToday();
  const columns = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i); return { id: d, date: d, today: d === today, label: <div className="flex items-baseline gap-1.5"><span className="label-caps">{DAY_NAMES[fromISO(d).getUTCDay()]}</span><span className={cn("font-display text-lg font-semibold", d === today && "text-primary")}>{fromISO(d).getUTCDate()}</span></div> }; });
  return <TimeGrid {...p} columns={columns} colKey={(o) => o.date} header="GMT" />;
}

export function ResourceDayView({ date, rooms, ...p }: GridProps & { date: string; rooms: Room[] }) {
  const columns = rooms.map((r) => ({ id: r.id, date, roomId: r.id, label: <div className="min-w-0"><p className="flex items-center gap-1.5 truncate text-sm font-semibold"><span className="size-2 rounded-full" style={{ background: calVar(r.color) }} />{r.name}</p><p className="truncate font-mono text-[10px] text-muted-foreground">{r.site} · {r.capacity} seats</p></div> }));
  if (!columns.length) return null;
  return <TimeGrid {...p} occurrences={p.occurrences.filter((o) => o.date === date)} columns={columns} colKey={(o) => o.roomId} header="Room" />;
}

export function MonthGrid({ anchor, occurrences, conflicts, colorBy, onSelect, onMore, onCreate }: Pick<GridProps, "occurrences" | "conflicts" | "colorBy" | "onSelect"> & { anchor: string; onMore: (date: string) => void; onCreate: (date: string) => void }) {
  const first = anchor.slice(0, 8) + "01";
  const start = startOfWeek(first);
  const today = localToday();
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  return <div role="grid" aria-label="Month view" className="grid min-w-[720px] grid-cols-7 border-l border-t border-border">
    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} role="columnheader" className="label-caps border-b border-r border-border bg-card px-2 py-2">{d}</div>)}
    {days.map((d) => {
      const items = occurrences.filter((o) => o.date === d);
      const out = d.slice(0, 7) !== first.slice(0, 7);
      return <div key={d} role="gridcell" aria-label={fmtDate(d)} onClick={(e) => { if (e.target === e.currentTarget) onCreate(d); }} className={cn("min-h-28 border-b border-r border-border p-1.5", out ? "bg-muted/40" : "bg-card", d === today && "bg-primary/[0.06]")}>
        <p className={cn("mb-1 font-mono text-[11px]", out && "text-muted-foreground", d === today && "font-bold text-primary")}>{fromISO(d).getUTCDate()}</p>
        <div className="space-y-0.5">{items.slice(0, 3).map((o) => { const c = eventColor(o, colorBy, conflicts.has(o.key)); return <button key={o.key} type="button" aria-label={eventLabel(o, conflicts.has(o.key))} onClick={(e) => onSelect(o, e.currentTarget.getBoundingClientRect())} className="flex w-full items-center gap-1 truncate rounded px-1 py-0.5 text-left text-[10px] outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring" style={{ background: `color-mix(in oklab, ${calVar(c)} 14%, transparent)` }}>
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: calVar(c) }} /><span className="font-mono text-muted-foreground">{fmtTime(o.startMin)}</span><span className="truncate font-medium">{o.title}</span>{o.recurrence && <RecurIcon />}{conflicts.has(o.key) && <ConflictIcon />}
        </button>; })}
          {items.length > 3 && <button type="button" onClick={() => onMore(d)} className="px-1 text-[10px] font-semibold text-primary hover:underline">+{items.length - 3} more</button>}
        </div>
      </div>;
    })}
  </div>;
}
