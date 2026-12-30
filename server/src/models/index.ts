import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { CATEGORIES, STATUSES, PRIORITIES, SEVERITIES, RISK_TYPES, QUESTION_PRIORITIES, RESPONSIBLE, PROJECT_TYPES } from '../utils/constants.js';

const ref = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true as const });
const str = (def = '') => ({ type: String, default: def });

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  company: str(), jobTitle: str(),
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true });

const projectSchema = new Schema({
  owner: ref('User'),
  name: { type: String, required: true, trim: true, maxlength: 120 },
  type: { type: String, enum: PROJECT_TYPES, required: true },
  rawInput: { type: String, required: true, maxlength: 20000 },
  clarifications: [{ question: String, answer: String, at: { type: Date, default: Date.now } }],
  status: { type: String, enum: ['draft', 'analyzing', 'analyzed', 'approved'], default: 'draft' },
  analysisStartedAt: Date,
  readiness: { type: Schema.Types.Mixed, default: null },
  estimate: { type: Schema.Types.Mixed, default: null },
  analysis: { type: Schema.Types.Mixed, default: null },
  audit: { type: Schema.Types.Mixed, default: null },
  impacts: { type: [Schema.Types.Mixed], default: [] },
  graph: {
    nodes: [{ _id: false, id: String, label: String, kind: str('feature'), blocked: Boolean, requirementId: String, x: Number, y: Number }],
    edges: [{ _id: false, id: String, source: String, target: String, category: str('functional') }],
  },
  tasks: [{ title: { type: String, required: true }, assignee: str(), role: str(), done: { type: Boolean, default: false }, requirementId: str() }],
}, { timestamps: true, minimize: false });
projectSchema.index({ owner: 1, updatedAt: -1 });

const child = { owner: ref('User'), project: ref('Project') };

const requirementSchema = new Schema({
  ...child,
  title: { type: String, required: true, maxlength: 400 },
  description: str(),
  category: { type: String, enum: CATEGORIES, required: true },
  status: { type: String, enum: STATUSES, required: true },
  origin: { type: String, enum: ['extracted', 'manual'], default: 'extracted' },
  evidence: str(), sourceSentence: str(), reason: str(),
  confidence: { type: Number, min: 0, max: 1, default: 0 },
  priority: { type: String, enum: PRIORITIES, default: 'should' },
  responsible: { type: String, enum: RESPONSIBLE, default: 'unassigned' },
  pending: { type: Boolean, default: false },
}, { timestamps: true });

const riskSchema = new Schema({
  ...child,
  type: { type: String, enum: RISK_TYPES, required: true },
  severity: { type: String, enum: SEVERITIES, required: true },
  title: { type: String, required: true },
  reason: str(), impact: str(), clarification: str(),
  creepScore: { type: Number, default: null },
  signals: [String],
  resolved: { type: Boolean, default: false },
}, { timestamps: true });

const questionSchema = new Schema({
  ...child,
  priority: { type: String, enum: QUESTION_PRIORITIES, required: true },
  question: { type: String, required: true },
  why: str(), answer: str(),
}, { timestamps: true });

const criteriaSchema = new Schema({
  ...child,
  requirement: ref('Requirement'),
  text: { type: String, required: true, maxlength: 600 },
  status: { type: String, enum: ['suggested', 'approved', 'pending'], default: 'suggested' },
  source: { type: String, enum: ['generated', 'user'], default: 'generated' },
}, { timestamps: true });

const briefSchema = new Schema({
  owner: ref('User'),
  project: { ...ref('Project'), unique: true },
  sections: [{
    _id: false, key: String, title: String,
    status: { type: String, enum: ['draft', 'approved', 'pending'], default: 'draft' },
    edited: { type: Boolean, default: false },
    items: [{ _id: false, id: String, text: String, pending: Boolean }],
  }],
}, { timestamps: true });

const versionSchema = new Schema({
  ...child,
  number: { type: Number, required: true },
  summary: { type: String, required: true },
  editor: { id: Schema.Types.ObjectId, name: String },
  snapshot: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true, minimize: false });
versionSchema.index({ project: 1, number: 1 }, { unique: true });

const activitySchema = new Schema({
  owner: ref('User'),
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  projectName: str(),
  action: { type: String, required: true },
}, { timestamps: true });
activitySchema.index({ owner: 1, createdAt: -1 });

for (const s of [requirementSchema, riskSchema, questionSchema, criteriaSchema]) s.index({ project: 1, owner: 1 });

export const User = mongoose.model('User', userSchema);
export const Project = mongoose.model('Project', projectSchema);
export const Requirement = mongoose.model('Requirement', requirementSchema);
export const Risk = mongoose.model('Risk', riskSchema);
export const ClientQuestion = mongoose.model('ClientQuestion', questionSchema);
export const AcceptanceCriteria = mongoose.model('AcceptanceCriteria', criteriaSchema);
export const Brief = mongoose.model('Brief', briefSchema);
export const ProjectVersion = mongoose.model('ProjectVersion', versionSchema);
export const ActivityLog = mongoose.model('ActivityLog', activitySchema);
export type ProjectDoc = mongoose.HydratedDocument<InferSchemaType<typeof projectSchema>>;
