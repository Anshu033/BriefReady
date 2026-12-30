# API

Base path `/api`. All routes except health, register and login need `Authorization: Bearer <token>`.
Errors are `{ "error": "message" }`: 400 invalid input, 401 not signed in, 404 missing or not yours, 409 conflict, 422 evidence not found, 429 rate limited.

| Method | Path | Body / query | Purpose |
|---|---|---|---|
| GET | /health | | Database and AI mode |
| POST | /auth/register | name, email, password | Create account |
| POST | /auth/login | email, password | Sign in |
| GET / DELETE | /auth/me | (DELETE: password) | Current user / delete account |
| POST | /auth/logout | | Revoke all tokens for the user |
| PUT | /auth/profile | name, company, jobTitle | Profile |
| PUT | /auth/password | currentPassword, newPassword | Change password |
| GET | /dashboard | | Statistics and activity |
| GET | /templates | | Project templates |
| GET | /projects | q, status, type, sort | List and search |
| POST | /projects | name, type, rawInput | Create |
| GET / PUT / DELETE | /projects/:id | PUT: name, type, rawInput, graph, tasks | One project with all its data |
| POST | /projects/:id/graph | | Regenerate dependency graph |
| POST | /projects/:id/requirements | title, category, status, evidence... | Add requirement |
| PUT / DELETE | /requirements/:id | | Edit / delete |
| POST | /criteria | requirement, text | Add criterion |
| PUT / DELETE | /criteria/:id | text, status | Edit, approve, pend / delete |
| PUT | /questions/:id | answer | Record client answer |
| PUT | /risks/:id | resolved | Resolve or reopen |
| POST | /analysis | projectId | Run the full pipeline and save |
| POST | /analysis/requirements | projectId, or text and type | Read or preview requirements |
| POST | /analysis/risks, /questions, /readiness | projectId | Read risks, questions; recompute score |
| POST | /analysis/quality-audit | projectId | Audit report |
| POST | /analysis/change-impact | projectId, requirementId, newText | Impact analysis |
| POST | /analysis/change-impact/apply | same | Apply a client-approved change |
| GET | /briefs/:projectId | | Brief and plain text |
| PUT | /briefs/:id | sections, updatedAt | Save edits and approvals |
| POST | /briefs/:id/regenerate | | Rebuild (backs up first) |
| POST | /briefs/:id/export | | PDF |
| GET / POST | /versions/:projectId | POST: summary | List / save version |
| GET | /versions/detail/:id | | One snapshot |
| GET | /versions/compare | a, b | Differences |
| POST | /versions/:id/restore | | Restore (backs up first) |
