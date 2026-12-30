import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/auth.js';
import * as p from '../controllers/projects.js';
import * as a from '../controllers/analysis.js';
import * as b from '../controllers/briefs.js';
import { requireAuth } from '../middleware/index.js';
import { TEMPLATES } from '../ai/templates.js';
import { env } from '../utils/env.js';

const limit = (max: number, windowMs: number) => rateLimit({ windowMs, limit: max, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please wait a moment' } });

export function routes() {
  const r = Router();
  const authLimit = limit(env.authRateLimit, 15 * 60_000);
  r.post('/auth/register', authLimit, auth.register);
  r.post('/auth/login', authLimit, auth.login);

  r.use(requireAuth);
  r.get('/auth/me', auth.me);
  r.post('/auth/logout', auth.logout);
  r.put('/auth/profile', auth.updateProfile);
  r.put('/auth/password', authLimit, auth.changePassword);
  r.delete('/auth/me', authLimit, auth.deleteAccount);

  r.get('/templates', (_req, res) => void res.json({ templates: TEMPLATES }));
  r.get('/dashboard', p.stats);
  r.get('/projects', p.list);
  r.post('/projects', p.create);
  r.get('/projects/:id', p.get);
  r.put('/projects/:id', p.update);
  r.delete('/projects/:id', p.remove);
  r.post('/projects/:id/graph', p.regenerateGraph);
  r.post('/projects/:id/requirements', p.addRequirement);
  r.put('/requirements/:id', p.updateRequirement);
  r.delete('/requirements/:id', p.removeRequirement);
  r.post('/criteria', p.addCriterion);
  r.put('/criteria/:id', p.updateCriterion);
  r.delete('/criteria/:id', p.removeCriterion);
  r.put('/questions/:id', p.answerQuestion);
  r.put('/risks/:id', p.updateRisk);

  const aiLimit = limit(60, 10 * 60_000);
  r.post('/analysis', aiLimit, a.run);
  r.post('/analysis/requirements', aiLimit, a.requirements);
  r.post('/analysis/risks', a.risks);
  r.post('/analysis/questions', a.questions);
  r.post('/analysis/readiness', a.readiness);
  r.post('/analysis/quality-audit', aiLimit, a.qualityAudit);
  r.post('/analysis/change-impact', aiLimit, a.changeImpact);
  r.post('/analysis/change-impact/apply', a.applyChange);

  r.get('/briefs/:projectId', b.get);
  r.put('/briefs/:id', b.update);
  r.post('/briefs/:id/regenerate', b.regenerate);
  r.post('/briefs/:id/export', b.exportPdf);

  r.get('/versions/compare', b.compare);
  r.get('/versions/detail/:id', b.getVersion);
  r.get('/versions/:projectId', b.listVersions);
  r.post('/versions/:projectId', b.saveVersion);
  r.post('/versions/:id/restore', b.restore);
  return r;
}
