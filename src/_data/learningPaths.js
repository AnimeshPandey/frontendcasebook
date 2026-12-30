/* Reading paths across cases, guides and book chapters. Each item's title is
 * read from its source, and a missing or scheduled page fails the build. */
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const manifest = require('./manifest.json');
const chapters = require('./fdm/chapters.json');

const guide = (ref) => {
  const file = path.join(__dirname, '..', 'guides', `${ref}.md`);
  return { url: `/guides/${ref}/`, title: matter(fs.readFileSync(file, 'utf8')).data.title, kind: 'Guide' };
};
const caseItem = (slug) => {
  const c = manifest.cases.find((x) => x.slug === slug && x.status === 'live');
  if (!c) throw new Error(`learning path: case ${slug} is not live`);
  return { url: `/${slug}/`, title: c.title, kind: 'Case', slug };
};
const chapter = (num) => {
  const c = chapters.find((x) => Number(x.num) === num);
  if (!c) throw new Error(`learning path: no book chapter ${num}`);
  return { url: `/book/${c.slug}/`, title: c.title, kind: 'Book' };
};
const page = (url, title) => ({ url, title, kind: 'Page' });
const resolve = (item) => {
  if (typeof item !== 'string') return item;
  const [kind, ref] = item.split(':');
  return kind === 'guide' ? guide(ref) : kind === 'case' ? caseItem(ref) : chapter(Number(ref));
};

// Served at /tracks/<id>/, so an id must not be the name of a track.
const PATHS = [
  {
    id: 'interview',
    title: 'Frontend interview in two weeks',
    description: 'A two week route to a frontend interview: the language, component design, system design, debugging, code review and the behavioural round.',
    intro: 'For someone with a date in the calendar. Read a step a day or two, say your answer aloud before opening the strong one, and keep the planner open beside it.',
    steps: [
      { title: 'Set the plan', why: 'Know what each day is for before you start.', items: [page('/interview/two-weeks/', 'The two week planner'), page('/interview/', 'Design rounds with worked answers')] },
      { title: 'The language', why: 'Most rounds start here, and follow ups go deep.', items: ['guide:frontend/the-event-loop-and-rendering', 'guide:frontend/this-prototypes-and-classes', 'guide:frontend/typescript-generics-and-inference', 'guide:frontend/cancelling-async-work', 'case:fetch-race-abort', 'case:key-prop-identity'] },
      { title: 'Design a component', why: 'The keyboard and error states are where answers differ.', items: ['guide:frontend/design-a-combobox', 'guide:frontend/design-a-modal-dialog', 'guide:frontend/design-a-data-table', 'guide:frontend/design-a-file-upload', 'guide:frontend/autocomplete-round'] },
      { title: 'Design a system', why: 'Practise saying what you would measure and what you would leave out.', items: ['guide:frontend/the-frontend-design-round', 'guide:frontend/design-an-infinite-feed', 'guide:frontend/performance-round', 'guide:frontend/server-state-and-client-state'] },
      { title: 'Debug and review', why: 'Think aloud: reproduce, narrow down, then fix.', items: ['guide:frontend/debugging-round', 'guide:frontend/code-review-round', page('/challenges/', 'Machine coding challenges')] },
      { title: 'The people round', why: 'Prepare four true stories and practise them.', items: ['guide:frontend/the-behavioural-round'] },
    ],
  },
  {
    id: 'senior-to-staff',
    title: 'Senior to staff',
    description: 'Reading for the step from senior to staff: decisions that outlive a sprint, safe releases, system design and running what you build.',
    intro: 'The difference is less about knowing more APIs and more about choosing for a team and a year. Take one step a week and write down one decision from your own work beside each.',
    steps: [
      { title: 'Decide and write it down', why: 'A staff engineer is often judged by what others can do with the document.', items: ['guide:frontend/design-docs-and-decisions', 'guide:frontend/estimating-work', 'chapter:84', 'chapter:85'] },
      { title: 'Change a system that is running', why: 'Most large work is a migration.', items: ['guide:frontend/migrating-without-a-big-bang', 'guide:frontend/releasing-safely', 'guide:backend/deployment-strategies', 'chapter:67'] },
      { title: 'Own what happens after release', why: 'You need a number that says whether users are fine.', items: ['guide:frontend/alerts-and-error-budgets', 'guide:backend/slos-and-error-budgets', 'guide:backend/incidents', 'guide:frontend/production-debugging'] },
      { title: 'Design larger systems', why: 'Capacity, failure and cost, said out loud with numbers.', items: ['guide:system-design/capacity-estimates', 'guide:system-design/rate-limiter', 'guide:system-design/news-feed', 'guide:system-design/collaborative-editing'] },
      { title: 'Shape the codebase', why: 'Boundaries and dependencies decide how fast others can work.', items: ['guide:frontend/micro-frontends-and-when-not', 'guide:frontend/dependencies-you-did-not-write', 'guide:frontend/deciding-browser-support', 'chapter:66', 'chapter:86'] },
    ],
  },
  {
    id: 'backend-interview',
    title: 'Backend interview',
    description: 'The route from frontend to a backend interview: Node, APIs, permissions, the database, background work, system design, coding rounds and running a service.',
    intro: 'For a frontend engineer with a backend round ahead. Each step starts from what you already do in the browser. Read a step, then answer its questions before you move on.',
    steps: [
      { title: 'The server you already half know', why: 'Node is where a frontend engineer starts. Learn what changes when it serves many people at once.', items: ['guide:backend/node-event-loop', 'guide:backend/node-streams-backpressure', 'guide:backend/node-workers-and-memory', 'guide:backend/node-graceful-shutdown', 'guide:backend/connection-pools'] },
      { title: 'APIs that survive retries', why: 'You have called APIs for years. Now you decide what a second identical request does.', items: ['guide:backend/api-design', 'guide:backend/pagination', 'guide:backend/idempotency-keys', 'guide:backend/api-versioning-and-contracts', 'guide:backend/http-caching'] },
      { title: 'Who is asking, and what may they see', why: 'Most serious backend bugs are permission bugs.', items: ['guide:backend/sessions-and-cookies', 'guide:backend/oauth-and-oidc', 'guide:backend/authorization-and-multi-tenancy', 'guide:backend/api-security-risks', 'guide:backend/server-validation'] },
      { title: 'The database', why: 'Rounds go deepest here: the plan, the lock and the migration.', items: ['guide:backend/schema-design', 'guide:backend/indexes-and-query-plans', 'guide:backend/transactions-and-isolation', 'guide:backend/migrations-without-downtime', 'guide:backend/replication-and-consistency', 'guide:coding/sql-round'] },
      { title: 'Work that happens later', why: 'Queues, retries and the message that arrives twice.', items: ['guide:backend/queues-and-delivery', 'guide:backend/webhooks-and-outbox', 'guide:backend/timeouts-retries-and-breakers', 'guide:backend/sagas', 'guide:backend/locks-and-fencing'] },
      { title: 'Design a service', why: 'Say the numbers first, then what breaks at ten times them.', items: ['guide:system-design/capacity-estimates', 'guide:system-design/url-shortener', 'guide:system-design/rate-limiter', 'guide:system-design/job-scheduler', 'guide:system-design/payment-system'] },
      { title: 'Write it under a clock', why: 'The coding round is rarely a puzzle: limits, retries and messy input.', items: ['guide:coding/concurrency-limit', 'guide:coding/retry-with-backoff', 'guide:coding/stream-parser-round', 'guide:coding/messy-data', 'guide:coding/lru-cache'] },
      { title: 'Run it', why: 'A senior answer says how you would know it is broken.', items: ['guide:backend/logs-metrics-traces', 'guide:backend/slos-and-error-budgets', 'guide:backend/incidents', 'guide:backend/deployment-strategies', 'guide:backend/containers-and-health-checks'] },
      { title: 'Practise out loud', why: 'Reading an answer is not the same as giving one.', items: [page('/interview/questions/?role=backend', 'Answer the questions one at a time'), page('/machine-coding/', 'Coding rounds where the server misbehaves')] },
    ],
  },
  {
    id: 'forward-deployed',
    title: 'Forward deployed engineer',
    description: 'The route to forward deployed work: the role and its interviews, work at a customer, APIs and data, and enough AI to ship a pilot.',
    intro: 'This work joins building with customers. Read the role first, then the field work, then close your gaps in APIs, data and AI.',
    steps: [
      { title: 'The role and its rounds', why: 'Know what you are being hired to do.', items: ['guide:fde/the-role-and-the-interview-loop', 'guide:fde/decomposition-round', 'guide:fde/case-round', 'guide:fde/role-play-round'] },
      { title: 'Start with the customer', why: 'A wrong problem solved well is still wrong.', items: ['guide:fde/discovery-and-scoping', 'guide:fde/prototype-in-days', 'guide:fde/demos-and-explaining', 'guide:fde/getting-access-safely'] },
      { title: 'Connect their systems', why: 'Most of the time goes into data, identity and networks.', items: ['guide:fde/connecting-customer-systems', 'guide:fde/profiling-customer-data', 'guide:fde/data-migration', 'guide:fde/customer-networks', 'guide:backend/sso-saml-and-scim'] },
      { title: 'APIs and data', why: 'The questions that decide whether an integration holds.', items: ['guide:backend/api-design', 'guide:backend/authorization-and-multi-tenancy', 'guide:backend/schema-design', 'guide:coding/sql-round', 'guide:coding/messy-data'] },
      { title: 'From pilot to production', why: 'A pilot counts when someone else can run it.', items: ['guide:fde/evals-with-the-customer', 'guide:fde/proving-a-pilot-worked', 'guide:fde/pilot-to-production', 'guide:fde/handover'] },
      { title: 'Practise out loud', why: 'Reading an answer is not the same as giving one.', items: [page('/interview/questions/?role=fde', 'Answer the questions one at a time')] },
    ],
  },
  {
    id: 'ai-engineer',
    title: 'AI engineer',
    description: 'The route into building AI features: how models behave, tools and retrieval, measuring quality, safety, and running agents.',
    intro: 'For a web developer moving into AI features. Each step builds on the one before. Run the practice script in a guide before you move on.',
    steps: [
      { title: 'One request, end to end', why: 'See the whole feature before its parts.', items: [page('/agents/', 'The agent path'), 'guide:ai/tokens-and-context', 'guide:ai/choosing-a-model', 'guide:ai/structured-output'] },
      { title: 'Tools and retrieval', why: 'This is how a model reaches your data and does things.', items: ['guide:ai/tool-use', 'guide:ai/designing-tools', 'guide:ai/rag-pipeline', 'guide:ai/chunking-documents', 'guide:ai/hybrid-search-and-reranking'] },
      { title: 'Know whether it works', why: 'Without an eval, every change is a guess.', items: ['guide:ai/evals', 'guide:ai/online-evals-and-feedback', 'guide:ai/changing-models-safely'] },
      { title: 'Keep it safe', why: 'Text from outside can steer a model.', items: ['guide:ai/prompt-injection', 'guide:ai/output-guardrails', 'guide:ai/human-approval', 'guide:ai/permission-aware-retrieval'] },
      { title: 'Run agents in production', why: 'Loops need limits, records and a price.', items: ['guide:ai/agent-loop-limits', 'guide:ai/durable-agent-runs', 'guide:ai/tracing-agent-runs', 'guide:ai/latency-and-cost', 'guide:ai/agent-design-round'] },
      { title: 'Practise out loud', why: 'Reading an answer is not the same as giving one.', items: [page('/interview/questions/?role=ai', 'Answer the questions one at a time')] },
    ],
  },
];

module.exports = PATHS.map((p) => ({
  ...p,
  steps: p.steps.map((s) => ({ ...s, items: s.items.map(resolve) })),
}));
