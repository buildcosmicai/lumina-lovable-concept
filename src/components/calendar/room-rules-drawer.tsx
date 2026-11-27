import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EQUIPMENT, SITES, fmtTime, parseTime, type CalendarAccount, type Room } from "@/lib/calendar-data";
import { cn } from "@/lib/utils";
import { ProviderBadge } from "./parts";

const SCREENS = ["Forum door panel", "Atlas door panel", "Mill panel", "Boardroom panel", "Exec lobby", "Reception wall"];

export function RoomRulesDrawer({ room, calendars, onClose, onSave }: { room: Room | null; calendars: CalendarAccount[]; onClose: () => void; onSave: (r: Room) => void }) {
  const [r, setR] = useState(room);
  useEffect(() => setR(room), [room]);
  if (!r) return null;
  const rules = (p: Partial<Room["rules"]>) => setR({ ...r, rules: { ...r.rules, ...p } });
  const Toggle = ({ k, label, help }: { k: "allowLater" | "approval" | "pin"; label: string; help: string }) => <label className="flex items-start justify-between gap-3 rounded-md border border-border p-3"><span><span className="block text-sm font-medium">{label}</span><span className="text-xs text-muted-foreground">{help}</span></span><Switch checked={r.rules[k]} onCheckedChange={(v) => rules({ [k]: v })} /></label>;
  return <Sheet open={!!room} onOpenChange={(o) => !o && onClose()}><SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
    <SheetHeader className="border-b border-border px-5 py-4"><SheetTitle className="font-display">{r.name} · booking rules</SheetTitle><SheetDescription>How this room can be booked and where it is shown.</SheetDescription></SheetHeader>
    <div className="flex-1 space-y-4 overflow-y-auto p-5">
      <div className="grid grid-cols-2 gap-3"><div><Label className="label-caps">Capacity</Label><Input type="number" min={1} value={r.capacity} onChange={(e) => setR({ ...r, capacity: Number(e.target.value) || 1 })} className="mt-1" /></div>
        <div><Label className="label-caps">Site</Label><Select value={r.site} onValueChange={(v) => setR({ ...r, site: v })}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{SITES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div></div>
      <div><Label className="label-caps">Equipment</Label><div className="mt-1 flex flex-wrap gap-1.5">{EQUIPMENT.map((e) => { const on = r.equipment.includes(e); return <button key={e} type="button" aria-pressed={on} onClick={() => setR({ ...r, equipment: on ? r.equipment.filter((x) => x !== e) : [...r.equipment, e] })} className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-primary bg-primary/15 font-medium" : "border-border text-muted-foreground")}>{e}</button>; })}</div></div>
      <div className="grid grid-cols-3 gap-3"><div><Label className="label-caps">Opens</Label><Input defaultValue={fmtTime(r.rules.workStart)} onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null) rules({ workStart: v }); }} className="mt-1 font-mono" /></div><div><Label className="label-caps">Closes</Label><Input defaultValue={fmtTime(r.rules.workEnd)} onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null) rules({ workEnd: v }); }} className="mt-1 font-mono" /></div>
        <div><Label className="label-caps">Max length</Label><Select value={String(r.rules.maxMinutes)} onValueChange={(v) => rules({ maxMinutes: Number(v) })}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{[60, 120, 180, 240, 480].map((m) => <SelectItem key={m} value={String(m)}>{m / 60} h</SelectItem>)}</SelectContent></Select></div></div>
      <Toggle k="allowLater" label="Allow booking for later" help="The room panel offers Book for later." />
      <Toggle k="approval" label="Require approval" help="New bookings wait in Approvals until accepted." />
      <Toggle k="pin" label="Panel PIN" help="Bookings made on the room panel ask for a PIN." />
      <div><Label className="label-caps">Shown on screens</Label><div className="mt-1 flex flex-wrap gap-1.5">{SCREENS.map((s) => { const on = r.rules.screens.includes(s); return <button key={s} type="button" aria-pressed={on} onClick={() => rules({ screens: on ? r.rules.screens.filter((x) => x !== s) : [...r.rules.screens, s] })} className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-accent bg-accent/15 font-medium" : "border-border text-muted-foreground")}>{s}</button>; })}</div></div>
      <div><Label className="label-caps">Linked calendar</Label><Select value={r.calendarId} onValueChange={(v) => setR({ ...r, calendarId: v })}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{calendars.map((c) => <SelectItem key={c.id} value={c.id}><span className="flex items-center gap-2"><ProviderBadge provider={c.provider} compact />{c.name}</span></SelectItem>)}</SelectContent></Select></div>
    </div>
    <div className="flex justify-end gap-2 border-t border-border px-5 py-3"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => onSave(r)}>Save rules</Button></div>
  </SheetContent></Sheet>;
}
