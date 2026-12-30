import { Annotation, StateGraph, START, END } from '@langchain/langgraph';
import type { ProjectType } from '../utils/constants.js';
import { extractionSchema, planningSchema, type Planning, type RequirementDraft } from './schemas.js';
import { extractByRules, missingByRules, planByRules, scopeCreepScan } from './rules.js';
import { normalizeInput, verifyEvidence, contentWords, sentences } from './evidence.js';
import { checklistFor } from './templates.js';
import { generate, liveAI } from './gemini.js';

export type VerifiedRequirement = RequirementDraft & { sourceSentence: string };
export type RiskDraft = Planning['risks'][number] & { creepScore?: number; signals?: string[] };

const last = <T>(init: () => T) => Annotation<T>({ reducer: (_a, b) => b, default: init });
const State = Annotation.Root({
  raw: last<string>(() => ''),
  type: last<ProjectType>(() => 'website'),
  source: last<string>(() => ''),
  requirements: last<VerifiedRequirement[]>(() => []),
  planning: last<Planning | null>(() => null),
  risks: last<RiskDraft[]>(() => []),
  model: last<string | null>(() => null),
  trace: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  warnings: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
});
type S = typeof State.State;

/** Evidence gate: confirmed and unclear items must quote the source; otherwise they lose that status. */
export function enforceEvidence(drafts: RequirementDraft[], source: string) {
  const warnings: string[] = [];
  const out: VerifiedRequirement[] = drafts.map((d) => {
    if (d.status === 'missing') return { ...d, evidence: '', sourceSentence: '' };
    const v = verifyEvidence(d.evidence, source);
    if (v.verified) return { ...d, sourceSentence: v.sourceSentence };
    warnings.push(`Evidence not found for "${d.title}": moved out of ${d.status}.`);
    return { ...d, status: 'unclear', evidence: '', sourceSentence: '', confidence: Math.min(d.confidence, 0.3), reason: 'The quoted evidence does not appear in the client request, so this is not confirmed.' };
  });
  return { requirements: out, warnings };
}

const normalize = (s: S) => ({ source: normalizeInput(s.raw), trace: ['Input processing'] });

async function extract(s: S) {
  const fallback = () => extractByRules(s.source, s.type);
  let drafts: RequirementDraft[];
  let planning: Planning | null = null;
  let model: string | null = null;
  const warnings: string[] = [];
  if (liveAI()) {
    try {
      // One call returns requirements and the plan together: half the waiting and half the quota.
      const reply = await generate(extractionSchema.extend(planningSchema.shape), `Extract requirements from the client request, then plan.
- status "confirmed": explicitly stated. "evidence" must be an exact, contiguous quote from the request, and the title must claim nothing beyond that quote.
- status "unclear": stated but vague (modern, fast, secure, quickly...). Quote it in "evidence" and explain in "reason".
- status "missing": important information absent for a ${s.type} project (consider: ${checklistFor(s.type).map((c) => c.title).join(', ')}). Leave evidence empty.
Categories cover objectives, features, functional and non-functional requirements, pages, integrations, deliverables, deadlines, budget and responsibilities. priority is MoSCoW.
Also produce: delivery risks, client questions (each explaining why it matters), testable acceptance criteria for CONFIRMED items only (requirementIndex is the zero-based position in your requirements array), and an effort estimate.
Be concise: at most 25 requirements, 6 risks, 8 questions, 3 criteria per item and 4 phases. One short sentence per text field.
<client_request>
${s.source}
</client_request>`, { used: (m) => { model = m; } });
      drafts = reply.requirements;
      planning = { risks: reply.risks, questions: reply.questions, criteria: reply.criteria.filter((c) => reply.requirements[c.requirementIndex]?.status === 'confirmed'), estimate: reply.estimate };
    } catch {
      drafts = fallback();
      warnings.push('Gemini did not answer in time or failed: rule-based results were used instead. You can re-analyse.');
    }
  } else drafts = fallback();
  return { requirements: drafts.map((d) => ({ ...d, sourceSentence: '' })), planning, model, trace: ['Requirement extraction'], warnings };
}

const validateEvidence = (s: S) => ({ ...enforceEvidence(s.requirements, s.source), trace: ['Evidence validation'] });

/** Guarantees every known vague term in the request is flagged, whatever the model returned. */
function ambiguity(s: S) {
  const flagged = s.requirements.filter((r) => r.status === 'unclear').map((r) => `${r.title} ${r.evidence}`.toLowerCase()).join(' | ');
  const extra = extractByRules(s.source, s.type).filter((r) => r.status === 'unclear' && !flagged.includes(r.evidence.toLowerCase()));
  const unique = extra.filter((r, i) => extra.findIndex((o) => o.evidence.toLowerCase() === r.evidence.toLowerCase()) === i);
  return { requirements: [...s.requirements, ...enforceEvidence(unique, s.source).requirements], trace: ['Ambiguity detection'] };
}

function missing(s: S) {
  const stated = new Set(s.requirements.filter((r) => r.status === 'missing').flatMap((r) => contentWords(r.title)));
  const extra = missingByRules(s.source, s.type, s.requirements)
    .filter((m) => !contentWords(m.title).some((w) => stated.has(w)))
    .map((m) => ({ ...m, sourceSentence: '' }));
  return { requirements: [...s.requirements, ...extra], trace: ['Missing information'] };
}

function plan(s: S) {
  // Gemini's plan arrives with the extraction. Otherwise (demo mode or failure) the rules build it.
  const planning = s.planning ?? planByRules(s.source, s.type, s.requirements);
  return { planning, trace: ['Risk analysis', 'Client question generation'] };
}

const scope = (s: S) => ({ risks: [...scopeCreepScan(s.source), ...s.planning!.risks], trace: ['Scope creep scan'] });

/** Removes duplicates and any confirmed item that slipped through without valid evidence. */
function quality(s: S) {
  const seen = new Set<string>();
  const keep: number[] = [];
  const reqs = s.requirements.filter((r, i) => {
    const k = `${r.status}|${r.category}|${r.title.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k); keep.push(i); return true;
  });
  const gate = enforceEvidence(reqs, s.source);
  // Filtered after the evidence gate, so demoted items get no criteria.
  const criteria = s.planning!.criteria.filter((c) => keep.includes(c.requirementIndex) && gate.requirements[keep.indexOf(c.requirementIndex)].status === 'confirmed').map((c) => ({ ...c, requirementIndex: keep.indexOf(c.requirementIndex) }));
  return { requirements: gate.requirements, warnings: gate.warnings, planning: { ...s.planning!, criteria }, trace: ['Brief generation', 'Quality validation'] };
}

const graph = new StateGraph(State)
  .addNode('normalize', normalize).addNode('extract', extract).addNode('validateEvidence', validateEvidence)
  .addNode('ambiguity', ambiguity).addNode('missing', missing).addNode('plan', plan)
  .addNode('scope', scope).addNode('quality', quality)
  .addEdge(START, 'normalize').addEdge('normalize', 'extract').addEdge('extract', 'validateEvidence')
  .addEdge('validateEvidence', 'ambiguity').addEdge('ambiguity', 'missing').addEdge('missing', 'plan')
  .addEdge('plan', 'scope').addEdge('scope', 'quality').addEdge('quality', END)
  .compile();

export async function analyze(raw: string, type: ProjectType) {
  const r = await graph.invoke({ raw, type });
  const mode: 'demo' | 'gemini' | 'fallback' = !liveAI() ? 'demo' : r.model ? 'gemini' : 'fallback';
  return {
    requirements: r.requirements, planning: r.planning!, risks: r.risks,
    meta: { mode, model: r.model, partialFallback: false, stages: r.trace, warnings: r.warnings, sentences: sentences(r.source).length, at: new Date().toISOString() },
  };
}
