import type { Request, Response } from 'express';
import { Project, Requirement, Risk, ClientQuestion, AcceptanceCriteria, Brief } from '../models/index.js';
import { body } from '../middleware/index.js';
import * as v from '../validators/index.js';
import { analyze } from '../ai/pipeline.js';
import { generate, liveAI } from '../ai/gemini.js';
import { auditSchema, impactSchema } from '../ai/schemas.js';
import { impactByRules } from '../ai/rules.js';
import { ownedProject, ownedDoc, log, loadData, createVersion, evidenceSource, refreshReadiness, syncBrief } from '../services/project.js';
import { buildGraph } from '../services/graph.js';
import { auditByRules, type Issue } from '../services/audit.js';
import { computeReadiness } from '../services/readiness.js';
import { HttpError } from '../utils/http.js';
import { env } from '../utils/env.js';

export async function run(req: Request, res: Response) {
  const { projectId } = body(v.byProject, req.body);
  await ownedProject(req.userId, projectId);
  const stale = new Date(Date.now() - 10 * 60_000);
  // Atomic claim so two clicks cannot run two analyses over each other.
  const before = await Project.findOneAndUpdate(
    { _id: projectId, owner: req.userId, $or: [{ status: { $ne: 'analyzing' } }, { analysisStartedAt: { $lt: stale } }] },
    { status: 'analyzing', analysisStartedAt: new Date() }, { returnDocument: 'before' });
  if (!before) throw new HttpError(409, 'An analysis is already running for this project');
  const previous = before.status === 'analyzing' ? (before.analysis ? 'analyzed' : 'draft') : before.status;
  try {
    const project = await ownedProject(req.userId, projectId);
    const result = await analyze(evidenceSource(project), project.type as never);
    if (before.analysis) await createVersion(project, { id: req.userId, name: req.userName }, 'Automatic backup before re-analysis');
    const q = { project: project._id, owner: req.userId };
    const base = { project: project._id, owner: req.userId };
    const manual = await Requirement.find({ ...q, origin: 'manual' }).lean();
    const manualIds = manual.map((m) => m._id);
    await Promise.all([
      Requirement.deleteMany({ ...q, origin: 'extracted' }), Risk.deleteMany(q), ClientQuestion.deleteMany(q),
      AcceptanceCriteria.deleteMany({ ...q, requirement: { $nin: manualIds } }), Brief.deleteMany(q),
    ]);
    const saved = await Requirement.insertMany(result.requirements.map((r) => ({ ...r, ...base, origin: 'extracted' as const })));
    const answered = new Map(project.clarifications.map((c) => [c.question, c.answer]));
    await Promise.all([
      Risk.insertMany(result.risks.map((r) => ({ ...r, ...base }))),
      ClientQuestion.insertMany([
        ...result.planning.questions.filter((x) => !answered.has(x.question)).map((x) => ({ ...x, ...base })),
        ...[...answered].map(([question, answer]) => ({ question, answer, priority: 'important' as const, why: 'Already answered by the client.', ...base })),
      ]),
      AcceptanceCriteria.insertMany(result.planning.criteria.flatMap((c) => saved[c.requirementIndex] ? c.items.map((text) => ({ text, requirement: saved[c.requirementIndex]._id, ...base })) : [])),
    ]);
    project.set({ status: 'analyzed', analysis: result.meta, estimate: result.planning.estimate, audit: null, impacts: [] });
    const data = await loadData(project);
    project.set('graph', buildGraph(data.requirements));
    project.set('readiness', computeReadiness(data.requirements, data.criteria));
    await project.save();
    await syncBrief(project);
    await log(req.userId, project, `Completed analysis (${result.meta.mode === 'gemini' ? 'Gemini' : result.meta.mode === 'demo' ? 'demo mode' : 'rule-based fallback'})`);
    res.json({ project, meta: result.meta });
  } catch (e) {
    await Project.updateOne({ _id: projectId, status: 'analyzing' }, { status: previous });
    throw e;
  }
}

/** Stateless preview of requirement extraction; nothing is saved. */
export async function requirements(req: Request, res: Response) {
  if (req.body?.projectId) {
    const project = await ownedProject(req.userId, req.body.projectId);
    return void res.json({ requirements: (await loadData(project)).requirements });
  }
  const d = body(v.preview, req.body);
  const result = await analyze(d.text, d.type);
  res.json({ requirements: result.requirements, meta: result.meta });
}
export async function risks(req: Request, res: Response) {
  const project = await ownedProject(req.userId, body(v.byProject, req.body).projectId);
  res.json({ risks: (await loadData(project)).risks });
}
export async function questions(req: Request, res: Response) {
  const project = await ownedProject(req.userId, body(v.byProject, req.body).projectId);
  res.json({ questions: (await loadData(project)).questions });
}
export async function readiness(req: Request, res: Response) {
  const project = await ownedProject(req.userId, body(v.byProject, req.body).projectId);
  if (project.status === 'draft') throw new HttpError(409, 'Run the analysis first');
  res.json({ readiness: await refreshReadiness(project) });
}

export async function qualityAudit(req: Request, res: Response) {
  const project = await ownedProject(req.userId, body(v.byProject, req.body).projectId);
  if (project.status === 'draft') throw new HttpError(409, 'Run the analysis first');
  const data = await loadData(project);
  const source = evidenceSource(project);
  const issues: Issue[] = auditByRules(source, data.requirements, data.criteria, project.graph);
  let mode = 'rules';
  let warning = '';
  if (liveAI()) {
    try {
      const ai = await generate(auditSchema, `Audit these requirements against the client request. Report only contradictions, duplicates, unsupported claims or missing dependencies you can justify.
<client_request>
${source}
</client_request>
${data.requirements.map((r) => `- [${r.status}] ${r.title}`).join('\n')}`);
      issues.push(...ai.issues.map((i) => ({ ...i, source: 'gemini' as const })));
      mode = 'gemini';
    } catch { warning = 'Gemini audit failed. Only rule-based checks are shown.'; }
  }
  const audit = { issues, mode, warning, at: new Date().toISOString() };
  await Project.updateOne({ _id: project._id }, { audit });
  await log(req.userId, project, `Ran quality audit (${issues.length} issues)`);
  res.json({ audit });
}

export async function changeImpact(req: Request, res: Response) {
  const d = body(v.impact, req.body);
  const project = await ownedProject(req.userId, d.projectId);
  const r = await ownedDoc(Requirement, req.userId, d.requirementId, 'Requirement');
  if (String(r.project) !== String(project._id)) throw new HttpError(400, 'Requirement does not belong to this project');
  const graph = project.graph as any;
  const downstream = (graph?.edges ?? []).filter((e: any) => e.source === String(r._id)).map((e: any) => graph.nodes.find((n: any) => n.id === e.target)?.label).filter(Boolean);
  let analysis = impactByRules(r.title, d.newText);
  let mode = liveAI() ? 'fallback' : 'demo';
  if (liveAI()) {
    try {
      // Function calling: the model reports its analysis through a declared function.
      analysis = await generate(impactSchema, `A requirement in a ${project.type} project is changing. Report the likely impact by calling the function. These are suggestions, not facts.
Original: ${JSON.stringify(r.title)}
Proposed: ${JSON.stringify(d.newText)}
Items that depend on it: ${JSON.stringify(downstream)}`, { fn: { name: 'report_change_impact', description: 'Report the likely impact of a requirement change' } });
      mode = 'gemini';
    } catch { /* labelled fallback */ }
  }
  const result = { requirementId: String(r._id), before: r.title, after: d.newText, mode, model: mode === 'gemini' ? env.geminiModel : null, verifiedFacts: { dependents: downstream, currentStatus: r.status, evidence: r.evidence }, ...analysis, at: new Date().toISOString() };
  await Project.updateOne({ _id: project._id }, { $push: { impacts: { $each: [result], $position: 0, $slice: 10 } } });
  await log(req.userId, project, `Analysed change impact for "${r.title}"`);
  res.json({ impact: result });
}

/** Records a client-approved change: the new wording becomes a clarification, so it has real evidence. */
export async function applyChange(req: Request, res: Response) {
  const d = body(v.applyImpact, req.body);
  const project = await ownedProject(req.userId, d.projectId);
  const r = await ownedDoc(Requirement, req.userId, d.requirementId, 'Requirement');
  if (String(r.project) !== String(project._id)) throw new HttpError(400, 'Requirement does not belong to this project');
  await createVersion(project, { id: req.userId, name: req.userName }, `Before change to "${r.title}"`);
  project.clarifications.push({ question: `Approved change to: ${r.title}`, answer: d.newText });
  project.status = 'analyzed';
  await project.save();
  r.set({ title: d.newText, evidence: d.newText.replace(/[.!?]+$/, ''), sourceSentence: d.newText, status: 'confirmed', origin: 'manual' });
  await r.save();
  await AcceptanceCriteria.updateMany({ requirement: r._id }, { status: 'pending' });
  await Project.updateOne({ _id: project._id, 'graph.nodes.id': String(r._id) }, { $set: { 'graph.nodes.$.label': d.newText.slice(0, 80) } });
  const fresh = await ownedProject(req.userId, d.projectId);
  await refreshReadiness(fresh);
  await syncBrief(fresh);
  await log(req.userId, fresh, 'Applied an approved requirement change');
  res.json({ requirement: r });
}
