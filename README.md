# BriefReady

Turn vague client requests into execution-ready project briefs.

## Problem
"Build a modern website quickly." A request like this hides unclear words, missing pages, no deadline, no owners and no definition of done. Guessing fills the gaps and causes rework and scope creep.

## Solution
BriefReady sorts a request into **Confirmed** (stated, with a verified quote), **Unclear** (vague) and **Missing**, turns the gaps into client questions, and produces an editable, versioned brief a person approves.

The core rule: **no quote, no "Confirmed"**. Code checks every quote against the client's text and recorded answers.

## Features
- Accounts with bcrypt and revocable JWT sessions; every record is scoped to its owner
- Multi-stage LangGraph pipeline, Gemini structured output and function calling, Zod validation, retries
- Clearly labelled **demo mode** (deterministic rules, no AI call) when there is no key
- Evidence-linked requirements, ambiguity flags, client questions
- Readiness score (fixed formula), scope creep indicator with its signals
- Acceptance criteria (suggested until approved), dependency graph, change impact
- Brief editor with approvals, copy and PDF; version compare and restore
- Quality audit, MoSCoW priorities, task assignment, templates, search, activity log, dark/light themes

## Stack
React 19, TypeScript, Vite, Tailwind CSS 4, shadcn-style components on Radix, Framer Motion, React Router, Zustand, Axios, React Flow, Recharts · Node 22, Express 5, Mongoose, Zod, PDFKit · MongoDB · Gemini via `@google/genai`, LangGraph.js · Redis (optional) · Docker, GitHub Actions

## Architecture
```
React (Vercel) ──REST + JWT──> Express (Render) ──> MongoDB Atlas
                                   │   └──> Redis (optional AI cache)
                                   └──> LangGraph pipeline ──> Gemini  (or rule engine)
normalize → extract → verify evidence → ambiguity → missing → risks, questions, criteria → scope creep → quality gate
```
The brief is assembled by code from verified data, so the model cannot add claims to it directly.

**Readiness weights:** clarity 20, features 20, deadline 15, deliverables 15, responsibility 10, acceptance criteria 10, technical 10.
0-39 Not Ready · 40-59 Needs Clarification · 60-79 Almost Ready · 80-100 Execution Ready.

## Install and run
Needs Node 22+ and MongoDB (local or Atlas).
```bash
npm install
cp server/.env.example server/.env   # set MONGODB_URI and JWT_SECRET
npm run dev                          # API :5000, web :5173
```
Run one side only: `npm run dev -w server` (backend) or `npm run dev -w client` (frontend).

## Environment variables
| Name | Where | Notes |
|---|---|---|
| MONGODB_URI | server | Atlas or local connection string |
| JWT_SECRET | server | 32+ characters, required in production |
| CLIENT_ORIGIN | server | CORS allow list |
| GEMINI_API_KEY | server | Empty means demo mode |
| GEMINI_MODEL | server | Default `gemini-3.8-flash` |
| REDIS_URL | server | Optional |
| VITE_API_URL | client | API URL ending in `/api` for production |

## Test and build
```bash
npm run typecheck
npm test          # needs MongoDB; uses throwaway briefready_test_* databases
npm run build
```
`tests-e2e/smoke.py` is a Python Playwright browser run against `vite preview` (port 4173) and the API without a Gemini key.

## Docs
[API](docs/API.md) · [Deployment](docs/DEPLOYMENT.md)

## Screenshots
| | |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| ![Analysis](docs/screenshots/analysis.png) | ![Brief](docs/screenshots/brief-editor.png) |
| ![Dependencies](docs/screenshots/dependencies.png) | ![Risks](docs/screenshots/risks.png) |

## Limitations
- The Gemini path has been tested against a local stub only, not the live API.
- Demo mode is keyword rules; it is English-only and much shallower than a language model.
- A verified quote proves the words exist, not that the title interprets them correctly. Review before approving.
- Collaboration is task assignment by name; there are no shared team accounts.
- No email verification or password reset. The token is kept in localStorage.
- Analysis runs inside the request; there is no job queue.

## Future scope
Shared workspaces, job queue with live progress, document upload, multilingual input, deeper scope analysis.

## Team
| Member | Role |
|---|---|
| Gagan Singh Thakur | Full-stack and AI integration lead: architecture, APIs, AI workflows, integration |
| Ashish Anand | Frontend and UI/UX: dashboard, responsive interfaces, brief editor |
| Anshu Raj | Database, QA and product analysis: MongoDB design, API testing, validation |
