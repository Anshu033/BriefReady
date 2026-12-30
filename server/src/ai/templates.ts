import type { Category, ProjectType } from '../utils/constants.js';

export interface ChecklistItem { title: string; category: Category; pattern: RegExp; priority: 'critical' | 'important' | 'optional'; question: string; why: string }
const item = (title: string, category: Category, pattern: RegExp, priority: ChecklistItem['priority'], question: string, why: string): ChecklistItem => ({ title, category, pattern, priority, question, why });

const COMMON: ChecklistItem[] = [
  item('Delivery deadline', 'deadline', /\b(deadline|launch date|due date|by \d|before \d|within \d+ (day|week|month)|in \d+ (day|week|month)|\d+[- ](day|week|month)s?\b|(january|february|march|april|june|july|august|september|october|november|december)\b|\d{4}-\d{2}-\d{2})/i, 'critical', 'What is the expected launch date?', 'Without a date, effort, phasing and priorities cannot be planned.'),
  item('Budget range', 'budget', /(budget|[$€£₹]\s?\d|\b(rs\.?|inr|usd|eur)\s?\d|\d+\s?(lakh|usd|inr|dollars|rupees))/i, 'important', 'What budget range has been set aside?', 'Budget limits which features and quality level are realistic.'),
  item('Deliverables', 'deliverable', /\b(deliverables?|deliver|hand ?over|source code|documentation|apk|figma)\b/i, 'critical', 'What exactly must be handed over at the end?', 'Defines what "done" includes: code, designs, deployment, documentation.'),
  item('Team responsibilities', 'responsibility', /\b(we will (provide|supply|handle)|client (will|to)|developer (will|to)|team will|responsible for|our team)\b/i, 'important', 'Who provides content, accounts, assets and approvals?', 'Unassigned work causes delays and disputes.'),
  item('Acceptance criteria', 'acceptance', /\b(acceptance|accepted when|done when|success criteria|sign[- ]off)\b/i, 'important', 'How will you decide the work is complete and correct?', 'Without testable criteria, completion is a matter of opinion.'),
  item('Target users', 'objective', /\b(users?|customers?|audience|visitors?|students|patients|admins?|clients? can)\b/i, 'important', 'Who will use this, and what are they trying to do?', 'The audience drives design and feature choices.'),
  item('Business objective', 'objective', /\b(goal|objective|so that|in order to|to (increase|improve|reduce|sell|generate|automate|showcase))\b/i, 'important', 'What business outcome should this project achieve?', 'Objectives let you prioritise and reject unrelated scope.'),
];

const BY_TYPE: Record<ProjectType, ChecklistItem[]> = {
  website: [
    item('List of pages', 'page', /\b(pages?|home ?page|about|contact|blog|gallery|portfolio)\b/i, 'critical', 'Which pages does the site need?', 'Page count is the main driver of website effort.'),
    item('Core site features', 'feature', /\b(form|search|login|register|booking|payment|newsletter|chat|cms|admin|cart|gallery|blog)\b/i, 'critical', 'What must visitors be able to do on the site?', 'Features determine whether this is a static site or an application.'),
    item('Content and branding assets', 'responsibility', /\b(content|copy|text|images?|photos?|logo|brand)\b/i, 'important', 'Who will supply the text, images and logo?', 'Missing content is a common cause of late websites.'),
  ],
  mobile: [
    item('Target platforms', 'non-functional', /\b(android|ios|iphone|cross[- ]platform|flutter|react native)\b/i, 'critical', 'Android, iOS or both, and which minimum versions?', 'Platforms change the technology, testing and cost.'),
    item('Core app features', 'feature', /\b(login|register|profile|notification|payment|chat|map|camera|offline|booking)\b/i, 'critical', 'What are the must-have screens and actions?', 'Defines the first release.'),
    item('Store publishing', 'deliverable', /\b(play store|app store|publish)\b/i, 'optional', 'Is publishing to the app stores included?', 'Publishing needs accounts, review time and store assets.'),
  ],
  ecommerce: [
    item('Product catalogue', 'feature', /\b(products?|catalog(ue)?|inventory|categor)/i, 'critical', 'How many products and categories, and who manages them?', 'Catalogue size affects search, admin tools and data entry.'),
    item('Payment method', 'integration', /\b(payments?|razorpay|stripe|paypal|upi|cash on delivery|checkout)\b/i, 'critical', 'Which payment methods and gateway are required?', 'Gateways need merchant accounts and compliance work.'),
    item('Shipping and returns', 'functional', /\b(shipping|delivery partner|returns?|refunds?|logistics)\b/i, 'important', 'How are shipping, returns and refunds handled?', 'These flows are often forgotten and costly to add late.'),
  ],
  'ai-ml': [
    item('Data source', 'responsibility', /\b(data ?set|training data|data source|records|corpus)\b/i, 'critical', 'What data is available, who owns it and how much is there?', 'Without suitable data the model cannot be built or judged.'),
    item('Success metric', 'acceptance', /\b(accuracy|precision|recall|f1|error rate|metric)\b/i, 'critical', 'What measurable performance counts as success?', 'AI work has no natural end without a target metric.'),
    item('Model output and use', 'feature', /\b(predict|classif|recommend|detect|generate|summari[sz]|chatbot|forecast)/i, 'critical', 'What input does the model take and what output is expected?', 'Defines the problem being solved.'),
  ],
  saas: [
    item('User roles and permissions', 'functional', /\b(roles?|permissions?|admin|owner|member)\b/i, 'critical', 'Which user roles exist and what can each do?', 'Roles shape the data model and every screen.'),
    item('Subscription and billing', 'integration', /\b(subscription|billing|pricing|plans?|stripe|razorpay)\b/i, 'important', 'Is paid subscription billing needed in the first release?', 'Billing is a significant workstream.'),
    item('Core workflows', 'feature', /\b(dashboard|manage|create|report|track|workflow)\b/i, 'critical', 'What are the main tasks a customer completes?', 'Defines the product value.'),
  ],
  api: [
    item('Endpoints and resources', 'feature', /\b(endpoints?|resources?|crud|rest|graphql|webhooks?)\b/i, 'critical', 'Which resources and operations must the API expose?', 'This is the scope of an API project.'),
    item('API authentication', 'non-functional', /\b(api key|oauth|jwt|auth(entication)?|token)\b/i, 'critical', 'How will API consumers authenticate?', 'Security design affects every endpoint.'),
    item('Load and rate limits', 'non-functional', /\b(rate limit|requests per|throughput|latency|concurrent)/i, 'important', 'What request volume and response time are expected?', 'Determines architecture and hosting.'),
  ],
};

export const checklistFor = (type: ProjectType) => [...BY_TYPE[type], ...COMMON];

export const TEMPLATES = [
  { type: 'website', name: 'Website Development', sample: 'We need a website for our bakery with a Home page, About page and Contact form. Visitors should be able to view our menu. We will provide the logo and photos. It should look modern and be ready quickly.' },
  { type: 'mobile', name: 'Mobile Application', sample: 'Build an Android app where users can register using email and book fitness classes. Users should receive a notification before each class. Launch within 8 weeks. The app must be fast and user-friendly.' },
  { type: 'ecommerce', name: 'E-commerce', sample: 'We want an online store for handmade products. Customers can browse the product catalogue, add items to a cart and pay with Razorpay. Budget is ₹1,50,000. The site should be secure and professional.' },
  { type: 'ai-ml', name: 'AI / ML Project', sample: 'Create a model that classifies customer support emails by topic. We have a dataset of 20000 labelled emails. Accuracy should be good and the system should be scalable.' },
  { type: 'saas', name: 'SaaS Application', sample: 'Build a SaaS platform where teams can create tasks and track progress on a dashboard. Add advanced user management. Users should be able to register. We need subscription billing later.' },
  { type: 'api', name: 'API Development', sample: 'We need a REST API for our inventory system with CRUD endpoints for products and orders. Use JWT authentication. Deliver the source code and documentation by 15 March.' },
].map((t) => ({ ...t, checklist: checklistFor(t.type as ProjectType).map((c) => c.title) }));
