import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Link2, Loader2, MoreHorizontal, Plus, PlugZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { PROVIDER_LABEL, ROOMS, type CalColor, type CalendarAccount, type Provider } from "@/lib/calendar-data";
import { ColorDot, ColorPicker, EmptyState, ProviderBadge, SYNC_LABEL, SyncChip } from "./parts";

type Props = {
  open: boolean; onClose: () => void; calendars: CalendarAccount[]; onChange: (c: CalendarAccount[]) => void;
  connected: Record<Provider, boolean>; onConnected: (p: Provider, v: boolean) => void;
};

export function ManageCalendars({ open, onClose, calendars, onChange, connected, onConnected }: Props) {
  const [wizard, setWizard] = useState(false);
  const [editing, setEditing] = useState<{ id: string; mode: "rename" | "color" } | null>(null);
  const patch = (id: string, p: Partial<CalendarAccount>) => onChange(calendars.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const reauth = (id: string) => { patch(id, { sync: "syncing", errorDetail: undefined }); setTimeout(() => onChange(calendars.map((c) => (c.id === id ? { ...c, sync: "synced", lastSyncMin: 0, errorDetail: undefined } : c))), 1200); };
  const rooms = (id: string) => ROOMS.filter((r) => r.calendarId === id).length;

  return <Dialog open={open} onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
    {wizard ? <AddCalendarWizard onCancel={() => setWizard(false)} onDone={(c) => { onChange([...calendars, c]); setWizard(false); }} /> : <>
      <DialogHeader className="flex-row items-start justify-between gap-4 space-y-0"><div><DialogTitle className="font-display text-xl">Manage calendars</DialogTitle><DialogDescription>Connected room calendars across Lumina, Google Workspace and Microsoft 365.</DialogDescription></div><Button onClick={() => setWizard(true)} className="mr-6"><Plus className="size-4" />Add calendar</Button></DialogHeader>
      {calendars.length === 0 ? <EmptyState icon={PlugZap} title="No calendars connected" body="Add a Lumina, Google or Microsoft calendar to start booking rooms." action={<Button size="sm" onClick={() => setWizard(true)}>Add calendar</Button>} /> :
      <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-sm"><thead className="bg-surface"><tr className="text-left">{["Calendar", "Account", "Owner", "Rooms", "Health", "Colour", "On", ""].map((h) => <th key={h} className="label-caps px-3 py-2 font-normal">{h}</th>)}</tr></thead>
        <tbody>{calendars.map((c) => <tr key={c.id} className="border-t border-border align-top">
          <td className="px-3 py-3"><div className="flex items-center gap-2"><ProviderBadge provider={c.provider} />{editing?.id === c.id && editing.mode === "rename" ? <Input autoFocus defaultValue={c.name} className="h-7 w-40" onBlur={(e) => { patch(c.id, { name: e.target.value || c.name }); setEditing(null); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} aria-label="Calendar name" /> : <span className="font-medium">{c.name}</span>}</div></td>
          <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{c.account}</td>
          <td className="px-3 py-3 text-xs">{c.owner}</td>
          <td className="px-3 py-3 font-mono text-xs">{rooms(c.id)}</td>
          <td className="max-w-56 px-3 py-3"><SyncChip state={c.sync} lastSyncMin={c.lastSyncMin} long />{c.errorDetail && <p className="mt-1 text-[11px] text-muted-foreground">{c.errorDetail}</p>}{(c.sync === "reauth" || c.sync === "permission" || c.sync === "error") && <Button size="sm" variant="outline" className="mt-1.5 h-7 text-xs" onClick={() => reauth(c.id)}>{c.sync === "permission" ? "Grant consent" : c.sync === "reauth" ? "Re-authorise" : "Retry"}</Button>}</td>
          <td className="px-3 py-3">{editing?.id === c.id && editing.mode === "color" ? <ColorPicker value={c.color} onChange={(v: CalColor) => { patch(c.id, { color: v }); setEditing(null); }} /> : <button type="button" onClick={() => setEditing({ id: c.id, mode: "color" })} aria-label={`Change colour of ${c.name}`}><ColorDot color={c.color} className="size-4" /></button>}</td>
          <td className="px-3 py-3"><Switch checked={c.enabled} onCheckedChange={(v) => patch(c.id, { enabled: v })} aria-label={`Enable ${c.name}`} /></td>
          <td className="px-3 py-3"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label={`Actions for ${c.name}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing({ id: c.id, mode: "rename" })}>Rename</DropdownMenuItem><DropdownMenuItem onClick={() => setEditing({ id: c.id, mode: "color" })}>Change colour</DropdownMenuItem>{c.provider !== "lumina" && <DropdownMenuItem onClick={() => reauth(c.id)}>Re-authorise</DropdownMenuItem>}<DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onClick={() => onChange(calendars.filter((x) => x.id !== c.id))}>Disconnect</DropdownMenuItem>
          </DropdownMenuContent></DropdownMenu></td>
        </tr>)}</tbody></table></div>}
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">{(["synced", "syncing", "reauth", "permission", "error"] as const).map((s) => <span key={s}>{SYNC_LABEL[s]}</span>).reduce<React.ReactNode[]>((a, n, i) => (i ? [...a, "·", n] : [n]), [])}</div>
      <section className="mt-4"><h3 className="font-display text-base font-semibold">My account connections</h3><p className="text-xs text-muted-foreground">Bookings you make appear on your own calendar and invite attendees. Without a connection, the room account books for you and shows you as “Booked by”.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{(["google", "microsoft"] as Provider[]).map((p) => <div key={p} className="flex items-center gap-3 rounded-lg border border-border p-3"><ProviderBadge provider={p} /><div className="flex-1 text-sm"><p className="font-medium">{PROVIDER_LABEL[p]} {p === "google" ? "Workspace" : "365"}</p><p className={cn("text-xs", connected[p] ? "text-accent" : "text-muted-foreground")}>{connected[p] ? <><Check className="mr-1 inline size-3" />Connected as priya.raman@northwind.io</> : "Not connected"}</p></div><Button size="sm" variant={connected[p] ? "outline" : "default"} onClick={() => onConnected(p, !connected[p])}>{connected[p] ? "Disconnect" : <><Link2 className="size-3.5" />Connect</>}</Button></div>)}</div></section>
    </>}
  </DialogContent></Dialog>;
}

const FOUND: Record<Provider, string[]> = { lumina: ["New Lumina room"], google: ["Glasshouse (8)", "Ledger (4)", "Courtyard (20)", "Booth A (1)"], microsoft: ["Thames (10)", "Severn (6)", "Studio B (4)"] };

export function AddCalendarWizard({ onCancel, onDone }: { onCancel: () => void; onDone: (c: CalendarAccount) => void }) {
  const [step, setStep] = useState(0);
  const [provider, setProvider] = useState<Provider>("google");
  const [authing, setAuthing] = useState(false); const [authed, setAuthed] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const steps = ["Provider", "Authorise", "Import rooms"];
  return <>
    <DialogHeader><DialogTitle className="font-display text-xl">Add calendar</DialogTitle><DialogDescription>Step {step + 1} of 3 · {steps[step]}</DialogDescription></DialogHeader>
    <ol className="flex gap-2">{steps.map((s, i) => <li key={s} className={cn("flex flex-1 items-center gap-2 rounded-md border px-3 py-2 text-xs", i === step ? "border-primary bg-primary/10 font-semibold" : i < step ? "border-accent text-accent" : "border-border text-muted-foreground")}><span className="grid size-5 place-items-center rounded-full bg-card font-mono ring-1 ring-current">{i < step ? <Check className="size-3" /> : i + 1}</span>{s}</li>)}</ol>
    {step === 0 && <div className="grid gap-3 sm:grid-cols-3">{(["lumina", "google", "microsoft"] as Provider[]).map((p) => <button key={p} type="button" aria-pressed={provider === p} onClick={() => setProvider(p)} className={cn("rounded-lg border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring", provider === p ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border")}><ProviderBadge provider={p} /><p className="mt-2 font-display font-semibold">{p === "lumina" ? "Lumina" : p === "google" ? "Google Workspace" : "Microsoft 365"}</p><p className="text-xs text-muted-foreground">{p === "lumina" ? "Native rooms managed only in Lumina." : p === "google" ? "Resource calendars via a service account." : "Room mailboxes via Microsoft Graph."}</p></button>)}</div>}
    {step === 1 && <div className="rounded-lg border border-border p-5">{provider === "lumina" ? <p className="text-sm">Lumina calendars need no authorisation. Continue to create rooms.</p> : <>
      <p className="text-sm">Sign in as an administrator to let Lumina read and write room calendars.</p><p className="mt-1 font-mono text-[11px] text-muted-foreground">Scopes: {provider === "google" ? "calendar, admin.directory.resource.calendar.readonly" : "Calendars.ReadWrite, Place.Read.All"}</p>
      <Button className="mt-4" disabled={authing || authed} onClick={() => { setAuthing(true); setTimeout(() => { setAuthing(false); setAuthed(true); }, 900); }}>{authing ? <><Loader2 className="size-4 animate-spin" />Waiting for {PROVIDER_LABEL[provider]}…</> : authed ? <><Check className="size-4" />Authorised</> : `Authorise with ${PROVIDER_LABEL[provider]}`}</Button>
      <p className="mt-2 text-[11px] text-muted-foreground">Demo: no real sign-in happens.</p></>}</div>}
    {step === 2 && <div className="rounded-lg border border-border"><div className="grid grid-cols-[auto_1fr_1fr] gap-3 border-b border-border bg-surface px-4 py-2"><span /><span className="label-caps">Found calendar</span><span className="label-caps">Map to Lumina room</span></div>
      {FOUND[provider].map((f) => <label key={f} className="grid grid-cols-[auto_1fr_1fr] items-center gap-3 border-b border-border px-4 py-2 last:border-0"><Checkbox checked={f in picked} onCheckedChange={(v) => { const n = { ...picked }; if (v) n[f] = "new"; else delete n[f]; setPicked(n); }} aria-label={`Import ${f}`} /><span className="text-sm">{f}</span>
        <Select value={picked[f] ?? "new"} disabled={!(f in picked)} onValueChange={(v) => setPicked({ ...picked, [f]: v })}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="new">Create new room</SelectItem>{ROOMS.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select></label>)}</div>}
    <div className="flex justify-between pt-2"><Button variant="ghost" onClick={step ? () => setStep(step - 1) : onCancel}><ArrowLeft className="size-4" />{step ? "Back" : "Cancel"}</Button>
      {step < 2 ? <Button disabled={step === 1 && provider !== "lumina" && !authed} onClick={() => setStep(step + 1)}>Continue<ArrowRight className="size-4" /></Button>
        : <Button disabled={!Object.keys(picked).length} onClick={() => onDone({ id: `c-${Date.now()}`, name: `${PROVIDER_LABEL[provider]} rooms ${Object.keys(picked).length}`, provider, account: provider === "lumina" ? "Native" : provider === "google" ? "admin@northwind.io" : "admin@northwind.onmicrosoft.com", owner: "Priya Raman", color: 2, sync: "syncing", lastSyncMin: 0, enabled: true })}>Import {Object.keys(picked).length} calendar{Object.keys(picked).length === 1 ? "" : "s"}</Button>}</div>
  </>;
}
