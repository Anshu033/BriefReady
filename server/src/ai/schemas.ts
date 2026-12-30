import { z } from 'zod';
import { CATEGORIES, PRIORITIES, RISK_TYPES, SEVERITIES, QUESTION_PRIORITIES, STATUSES, RESPONSIBLE } from '../utils/constants.js';

const text = (max = 600) => z.string().trim().min(1).max(max);

export const requirementOut = z.object({
  title: text(300), description: z.string().max(800).default(''),
  category: z.enum(CATEGORIES), status: z.enum(STATUSES),
  evidence: z.string().max(800).default(''), reason: z.string().max(600).default(''),
  confidence: z.number().min(0).max(1), priority: z.enum(PRIORITIES), responsible: z.enum(RESPONSIBLE).default('unassigned'),
});
export const extractionSchema = z.object({ requirements: z.array(requirementOut).min(1).max(80) });
export const riskOut = z.object({ type: z.enum(RISK_TYPES), severity: z.enum(SEVERITIES), title: text(200), reason: text(), impact: text(), clarification: text() });
export const estimateOut = z.object({
  complexity: z.enum(['low', 'medium', 'high']),
  phases: z.array(z.object({ name: text(120), effortDays: z.number().min(0.5).max(500), tasks: z.array(text(200)).max(10) })).min(1).max(8),
  roles: z.array(text(80)).min(1).max(10),
});
export const planningSchema = z.object({
  risks: z.array(riskOut).max(25),
  questions: z.array(z.object({ priority: z.enum(QUESTION_PRIORITIES), question: text(300), why: text() })).max(30),
  criteria: z.array(z.object({ requirementIndex: z.number().int().min(0), items: z.array(text(400)).min(1).max(6) })).max(60),
  estimate: estimateOut,
});
export const impactSchema = z.object({
  summary: text(800),
  areas: z.array(z.object({
    area: z.enum(['Frontend', 'Backend', 'Database', 'Authentication', 'APIs', 'Testing', 'Dependencies', 'Timeline']),
    affected: z.boolean(), detail: z.string().max(500),
  })).min(1),
  newDependencies: z.array(text(200)).max(10),
  risks: z.array(text(300)).max(10),
  actions: z.array(text(300)).max(10),
});
export const auditSchema = z.object({
  issues: z.array(z.object({ type: text(60), severity: z.enum(SEVERITIES), issue: text(300), explanation: text(), suggestion: text() })).max(20),
});
export type RequirementDraft = z.infer<typeof requirementOut>;
export type Planning = z.infer<typeof planningSchema>;
export type Impact = z.infer<typeof impactSchema>;
