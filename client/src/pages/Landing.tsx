import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Quote, GitBranch, Gauge, ListChecks, ShieldAlert, History, MessageCircleQuestion, TrendingUp } from 'lucide-react';
import { Button, Card, Logo, Badge, Reveal } from '../components/ui';
import { ThemeToggle } from '../components/Layout';
import { useAuth } from '../store';

const OUTPUT = [['Confirmed', 'Website development.'], ['Unclear', 'Modern, quickly.'], ['Missing', 'Pages, features, content, deadline.'], ['Ask next', 'What is the expected launch date?']];

function Demo() {
  const input = 'Build a modern website quickly.';
  const [step, setStep] = useState(0);
  useEffect(() => { const t = setInterval(() => setStep((s) => (s + 1) % (input.length + 70)), 75); return () => clearInterval(t); }, []);
  const shown = Math.floor(Math.max(0, step - input.length) / 7);
  return (
    <Card className="p-6" aria-label="Example brief analysis">
      <p className="mb-2 text-xs font-semibold tracking-widest text-muted">EXAMPLE ANALYSIS</p>
      <div className="mb-4 min-h-12 rounded-xl bg-bg p-3 font-mono text-sm">“{input.slice(0, step)}<span className="animate-pulse">|</span>”</div>
      <div className="space-y-2">
        {OUTPUT.map(([label, text], i) => (
          <motion.div key={label} animate={{ opacity: i < shown ? 1 : 0.3, x: i < shown ? 0 : 8 }} className="flex gap-3 rounded-xl border border-line p-3 text-sm">
            <span className="w-24 shrink-0"><Badge tone={(['green', 'amber', 'red', 'blue'] as const)[i]}>{label}</Badge></span><span>{text}</span>
          </motion.div>
        ))}
      </div>
    </Card>
  );
}

const FEATURES = [
  [Quote, 'Evidence-linked requirements', 'No quote from the client, no “Confirmed”. Code checks every quote.'],
  [TrendingUp, 'Scope creep predictor', 'Flags open-ended work and lists the signals behind each score.'],
  [GitBranch, 'Change impact analyzer', 'See what a changed requirement may affect before you agree to it.'],
  [MessageCircleQuestion, 'Client questions', 'Critical, important and optional, each with why it matters.'],
  [Gauge, 'Readiness score', 'A fixed, visible formula from 0 to 100.'],
  [ListChecks, 'Acceptance criteria', 'Testable suggestions that stay suggestions until you approve them.'],
  [ShieldAlert, 'Quality auditor', 'Catches unsupported claims, duplicates and contradictions.'],
  [History, 'Version history', 'Compare and restore without overwriting anything.'],
] as const;

export default function Landing() {
  const token = useAuth((s) => s.token);
  const start = token ? '/app/new' : '/register';
  return (
    <div className="landing hero-glow">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Logo big />
        <nav className="flex gap-7 text-sm font-medium text-muted max-lg:hidden" aria-label="Page sections">
          {[['Why BriefReady', 'why'], ['How it works', 'how'], ['Features', 'features'], ['Live example', 'example']].map(([label, id]) => <a key={id} href={`#${id}`} className="border-b-2 border-transparent py-1 hover:border-violet hover:text-violet">{label}</a>)}
        </nav>New analysis
        <div className="flex items-center gap-2"><ThemeToggle /><Button asChild variant="ghost" size="sm"><Link to={token ? '/app' : '/login'}>{token ? 'My projects' : 'Log in'}</Link></Button><Button asChild size="sm" className="max-sm:hidden"><Link to={start}>{token ? 'Create Workspace' : 'Sign up'}</Link></Button></div>
      </header>
      <main className="mx-auto max-w-6xl px-4">
        <section className="grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-20">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <p className="mb-4 text-sm font-medium text-violet">Project Brief Intelligence Platform</p>
            <h1 className="font-serif text-5xl font-semibold leading-[1.08] sm:text-6xl">Turn vague requests into <em className="bg-gradient-to-r from-violet via-blue to-green bg-clip-text pr-1 font-medium text-transparent">execution-ready</em> project briefs.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">Transform unstructured client requirements into clear, traceable and actionable project plans using AI.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Button asChild size="lg"><Link to={start}>Analyze a Brief <ArrowRight className="size-4" /></Link></Button><Button asChild size="lg" variant="outline"><a href="#features">Explore Features</a></Button></div>
          </motion.div>
          <div className="transition-transform duration-500 lg:rotate-2 lg:hover:rotate-0 [&>div]:shadow-2xl [&>div]:shadow-violet/20"><Demo /></div>
        </section>

        <section id="why" className="scroll-mt-4 border-t border-line py-14">
          <h2 className="mb-6 text-2xl font-semibold">Why not just ask a chatbot?</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {[['A general AI chat', ['Proof for each requirement depends on your prompt', 'Gaps can get filled with assumptions', 'No fixed readiness score', 'Changes live in a long chat thread']],
              ['BriefReady', ['Every “Confirmed” item is checked against the client’s own words', 'Gaps are marked Missing and turned into questions', 'A visible 0–100 readiness formula', 'Version history you can compare and restore']]].map(([name, points], i) => (
              <Reveal key={name as string} i={i}><Card className={i ? 'border-violet bg-violet/10 p-7' : 'p-7'}>
                <h3 className="mb-4 text-lg font-semibold">{name}</h3>
                <ul className="space-y-3 text-sm">{(points as string[]).map((p) => <li key={p} className="flex gap-3"><span className={i ? 'font-bold text-green' : 'font-bold text-muted'}>{i ? '✓' : '–'}</span>{p}</li>)}</ul>
              </Card></Reveal>
            ))}
          </div>
        </section>

        <section id="how" className="scroll-mt-4 border-t border-line py-14">
          <h2 className="text-2xl font-semibold">How it works</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {[['Paste the request', 'Use the client’s own words.'], ['Sort what is known', 'Confirmed with evidence, unclear, or missing.'], ['Ask the right questions', 'Answers become evidence and raise readiness.'], ['Approve the brief', 'Edit, version and export it as PDF.']].map(([t, d], i) => (
              <li key={t}><Reveal i={i} className="h-full"><div className="rounded-2xl border border-line bg-surface p-5"><span className="text-sm text-muted">Step {i + 1}</span><h3 className="font-semibold">{t}</h3><p className="text-sm text-muted">{d}</p></div></Reveal></li>
            ))}
          </ol>
        </section>

        <section id="features" className="scroll-mt-4 py-14">
          <h2 className="mb-6 text-2xl font-semibold">Features</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(([Icon, title, text], i) => <Reveal key={title} i={i} className={i < 2 ? 'lg:col-span-2' : ''}><Card className={`group hover:border-violet/50 ${i < 2 ? 'bg-gradient-to-br from-surface to-violet/10' : ''}`}><span className="mb-4 grid size-11 place-items-center rounded-xl bg-violet/10 text-violet transition group-hover:bg-violet group-hover:text-bg"><Icon className="size-5" /></span><h3 className="mb-1 font-semibold">{title}</h3><p className="text-sm text-muted">{text}</p></Card></Reveal>)}
          </div>
        </section>

        <section id="example" className="scroll-mt-4 py-14">
          <h2 className="mb-2 text-2xl font-semibold">Example project analysis</h2>
          <p className="mb-5 text-muted">“Users should be able to register. Add advanced user management.”</p>
          <div className="grid gap-4 md:grid-cols-3">
            <Reveal i={0}><Card><Badge>confirmed</Badge><p className="mt-3 text-sm">Users should be able to register.</p><p className="mt-2 text-xs text-muted">Evidence quoted from the request.</p></Card></Reveal>
            <Reveal i={1}><Card><Badge tone="red">Scope creep risk</Badge><p className="mt-3 text-sm">“Advanced user management” leaves roles, permissions, sign-in method and admin controls undefined.</p></Card></Reveal>
            <Reveal i={2}><Card><Badge tone="blue">Ask next</Badge><p className="mt-3 text-sm">Which user roles exist, and what may each one do?</p><p className="mt-2 text-xs text-muted">Roles shape the data model and every screen.</p></Card></Reveal>
          </div>
        </section>

        <section className="border-t border-line py-10">
          <h2 className="mb-4 text-lg font-semibold">Built with</h2>
          <ul className="flex flex-wrap gap-2 text-sm text-muted">{['React + TypeScript', 'Node + Express', 'MongoDB', 'Google Gemini', 'LangGraph.js', 'Zod validation', 'React Flow', 'PDFKit'].map((t) => <li key={t} className="rounded-full border border-line px-3 py-1">{t}</li>)}</ul>
        </section>

        <section className="my-10 rounded-3xl bg-gradient-to-br from-[#262a4a] to-[#47569e] p-12 text-center text-white [&_p]:text-white/80 [&_a]:bg-[#fffcf5] [&_a]:text-[#262a4a]">
          <h2 className="text-2xl font-semibold">Stop guessing what the client means.</h2>
          <p className="my-3 text-muted">Find out what needs clarifying before development begins.</p>
          <Button asChild size="lg"><Link to={start}>Analyze a Brief</Link></Button>
        </section>
      </main>
      <footer className="border-t border-line py-8 text-center text-sm text-muted">BriefReady · Gagan Singh Thakur, Ashish Anand, Anshu Raj</footer>
    </div>
  );
}
