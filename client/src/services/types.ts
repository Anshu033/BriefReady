export interface User { id: string; name: string; email: string; company: string; jobTitle: string; createdAt: string }
export interface Requirement { _id: string; title: string; description: string; category: string; status: 'confirmed' | 'unclear' | 'missing'; origin: string; evidence: string; sourceSentence: string; reason: string; confidence: number; priority: 'must' | 'should' | 'could' | 'wont'; responsible: 'client' | 'developer' | 'unassigned'; pending: boolean }
export interface Risk { _id: string; type: string; severity: 'critical' | 'high' | 'medium' | 'low'; title: string; reason: string; impact: string; clarification: string; creepScore: number | null; signals: string[]; resolved: boolean }
export interface Question { _id: string; priority: 'critical' | 'important' | 'optional'; question: string; why: string; answer: string }
export interface Criterion { _id: string; requirement: string; text: string; status: 'suggested' | 'approved' | 'pending'; source: string }
export interface GraphNode { id: string; label: string; kind: string; blocked: boolean; requirementId?: string; x: number; y: number }
export interface GraphEdge { id: string; source: string; target: string; category: 'functional' | 'data' | 'external' | 'client' }
export interface Task { _id?: string; title: string; assignee: string; role: string; done: boolean; requirementId: string }
export interface Readiness { score: number; label: string; categories: { key: string; label: string; weight: number; points: number; percent: number; note: string }[]; missing: string[]; actions: string[] }
export interface Impact { requirementId: string; before: string; after: string; mode: string; summary: string; areas: { area: string; affected: boolean; detail: string }[]; newDependencies: string[]; risks: string[]; actions: string[]; verifiedFacts: { dependents: string[]; currentStatus: string; evidence: string }; at: string }
export interface Project {
  _id: string; name: string; type: string; rawInput: string; status: string; updatedAt: string;
  clarifications: { question: string; answer: string }[];
  readiness: Readiness | null;
  estimate: { complexity: string; phases: { name: string; effortDays: number; tasks: string[] }[]; roles: string[] } | null;
  analysis: { mode: 'demo' | 'gemini' | 'fallback'; model: string | null; partialFallback: boolean; stages: string[]; warnings: string[]; at: string } | null;
  audit: { issues: { type: string; severity: Risk['severity']; issue: string; explanation: string; suggestion: string; source: string }[]; mode: string; warning: string; at: string } | null;
  impacts: Impact[];
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  tasks: Task[];
}
export interface ProjectData { project: Project; requirements: Requirement[]; risks: Risk[]; questions: Question[]; criteria: Criterion[]; activity: { _id: string; action: string; createdAt: string }[] }
export interface Brief { _id: string; updatedAt: string; sections: { key: string; title: string; status: 'draft' | 'approved' | 'pending'; edited: boolean; items: { id: string; text: string; pending: boolean }[] }[] }
