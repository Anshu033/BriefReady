import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Project, Requirement, Risk, ActivityLog, ClientQuestion, AcceptanceCriteria } from '../models/index.js';
import { body } from '../middleware/index.js';
import * as v from '../validators/index.js';
import { ownedProject, ownedDoc, log, loadData, deleteProjectData, refreshReadiness, syncBrief, evidenceSource } from '../services/project.js';
import { verifyEvidence } from '../ai/evidence.js';
import { buildGraph } from '../services/graph.js';
import { HttpError } from '../utils/http.js';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function list(req: Request, res: Response) {
  const { q, status, type, sort } = req.query as Record<string, string | undefined>;
  const filter: Record<string, unknown> = { owner: req.userId };
  if (status) filter.status = String(status);
  if (type) filter.type = String(type);
  let matches: any[] = [];
  if (q) {
    const rx = new RegExp(escape(String(q).slice(0, 100)), 'i');
    matches = await Requirement.find({ owner: req.userId, title: rx }).limit(20).select('title status project').lean();
    filter.$or = [{ name: rx }, { rawInput: rx }, { _id: { $in: matches.map((m) => m.project) } }];
  }
  const order: Record<string, Record<string, 1 | -1>> = { updated: { updatedAt: -1 }, oldest: { createdAt: 1 }, name: { name: 1 }, readiness: { 'readiness.score': -1 } };
  const projects = await Project.find(filter).sort(order[sort ?? 'updated'] ?? order.updated).select('name type status readiness.score readiness.label updatedAt createdAt').lean();
  res.json({ projects, requirementMatches: matches });
}

export async function stats(req: Request, res: Response) {
  const owner = new mongoose.Types.ObjectId(req.userId);
  const group = (model: any, key: string) => model.aggregate([{ $match: { owner } }, { $group: { _id: `$${key}`, count: { $sum: 1 } } }]);
  const [projects, completed, avg, critical, byStatus, byReq, activity, recent] = await Promise.all([
    Project.countDocuments({ owner }),
    Project.countDocuments({ owner, status: { $in: ['analyzed', 'approved'] } }),
    Project.aggregate([{ $match: { owner, 'readiness.score': { $exists: true } } }, { $group: { _id: null, avg: { $avg: '$readiness.score' } } }]),
    Risk.countDocuments({ owner, severity: 'critical', resolved: false }),
    group(Project, 'status'), group(Requirement, 'status'),
    ActivityLog.find({ owner }).sort({ createdAt: -1 }).limit(8).lean(),
    Project.find({ owner }).sort({ updatedAt: -1 }).limit(5).select('name status readiness.score updatedAt').lean(),
  ]);
  res.json({ totalProjects: projects, completedAnalyses: completed, averageReadiness: avg[0] ? Math.round(avg[0].avg) : null, criticalRisks: critical, projectStatus: byStatus, requirementDistribution: byReq, activity, recentProjects: recent });
}

export async function create(req: Request, res: Response) {
  const d = body(v.createProject, req.body);
  const project = await Project.create({ ...d, owner: req.userId });
  await log(req.userId, project, 'Created project');
  res.status(201).json({ project });
}

export async function get(req: Request, res: Response) {
  const project = await ownedProject(req.userId, req.params.id);
  const [data, activity] = await Promise.all([loadData(project), ActivityLog.find({ project: project._id, owner: req.userId }).sort({ createdAt: -1 }).limit(20).lean()]);
  res.json({ project, ...data, activity });
}

export async function update(req: Request, res: Response) {
  const d = body(v.updateProject, req.body);
  const project = await ownedProject(req.userId, req.params.id);
  if (d.graph) {
    const ids = new Set(d.graph.nodes.map((n) => n.id));
    if (ids.size !== d.graph.nodes.length || d.graph.edges.some((e) => !ids.has(e.source) || !ids.has(e.target) || e.source === e.target)) throw new HttpError(400, 'The graph has duplicate nodes or broken connections');
  }
  project.set(d);
  await project.save();
  await log(req.userId, project, d.graph ? 'Updated dependency graph' : d.tasks ? 'Updated tasks' : 'Updated project');
  if (d.graph) await syncBrief(project);
  res.json({ project });
}

export async function remove(req: Request, res: Response) {
  const project = await ownedProject(req.userId, req.params.id);
  await deleteProjectData({ project: project._id });
  await project.deleteOne();
  await log(req.userId, null, `Deleted project "${project.name}"`);
  res.json({ ok: true });
}

export async function regenerateGraph(req: Request, res: Response) {
  const project = await ownedProject(req.userId, req.params.id);
  project.set('graph', buildGraph((await loadData(project)).requirements));
  await project.save();
  await syncBrief(project);
  res.json({ project });
}

async function afterChange(req: Request, projectId: unknown, action: string) {
  const project = await ownedProject(req.userId, String(projectId));
  if (project.status === 'approved') await Project.updateOne({ _id: project._id }, { status: 'analyzed' });
  const data = await loadData(project); // read once, then write in parallel
  await Promise.all([refreshReadiness(project, data), syncBrief(project, data), log(req.userId, project, action)]);
}

function confirmEvidence(evidence: string, source: string) {
  const result = verifyEvidence(evidence, source);
  if (!result.verified) throw new HttpError(422, 'Confirmed requirements need a quote that appears in the client request or an answer from the client');
  return result.sourceSentence;
}

export async function addRequirement(req: Request, res: Response) {
  const d = body(v.requirementCreate, req.body);
  const project = await ownedProject(req.userId, req.params.id);
  const sourceSentence = d.status === 'confirmed' ? confirmEvidence(d.evidence, evidenceSource(project)) : '';
  const requirement = await Requirement.create({ ...d, sourceSentence, origin: 'manual', confidence: 1, owner: req.userId, project: project._id });
  await afterChange(req, project._id, `Added requirement "${d.title}"`);
  res.status(201).json({ requirement });
}

export async function updateRequirement(req: Request, res: Response) {
  const d = body(v.requirementUpdate, req.body);
  const r = await ownedDoc(Requirement, req.userId, req.params.id, 'Requirement');
  const project = await ownedProject(req.userId, String(r.project));
  const changedClaim = (d.status && d.status !== r.status) || (d.evidence !== undefined && d.evidence !== r.evidence) || (d.title && d.title !== r.title);
  r.set(d);
  if (changedClaim && r.status === 'confirmed') r.sourceSentence = confirmEvidence(r.evidence, evidenceSource(project));
  if (r.status === 'missing') { r.evidence = ''; r.sourceSentence = ''; }
  await r.save();
  await afterChange(req, r.project, `Edited requirement "${r.title}"`);
  res.json({ requirement: r });
}

export async function removeRequirement(req: Request, res: Response) {
  const r = await ownedDoc(Requirement, req.userId, req.params.id, 'Requirement');
  await Promise.all([r.deleteOne(), AcceptanceCriteria.deleteMany({ requirement: r._id })]);
  await Project.updateOne({ _id: r.project, owner: req.userId }, { $pull: { 'graph.nodes': { id: String(r._id) }, 'graph.edges': { $or: [{ source: String(r._id) }, { target: String(r._id) }] } } });
  await afterChange(req, r.project, `Deleted requirement "${r.title}"`);
  res.json({ ok: true });
}

export async function addCriterion(req: Request, res: Response) {
  const d = body(v.criterionCreate, req.body);
  const r = await ownedDoc(Requirement, req.userId, d.requirement, 'Requirement');
  const criterion = await AcceptanceCriteria.create({ ...d, source: 'user', owner: req.userId, project: r.project });
  await afterChange(req, r.project, 'Added acceptance criterion');
  res.status(201).json({ criterion });
}
export async function updateCriterion(req: Request, res: Response) {
  const d = body(v.criterionUpdate, req.body);
  const c = await ownedDoc(AcceptanceCriteria, req.userId, req.params.id, 'Criterion');
  if (d.text && d.text !== c.text && !d.status) d.status = 'suggested';
  c.set(d); await c.save();
  await afterChange(req, c.project, d.status === 'approved' ? 'Approved acceptance criterion' : 'Updated acceptance criterion');
  res.json({ criterion: c });
}
export async function removeCriterion(req: Request, res: Response) {
  const c = await ownedDoc(AcceptanceCriteria, req.userId, req.params.id, 'Criterion');
  await c.deleteOne();
  await afterChange(req, c.project, 'Deleted acceptance criterion');
  res.json({ ok: true });
}

export async function answerQuestion(req: Request, res: Response) {
  const d = body(v.answer, req.body);
  const q = await ownedDoc(ClientQuestion, req.userId, req.params.id, 'Question');
  q.answer = d.answer; await q.save();
  const project = await ownedProject(req.userId, String(q.project));
  // The client's answer becomes part of the evidence source for this project.
  const rest = project.clarifications.filter((c) => c.question !== q.question).map((c) => ({ question: c.question, answer: c.answer, at: c.at }));
  project.set('clarifications', d.answer ? [...rest, { question: q.question, answer: d.answer }] : rest);
  await project.save();
  await afterChange(req, q.project, 'Recorded a client answer');
  res.json({ question: q });
}

export async function updateRisk(req: Request, res: Response) {
  const d = body(v.riskUpdate, req.body);
  const risk = await ownedDoc(Risk, req.userId, req.params.id, 'Risk');
  risk.set(d); await risk.save();
  await afterChange(req, risk.project, d.resolved ? 'Resolved a risk' : 'Reopened a risk');
  res.json({ risk });
}
