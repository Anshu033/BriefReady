import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useElapsed, useFetch } from '../hooks';
import { api, errorText } from '../services/api';
import { Button, Card, Field, Input, PageHead, Select, Textarea } from '../components/ui';

interface Template { type: string; name: string; sample: string; checklist: string[] }

export default function NewProject() {
  const templates = useFetch<{ templates: Template[] }>('/templates').data?.templates ?? [];
  const [name, setName] = useState('');
  const [type, setType] = useState('website');
  const [rawInput, setRawInput] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'analyze'>('');
  const navigate = useNavigate();
  const seconds = useElapsed(busy === 'analyze');
  const template = templates.find((t) => t.type === type);

  async function submit(e: FormEvent, analyze: boolean) {
    e.preventDefault();
    setBusy(analyze ? 'analyze' : 'save');
    let id = '';
    try {
      id = (await api.post('/projects', { name, type, rawInput })).data.project._id;
      if (analyze) await api.post('/analysis', { projectId: id });
    } catch (err) {
      toast.error(errorText(err));
      if (!id) return setBusy('');
    }
    navigate(`/app/projects/${id}`);
  }
  return (
    <>
      <PageHead title="New project" text="Paste the client’s request exactly as they wrote it." />
      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <Card>
          <form className="space-y-4" onSubmit={(e) => submit(e, true)}>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <Field label="Project name"><Input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Bakery website" /></Field>
              <Field label="Project type"><Select className="block w-full" value={type} onChange={(e) => setType(e.target.value)} options={[['website', 'Website'], ['mobile', 'Mobile app'], ['ecommerce', 'E-commerce'], ['ai-ml', 'AI / ML'], ['saas', 'SaaS'], ['api', 'API']]} /></Field>
            </div>
            <Field label="Client requirements" hint={`${rawInput.length} / 20000 characters`}><Textarea required minLength={10} maxLength={20000} rows={12} value={rawInput} onChange={(e) => setRawInput(e.target.value)} placeholder="Build a modern website quickly." /></Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" busy={busy === 'analyze'} disabled={!!busy}>Start AI analysis</Button>
              <Button variant="outline" busy={busy === 'save'} disabled={!!busy} onClick={(e) => { if (e.currentTarget.form!.reportValidity()) void submit(e, false); }}>Save as draft</Button>
            </div>
            {busy === 'analyze' && <p role="status" className="text-sm text-muted">Analysing… {seconds}s. Usually done within a minute.</p>}
          </form>
        </Card>
        <Card className="h-fit">
          <h2 className="font-semibold">{template?.name ?? 'Template'}</h2>
          <p className="my-2 text-sm text-muted">The analysis checks for:</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">{template?.checklist.map((c) => <li key={c}>{c}</li>)}</ul>
          <Button className="mt-4 w-full" variant="outline" size="sm" disabled={!template} onClick={() => { setRawInput(template!.sample); if (!name) setName(`${template!.name} sample`); }}>Use sample request</Button>
        </Card>
      </div>
    </>
  );
}
