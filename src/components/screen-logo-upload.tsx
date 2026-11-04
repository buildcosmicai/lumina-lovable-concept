import { useRef, useState } from 'react';
import { Upload, Trash2, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { validateLogo } from '@/lib/screen-settings';

export function ScreenLogoUpload({ label, value, onChange, dark = false }: { label: string; value?: string | undefined; onChange: (value?: string) => void; dark?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  return <div className="min-w-0"><p className="mb-2 text-sm font-medium">{label}</p><div className={`flex h-32 items-center justify-center rounded-md border border-dashed border-border ${dark ? 'bg-foreground text-background' : 'bg-card text-muted-foreground'}`}>{value ? <img src={value} alt={label} className="max-h-20 max-w-[80%] object-contain" /> : <Image className="size-8 opacity-40" />}</div><input ref={input} aria-label={label} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async event => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    const problem = validateLogo(file); if (problem) { setError(problem); return; }
    setLoading(true); setError('');
    try { const url = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(); reader.onerror = reject; reader.readAsDataURL(file); }); onChange(url); }
    catch { setError('The logo could not be opened. Try another image.'); }
    finally { setLoading(false); }
  }} /><div className="mt-2 flex gap-1"><Button variant="outline" size="sm" disabled={loading} onClick={() => input.current?.click()}><Upload className="size-3.5" />{loading ? 'Opening…' : value ? 'Replace' : 'Upload logo'}</Button>{value && <Button size="icon" variant="ghost" aria-label={`Remove ${label}`} onClick={() => onChange(undefined)}><Trash2 className="size-4" /></Button>}</div>{error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}</div>;
}