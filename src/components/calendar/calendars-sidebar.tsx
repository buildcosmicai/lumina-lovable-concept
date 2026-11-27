import { ChevronLeft, Settings2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EQUIPMENT, PROVIDER_LABEL, SITES, type CalendarAccount, type Provider, type Room } from "@/lib/calendar-data";
import { ColorDot, EmptyState, ProviderBadge, SyncChip } from "./parts";

export type RoomFilter = { site: string; capacity: number; equipment: string };

type Props = {
  calendars: CalendarAccount[]; hidden: Set<string>; onToggleCal: (id: string) => void; onRetry: (id: string) => void;
  rooms: Room[]; allRooms: Room[]; hiddenRooms: Set<string>; onToggleRoom: (id: string) => void; onOpenRoom: (r: Room) => void;
  filter: RoomFilter; onFilter: (f: RoomFilter) => void; onManage: () => void; onCollapse: () => void;
};

export function CalendarsSidebar(p: Props) {
  return <aside aria-label="Calendars and rooms" className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-border bg-card">
    <div className="flex h-11 items-center justify-between px-3"><p className="label-caps">Calendars</p><Button variant="ghost" size="icon" className="size-7" onClick={p.onCollapse} aria-label="Collapse calendars panel"><ChevronLeft className="size-3.5" /></Button></div>
    {(["lumina", "google", "microsoft"] as Provider[]).map((prov) => { const cals = p.calendars.filter((c) => c.provider === prov && c.enabled); if (!cals.length) return null; return <div key={prov} className="px-3 pb-3">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"><ProviderBadge provider={prov} compact />{PROVIDER_LABEL[prov]}</p>
      <ul className="space-y-1">{cals.map((c) => <li key={c.id} className="rounded-md px-1.5 py-1 hover:bg-secondary/60"><label className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={!p.hidden.has(c.id)} onCheckedChange={() => p.onToggleCal(c.id)} aria-label={`Show ${c.name}`} /><ColorDot color={c.color} /><span className="flex-1 truncate">{c.name}</span></label><div className="pl-[46px]"><SyncChip state={c.sync} lastSyncMin={c.lastSyncMin} onRetry={() => p.onRetry(c.id)} /></div></li>)}</ul>
    </div>; })}
    <div className="border-t border-border px-3 py-3">
      <p className="label-caps mb-2 flex items-center gap-1.5"><SlidersHorizontal className="size-3" />Rooms</p>
      <div className="grid grid-cols-3 gap-1">
        <Select value={p.filter.site} onValueChange={(v) => p.onFilter({ ...p.filter, site: v })}><SelectTrigger className="h-7 px-2 text-[11px]" aria-label="Filter by site"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All sites</SelectItem>{SITES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        <Select value={String(p.filter.capacity)} onValueChange={(v) => p.onFilter({ ...p.filter, capacity: Number(v) })}><SelectTrigger className="h-7 px-2 text-[11px]" aria-label="Minimum capacity"><SelectValue /></SelectTrigger><SelectContent>{[0, 4, 8, 12].map((n) => <SelectItem key={n} value={String(n)}>{n ? `${n}+ seats` : "Any size"}</SelectItem>)}</SelectContent></Select>
        <Select value={p.filter.equipment} onValueChange={(v) => p.onFilter({ ...p.filter, equipment: v })}><SelectTrigger className="h-7 px-2 text-[11px]" aria-label="Equipment"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any kit</SelectItem>{EQUIPMENT.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
      </div>
      {p.rooms.length === 0 ? <EmptyState icon={SlidersHorizontal} title="No rooms match" body="Loosen the site, size or equipment filter." action={<Button size="sm" variant="outline" onClick={() => p.onFilter({ site: "all", capacity: 0, equipment: "all" })}>Clear filters</Button>} />
        : <ul className="mt-2 space-y-0.5">{p.rooms.map((r) => <li key={r.id} className="group flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-secondary/60"><Checkbox checked={!p.hiddenRooms.has(r.id)} onCheckedChange={() => p.onToggleRoom(r.id)} aria-label={`Show ${r.name}`} /><ColorDot color={r.color} /><button type="button" onClick={() => p.onOpenRoom(r)} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm">{r.name}</span><span className="block font-mono text-[10px] text-muted-foreground">{r.site} · {r.capacity}p{r.rules.approval ? " · approval" : ""}</span></button><Settings2 className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100" aria-hidden /></li>)}</ul>}
    </div>
    <div className="mt-auto border-t border-border p-3"><Button variant="ghost" size="sm" className="w-full justify-start" onClick={p.onManage}><Settings2 className="size-3.5" />Manage calendars</Button></div>
  </aside>;
}
