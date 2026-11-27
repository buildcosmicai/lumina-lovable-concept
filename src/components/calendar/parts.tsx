import type { CSSProperties } from "react";
import { AlertTriangle, Check, Clock, Loader2, Repeat, RefreshCw, ShieldAlert, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PROVIDER_LABEL, person, type CalColor, type Provider, type Response, type SyncState } from "@/lib/calendar-data";

export const calVar = (c: CalColor) => `var(--cal-${c})`;
export const tint = (c: CalColor, pct = 16): CSSProperties => ({ background: `color-mix(in oklab, ${calVar(c)} ${pct}%, var(--card))`, borderColor: calVar(c) });

export function ColorDot({ color, className }: { color: CalColor; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: calVar(color) }} />;
}

const PROVIDER_MARK: Record<Provider, string> = { lumina: "L", google: "G", microsoft: "M" };
export function ProviderBadge({ provider, compact }: { provider: Provider; compact?: boolean }) {
  return <span className={cn("inline-flex items-center gap-1 rounded border border-border bg-background font-mono text-[9px] font-semibold uppercase tracking-wider text-muted-foreground", compact ? "px-1 py-px" : "px-1.5 py-0.5")} title={PROVIDER_LABEL[provider]}>
    <span className={cn("grid size-3 place-items-center rounded-sm text-[8px] text-primary-foreground", provider === "lumina" ? "bg-primary" : provider === "google" ? "bg-accent" : "bg-foreground/70")}>{PROVIDER_MARK[provider]}</span>
    {!compact && PROVIDER_LABEL[provider]}
  </span>;
}

export const SYNC_LABEL: Record<SyncState, string> = { synced: "Healthy", syncing: "Syncing", error: "Error", reauth: "Needs re-authorisation", permission: "Permission missing" };
export function SyncChip({ state, lastSyncMin, onRetry, long }: { state: SyncState; lastSyncMin: number; onRetry?: () => void; long?: boolean }) {
  if (state === "synced") return <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><Check className="size-3 text-accent" aria-hidden />{long ? "Healthy · " : ""}Synced {lastSyncMin < 1 ? "just now" : `${lastSyncMin} min ago`}</span>;
  if (state === "syncing") return <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><Loader2 className="size-3 animate-spin" aria-hidden />Syncing…</span>;
  const Icon = state === "reauth" ? KeyRound : state === "permission" ? ShieldAlert : AlertTriangle;
  return <span className="inline-flex items-center gap-1 text-[10px] font-medium text-destructive"><Icon className="size-3" aria-hidden />{SYNC_LABEL[state]}{onRetry && <Button variant="link" size="sm" onClick={onRetry} className="h-auto p-0 text-[10px] text-destructive"><RefreshCw className="size-2.5" />Retry</Button>}</span>;
}

export function Avatar({ id, size = "sm", label }: { id: string; size?: "xs" | "sm" | "md"; label?: string }) {
  const p = person(id);
  const text = id === "room" ? "RM" : p?.initials ?? "?";
  return <span title={label ?? p?.name ?? "Room account"} className={cn("inline-grid shrink-0 place-items-center rounded-full border border-card font-mono font-semibold", id === "room" ? "bg-muted text-muted-foreground" : "bg-primary/20 text-foreground", size === "xs" ? "size-4 text-[7px]" : size === "sm" ? "size-6 text-[9px]" : "size-8 text-[11px]")}>{text}</span>;
}

export function AvatarGroup({ ids, max = 3 }: { ids: string[]; max?: number }) {
  return <span className="flex -space-x-1.5">{ids.slice(0, max).map((id) => <Avatar key={id} id={id} />)}{ids.length > max && <span className="grid size-6 place-items-center rounded-full border border-card bg-secondary font-mono text-[9px]">+{ids.length - max}</span>}</span>;
}

export const RESPONSE_LABEL: Record<Response, string> = { accepted: "Accepted", tentative: "Maybe", declined: "Declined", pending: "Awaiting reply" };
export function ResponseTag({ r }: { r: Response }) {
  return <span className={cn("rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider", r === "accepted" ? "bg-accent/15 text-accent" : r === "declined" ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground")}>{RESPONSE_LABEL[r]}</span>;
}

export function ColorPicker({ value, onChange }: { value: CalColor; onChange: (c: CalColor) => void }) {
  return <div role="radiogroup" aria-label="Calendar colour" className="flex flex-wrap gap-1.5">{([1, 2, 3, 4, 5, 6, 7, 8] as CalColor[]).map((c) => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`Colour ${c}`} onClick={() => onChange(c)} className={cn("grid size-6 place-items-center rounded-full outline-none ring-offset-2 ring-offset-card focus-visible:ring-2 focus-visible:ring-ring", value === c && "ring-2 ring-foreground")} style={{ background: calVar(c) }}>{value === c && <Check className="size-3 text-primary-foreground" />}</button>)}</div>;
}

export const RecurIcon = () => <Repeat className="size-3" aria-label="Recurring" />;
export const PendingIcon = () => <Clock className="size-3" aria-label="Pending approval" />;
export const ConflictIcon = () => <AlertTriangle className="size-3 text-destructive" aria-label="Conflict" />;

export function EmptyState({ icon: Icon, title, body, action }: { icon: typeof Check; title: string; body: string; action?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center"><span className="grid size-10 place-items-center rounded-full bg-secondary"><Icon className="size-4 text-muted-foreground" /></span><p className="font-display text-sm font-semibold">{title}</p><p className="max-w-xs text-xs text-muted-foreground">{body}</p>{action}</div>;
}
