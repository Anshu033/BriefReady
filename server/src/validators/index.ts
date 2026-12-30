import { z } from 'zod';
import { CATEGORIES, STATUSES, PRIORITIES, RESPONSIBLE, PROJECT_TYPES } from '../utils/constants.js';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const line = (max: number, min = 1) => z.string().trim().min(min).max(max);
const password = z.string().min(8, 'Password must be at least 8 characters').max(72)
  .regex(/[A-Za-z]/, 'Password needs a letter').regex(/\d/, 'Password needs a number');

export const register = z.object({ name: line(80, 2), email: z.email().max(160), password });
export const login = z.object({ email: z.email(), password: z.string().min(1).max(72) });
export const profile = z.object({ name: line(80, 2), company: line(120, 0), jobTitle: line(120, 0) }).partial();
export const changePassword = z.object({ currentPassword: z.string().min(1).max(72), newPassword: password });
export const deleteAccount = z.object({ password: z.string().min(1).max(72) });

export const createProject = z.object({ name: line(120, 2), type: z.enum(PROJECT_TYPES), rawInput: line(20000, 10) });
export const updateProject = createProject.partial().extend({
  graph: z.object({
    nodes: z.array(z.object({ id: line(64), label: line(120), kind: line(40).default('feature'), blocked: z.boolean().default(false), requirementId: z.string().max(64).optional(), x: z.number(), y: z.number() })).max(100),
    edges: z.array(z.object({ id: line(160), source: line(64), target: line(64), category: z.enum(['functional', 'data', 'external', 'client']).default('functional') })).max(300),
  }).optional(),
  tasks: z.array(z.object({ _id: objectId.optional(), title: line(200), assignee: line(80, 0).default(''), role: line(80, 0).default(''), done: z.boolean().default(false), requirementId: z.string().max(64).default('') })).max(200).optional(),
});

export const requirementCreate = z.object({
  title: line(400, 3), description: line(800, 0).default(''), category: z.enum(CATEGORIES), status: z.enum(STATUSES),
  evidence: line(800, 0).default(''), priority: z.enum(PRIORITIES).default('should'), responsible: z.enum(RESPONSIBLE).default('unassigned'), pending: z.boolean().default(false),
});
export const requirementUpdate = z.object({
  title: line(400, 3), description: line(800, 0), category: z.enum(CATEGORIES), status: z.enum(STATUSES),
  evidence: line(800, 0), priority: z.enum(PRIORITIES), responsible: z.enum(RESPONSIBLE), pending: z.boolean(),
}).partial();
export const criterionCreate = z.object({ requirement: objectId, text: line(600, 3) });
export const criterionUpdate = z.object({ text: line(600, 3), status: z.enum(['suggested', 'approved', 'pending']) }).partial();
export const answer = z.object({ answer: line(1000, 0) });
export const riskUpdate = z.object({ resolved: z.boolean() });
export const byProject = z.object({ projectId: objectId });
export const preview = z.object({ text: line(20000, 10), type: z.enum(PROJECT_TYPES) });
export const impact = z.object({ projectId: objectId, requirementId: objectId, newText: line(600, 3) });
export const applyImpact = z.object({ projectId: objectId, requirementId: objectId, newText: line(600, 3) });
export const briefUpdate = z.object({
  sections: z.array(z.object({
    key: line(30), title: line(80), status: z.enum(['draft', 'approved', 'pending']),
    edited: z.boolean().default(false),
    items: z.array(z.object({ id: line(60), text: line(21000), pending: z.boolean().default(false) })).max(300),
  })).min(1).max(20),
  updatedAt: z.string().optional(),
});
export const versionCreate = z.object({ summary: line(300, 3) });
