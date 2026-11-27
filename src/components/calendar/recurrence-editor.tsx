import { CalendarClock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { DAY_NAMES, addDays, fmtDate, nextDates, nthOfMonth, recurrenceSummary, weekday, type Recurrence } from "@/lib/calendar-data";

type Kind = "none" | "daily" | "weekly" | "monthly" | "custom";
const ORD = ["first", "second", "third", "fourth", "last"];

export function RecurrenceEditor({ value, onChange, date, custom, onCustom }: { value: Recurrence | undefined; onChange: (r: Recurrence | undefined) => void; date: string; custom: boolean; onCustom: (v: boolean) => void }) {
  const kind: Kind = !value ? "none" : custom ? "custom" : value.freq;
  const base = (freq: Recurrence["freq"]): Recurrence => ({ freq, interval: 1, weekdays: [weekday(date)], monthlyMode: "day", end: { type: "never" }, ...(value ? { end: value.end } : {}) });
  const setKind = (k: Kind) => { onCustom(k === "custom"); onChange(k === "none" ? undefined : k === "custom" ? (value ?? base("weekly")) : { ...base(k), ...(value && value.freq === k ? value : {}), interval: 1 }); };
  const set = (patch: Partial<Recurrence>) => value && onChange({ ...value, ...patch });
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-2">
      <div><Label className="label-caps">Repeat</Label>
        <Select value={kind} onValueChange={(v) => setKind(v as Kind)}><SelectTrigger className="mt-1 h-9" aria-label="Repeat"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="none">Does not repeat</SelectItem><SelectItem value="daily">Daily</SelectItem><SelectItem value="weekly">Weekly</SelectItem><SelectItem value="monthly">Monthly</SelectItem><SelectItem value="custom">Custom…</SelectItem></SelectContent></Select></div>
      {value && kind === "custom" && <div><Label className="label-caps">Every</Label><div className="mt-1 flex gap-2"><Input type="number" min={1} max={12} value={value.interval} onChange={(e) => set({ interval: Math.max(1, Number(e.target.value) || 1) })} className="h-9 w-16" aria-label="Interval" />
        <Select value={value.freq} onValueChange={(v) => set({ freq: v as Recurrence["freq"] })}><SelectTrigger className="h-9 flex-1" aria-label="Unit"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="daily">day(s)</SelectItem><SelectItem value="weekly">week(s)</SelectItem><SelectItem value="monthly">month(s)</SelectItem></SelectContent></Select></div></div>}
    </div>
    {value?.freq === "weekly" && <div role="group" aria-label="Weekdays" className="flex gap-1">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = value.weekdays.includes(d); return <button key={d} type="button" aria-pressed={on} onClick={() => { const w = on ? value.weekdays.filter((x) => x !== d) : [...value.weekdays, d]; if (w.length) set({ weekdays: w }); }} className={cn("h-9 flex-1 rounded-md border text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground")}>{DAY_NAMES[d]}</button>; })}</div>}
    {value?.freq === "monthly" && <div className="flex gap-2">{(["day", "nth"] as const).map((m) => <button key={m} type="button" aria-pressed={value.monthlyMode === m} onClick={() => set({ monthlyMode: m })} className={cn("flex-1 rounded-md border px-3 py-2 text-xs", value.monthlyMode === m ? "border-primary bg-primary/10 font-semibold" : "border-border")}>{m === "day" ? `On day ${Number(date.slice(8))}` : `On the ${ORD[nthOfMonth(date)]} ${DAY_NAMES[weekday(date)]}`}</button>)}</div>}
    {value && <div><Label className="label-caps">Ends</Label><div className="mt-1 flex flex-wrap items-center gap-2">
      <Select value={value.end.type} onValueChange={(t) => set({ end: t === "never" ? { type: "never" } : t === "until" ? { type: "until", until: addDays(date, 60) } : { type: "count", count: 10 } })}><SelectTrigger className="h-9 w-36" aria-label="End rule"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="never">Never</SelectItem><SelectItem value="until">On a date</SelectItem><SelectItem value="count">After</SelectItem></SelectContent></Select>
      {value.end.type === "until" && <Input type="date" value={value.end.until} min={date} onChange={(e) => e.target.value && set({ end: { type: "until", until: e.target.value } })} className="h-9 w-40" aria-label="End date" />}
      {value.end.type === "count" && <><Input type="number" min={1} max={200} value={value.end.count} onChange={(e) => set({ end: { type: "count", count: Math.max(1, Number(e.target.value) || 1) } })} className="h-9 w-20" aria-label="Occurrences" /><span className="text-xs text-muted-foreground">occurrences</span></>}
    </div></div>}
    {value && <div className="rounded-md border border-border bg-surface p-3"><p className="flex items-center gap-1.5 text-sm font-medium"><CalendarClock className="size-3.5 text-primary" />{recurrenceSummary(value, date)}</p>
      <p className="label-caps mt-2">Next dates</p><div className="mt-1 flex flex-wrap gap-1">{nextDates(value, date).map((d) => <span key={d} className="rounded bg-card px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-border">{fmtDate(d)}</span>)}</div></div>}
  </div>;
}
