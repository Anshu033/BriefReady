import { useEffect, useState } from 'react';
import { useBlocker } from '../hooks/useUnsaved';
import { Copy, Download, Save, Plus, Trash2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useProject } from '../components/Layout';
import { useAction, useFetch } from '../hooks';
import { api } from '../services/api';
import type { Brief } from '../services/types';
import { Badge, Button, Card, Empty, ErrorState, Input, PageHead, Skeleton, Textarea, cn } from '../components/ui';

const asText = (name: string, b: Brief) => [`# ${name}`, ...b.sections.map((s) => `\n## ${s.title}${s.status === 'draft' ? '' : ` [${s.status}]`}\n${s.items.map((i) => `- ${i.text}${i.pending ? ' (pending)' : ''}`).join('\n') || '- None'}`)].join('\n');

export default function Editor() {
  const { project, reload: reloadProject } = useProject();
  if (project.status === 'draft') return <Empty title="No brief yet" text="Run the analysis on the Analysis tab to generate the brief." />;
  return <Loaded id={project._id} name={project.name} changed={reloadProject} />;
}

function Loaded({ id, name, changed }: { id: string; name: string; changed: () => void }) {
  const { data, error, reload } = useFetch<{ brief: Brief }>(`/briefs/${id}`);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [dirty, setDirty] = useState(false);
  const [summary, setSummary] = useState('');
  const { busy, run } = useAction();
  useEffect(() => { if (data) { setBrief(data.brief); setDirty(false); } }, [data]);
  useBlocker(dirty);
  if (error && !brief) return <ErrorState message={error} retry={reload} />;
  if (!brief) return <Skeleton rows={6} />;

  const update = (key: string, patch: Partial<Brief['sections'][number]>, content = false) => {
    setBrief({ ...brief, sections: brief.sections.map((s) => s.key === key ? { ...s, ...patch, ...(content ? { edited: true, status: 'draft' as const } : {}) } : s) });
    setDirty(true);
  };
  const save = async () => {
    const ok = await run(async () => { const r = await api.put(`/briefs/${brief._id}`, { sections: brief.sections, updatedAt: brief.updatedAt }); setBrief(r.data.brief); }, 'Brief saved');
    if (ok) { setDirty(false); changed(); }
    return ok;
  };
  const saveVersion = async () => {
    if (dirty && !(await save())) return;
    if (await run(() => api.post(`/versions/${id}`, { summary }), 'New version saved')) { setSummary(''); changed(); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(asText(name, brief)); toast.success('Brief copied'); }
    catch { toast.error('Your browser blocked clipboard access'); }
  };
  const download = () => run(async () => {
    if (dirty && !(await save())) throw new Error('not saved');
    const r = await api.post(`/briefs/${brief._id}/export`, {}, { responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\p{L}\p{N} _-]/gu, '')} brief.pdf` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'PDF downloaded');

  return (
    <>
      <PageHead title="Project brief" text={dirty ? 'You have unsaved changes.' : 'Edit any line, approve sections, then save a version.'}>
        <Button variant="outline" onClick={copy}><Copy className="size-4" />Copy</Button>
        <Button variant="outline" onClick={download}><Download className="size-4" />PDF</Button>
        <Button variant="outline" busy={busy} title="Rebuild from current requirements. A backup version is saved first." onClick={() => run(async () => { await api.post(`/briefs/${brief._id}/regenerate`); reload(); }, 'Brief rebuilt')}><RefreshCw className="size-4" />Rebuild</Button>
        <Button busy={busy} disabled={!dirty} onClick={save}><Save className="size-4" />Save</Button>
      </PageHead>
      <Card className="mb-4 flex flex-wrap gap-2 p-3">
        <Input className="min-w-48 flex-1" placeholder="What changed? (version summary)" aria-label="Version summary" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} />
        <Button variant="outline" busy={busy} disabled={summary.trim().length < 3} onClick={saveVersion}>Save as new version</Button>
        <Button variant="outline" onClick={() => { setBrief({ ...brief, sections: brief.sections.map((s) => ({ ...s, status: 'approved' })) }); setDirty(true); }}>Approve all</Button>
      </Card>
      <div className="space-y-4">
        {brief.sections.map((s, n) => (
          <Card key={s.key} className={cn(s.status === 'approved' && 'border-green/50')}>
            <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="mr-auto font-semibold">{n + 1}. {s.title}</h2><Badge>{s.status}</Badge>
              <Button size="sm" variant="ghost" onClick={() => update(s.key, { status: s.status === 'approved' ? 'draft' : 'approved' })}>{s.status === 'approved' ? 'Unapprove' : 'Approve'}</Button>
              <Button size="sm" variant="ghost" onClick={() => update(s.key, { status: s.status === 'pending' ? 'draft' : 'pending' })}>{s.status === 'pending' ? 'Clear pending' : 'Mark pending'}</Button>
            </div>
            <ul className="space-y-2">
              {s.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start justify-end gap-x-2 sm:flex-nowrap">
                  <Textarea aria-label={`${s.title} item`} rows={1} className={cn('field-sizing-content basis-full resize-none sm:basis-auto', item.pending && 'border-amber')} value={item.text} onChange={(e) => update(s.key, { items: s.items.map((i) => i.id === item.id ? { ...i, text: e.target.value } : i) }, true)} />
                  <Button size="sm" variant="ghost" aria-pressed={item.pending} className={cn('mt-1', item.pending && 'text-amber')} onClick={() => update(s.key, { items: s.items.map((i) => i.id === item.id ? { ...i, pending: !i.pending } : i) }, true)}>Pending</Button>
                  <Button size="sm" variant="ghost" className="mt-1" aria-label="Remove line" onClick={() => update(s.key, { items: s.items.filter((i) => i.id !== item.id) }, true)}><Trash2 className="size-3.5" /></Button>
                </li>
              ))}
              {!s.items.length && <li className="text-sm text-muted">None.</li>}
            </ul>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => update(s.key, { items: [...s.items, { id: `u-${Date.now()}`, text: 'New item', pending: false }] }, true)}><Plus className="size-3.5" />Add line</Button>
          </Card>
        ))}
      </div>
    </>
  );
}
