import type { ProviderResult, RawProviderRoadmap } from '../types.js';
import type { AIProvider, GenerateRoadmapParams } from './types.js';

export type MockHandler = (params: GenerateRoadmapParams) => Promise<ProviderResult>;

function defaultMockRoadmap(idea: string): RawProviderRoadmap {
  const isCampusLostAndFound = /lost[- ]and[- ]found/i.test(idea) && /campus/i.test(idea);

  if (isCampusLostAndFound) {
    return {
      refusalReason: null,
      title: 'Campus lost and found',
      plans: [
        {
          name: 'Moderated low-code intake',
          summary: 'Launch quickly using a shared form and moderated review sheet.',
          tradeoff: 'Moderators must review submissions and handle matches manually.',
          difficulty: 'beginner',
          costSummary: 'Free with existing Google accounts within Drive quotas; custom domain or extra storage costs extra.',
          stages: [
            {
              title: 'Design private intake form',
              action: 'Create a form capturing item category, date, and approximate building without exposing private details.',
              why: 'Consistent fields make manual matching faster and protect finder privacy.',
              doneWhen: 'A test student submits a found-item report and it appears in the sheet.',
              toolNames: ['Google Forms'],
            },
            {
              title: 'Set up moderator review sheet',
              action: 'Add status columns for pending, approved, and claimed items with a unique reference code.',
              why: 'Staff need a single source of truth to avoid duplicate handovers.',
              doneWhen: 'Two moderators can filter open items by reference code.',
              toolNames: ['Google Sheets'],
            },
            {
              title: 'Verify claims at pickup',
              action: 'Require claimants to name one unpublicized detail before marking the record closed.',
              why: 'Private verification prevents mistaken or fraudulent pickups.',
              doneWhen: 'A test claim is verified and marked closed in the log.',
              toolNames: ['Local spreadsheet'],
            },
          ],
        },
        {
          name: 'Custom searchable web app',
          summary: 'Let students browse redacted public listings and submit claim requests online.',
          tradeoff: 'Requires building, hosting, and maintaining a web backend and database.',
          difficulty: 'intermediate',
          costSummary: 'Local development is free; public hosting and database services rely on limited free tiers or paid plans.',
          stages: [
            {
              title: 'Model items and claims',
              action: 'Define database tables for redacted public item summaries and private claim evidence.',
              why: 'Separating public and private fields keeps identifying details hidden.',
              doneWhen: 'Sample items and claims save and query cleanly in local tests.',
              toolNames: ['SQLite', 'Node.js'],
            },
            {
              title: 'Build search and filter UI',
              action: 'Create a responsive page to filter open listings by category, building, and date range.',
              why: 'Fast filtering helps students spot likely matches without scrolling long lists.',
              doneWhen: 'Searching by category and date returns only matching open items.',
              toolNames: ['React'],
            },
            {
              title: 'Add moderator approval flow',
              action: 'Hold new submissions in a queue until a moderator approves them for public display.',
              why: 'Moderation blocks spam and accidental personal data leaks.',
              doneWhen: 'An unapproved item stays hidden from public search until approved.',
              toolNames: ['Node.js'],
            },
            {
              title: 'Deploy and test expiry',
              action: 'Host the app and archive listings automatically after 30 days or pickup.',
              why: 'Expiring old posts keeps search results relevant.',
              doneWhen: 'An expired test listing no longer appears in public search results.',
              toolNames: ['Render'],
            },
          ],
        },
        {
          name: 'Campus-only accounts app',
          summary: 'Restrict posting and claiming to verified campus accounts for higher trust.',
          tradeoff: 'Higher setup complexity and dependency on campus identity approval or auth quotas.',
          difficulty: 'advanced',
          costSummary: 'Local coding is free; managed auth and hosted databases have monthly user limits or paid tiers.',
          stages: [
            {
              title: 'Integrate campus sign-in',
              action: 'Configure authentication restricted to verified campus email domains.',
              why: 'Account verification deters spam and links claims to real students.',
              doneWhen: 'A campus email signs in while a non-campus email is rejected.',
              toolNames: ['Auth0', 'Supabase'],
            },
            {
              title: 'Build private match inbox',
              action: 'Allow finders and owners to exchange claim verification messages without exposing personal emails.',
              why: 'In-app messaging protects contact privacy during coordination.',
              doneWhen: 'Two test users exchange a claim message and see status updates.',
              toolNames: ['React', 'Supabase'],
            },
            {
              title: 'Audit handover and logs',
              action: 'Record pickup confirmation timestamps and purge expired personal claim notes.',
              why: 'Data retention limits reduce privacy risk for student records.',
              doneWhen: 'A completed handover closes the listing and clears temporary claim notes.',
              toolNames: ['PostgreSQL'],
            },
          ],
        },
      ],
    };
  }

  return {
    refusalReason: null,
    title: 'Student project roadmap',
    clarifyingQuestions: [
      {
        question: 'Which coding environment are you using?',
        options: ['Antigravity', 'Codex', 'VS Code / Local'],
      },
      {
        question: 'What is your budget preference for tools?',
        options: ['100% Free & Open Source only', 'Free tier cloud hosting is fine'],
      },
    ],
    plans: [
      {
        name: 'No-code prototype',
        summary: 'Validate the core workflow quickly with existing forms and spreadsheets.',
        tradeoff: 'Manual updates required and limited customization.',
        difficulty: 'beginner',
        costSummary: 'Free local tools or free personal accounts; scaling beyond quotas may require paid plans.',
        stages: [
          {
            title: 'Define core inputs',
            action: 'List the minimum fields needed to complete the main user task.',
            why: 'Keeping scope small speeds up initial testing.',
            doneWhen: 'A peer completes the form with sample data in under two minutes.',
            toolNames: ['Google Forms'],
            checklist: ['List 4-6 essential fields', 'Create form and test submission'],
          },
          {
            title: 'Track entries in sheet',
            action: 'Organize incoming submissions with status labels and review notes.',
            why: 'A structured log prevents lost requests.',
            doneWhen: 'Five test entries are filtered by status without errors.',
            toolNames: ['Google Sheets'],
            checklist: ['Add status dropdown column', 'Create open/closed filter views'],
          },
          {
            title: 'Run pilot feedback',
            action: 'Test the end-to-end flow with three classmates and record friction points.',
            why: 'Early feedback catches confusing steps before coding.',
            doneWhen: 'Three pilot runs finish and top two bottlenecks are documented.',
            toolNames: [],
            checklist: ['Run 3 live walkthroughs', 'Document top 2 improvements'],
          },
        ],
      },
      {
        name: 'Lightweight web app',
        summary: 'Build a focused custom interface backed by a local or hosted database.',
        tradeoff: 'Requires coding, testing, and managing deployment configuration.',
        difficulty: 'intermediate',
        costSummary: 'Local development is free; public hosting depends on free-tier limits or paid plans.',
        stages: [
          {
            title: 'Choose dev platform & setup',
            action: 'Initialize your workspace using your preferred AI coding assistant or local editor.',
            why: 'A clean starting setup prevents dependency and tooling friction later.',
            doneWhen: 'Local dev server starts and renders a starter page without errors.',
            toolNames: ['Vite', 'Node.js', 'TypeScript'],
            ideOptions: [
              {
                name: 'Antigravity',
                bestFor: 'Full-stack agentic planning, editing, and browser verification',
                setupSteps: ['Open project folder in Antigravity', 'Run npm create vite@latest', 'Verify dev server in preview'],
              },
              {
                name: 'Codex',
                bestFor: 'Fast CLI-driven code generation and automated tests',
                setupSteps: ['Initialize git repo', 'Scaffold Vite + Express workspace', 'Run test watcher'],
              },
              {
                name: 'VS Code / Local',
                bestFor: 'Hands-on manual coding with extensions',
                setupSteps: ['Install Node.js LTS and VS Code', 'Run npm create vite@latest', 'Start npm run dev'],
              },
            ],
            checklist: ['Install Node.js 22+', 'Initialize Git repository', 'Start local dev server'],
          },
          {
            title: 'Design frontend UI & colors',
            action: 'Select a cohesive color palette, typography, and responsive layout before coding components.',
            why: 'Consistent design tokens make the interface readable and polished.',
            doneWhen: 'All core views render cleanly on mobile and desktop with readable contrast.',
            toolNames: ['React', 'Tailwind CSS'],
            designPalettes: [
              {
                name: 'Crisp Studio Light',
                rationale: 'High readability for student portfolios and dashboards.',
                fontPair: 'Plus Jakarta Sans + Inter',
                colors: { background: '#F8FAFC', surface: '#FFFFFF', primary: '#1E293B', accent: '#2563EB', text: '#0F172A' },
              },
              {
                name: 'Warm Paper Editorial',
                rationale: 'Inviting notebook-inspired contrast with warm highlights.',
                fontPair: 'Fraunces + Source Sans 3',
                colors: { background: '#FAF6EF', surface: '#FFFDF7', primary: '#172443', accent: '#D97706', text: '#1E293B' },
              },
            ],
            checklist: ['Pick a color palette', 'Configure CSS variables', 'Build responsive layout'],
          },
          {
            title: 'Build backend & credentials',
            action: 'Create API endpoints, connect SQLite or Postgres, and store secrets in .env.',
            why: 'Keeping credentials server-side protects user data and API keys.',
            doneWhen: 'Create and read operations pass against a local database.',
            toolNames: ['Express', 'SQLite'],
            credentials: [
              {
                envVar: 'DATABASE_URL',
                provider: 'SQLite / PostgreSQL',
                howToGet: 'Use file:./dev.db locally or copy connection string from Supabase/Neon dashboard.',
                required: true,
              },
              {
                envVar: 'ADMIN_SECRET',
                provider: 'Local App Auth',
                howToGet: 'Generate a random 32-byte hex string locally and add it to .env.',
                required: true,
              },
            ],
            checklist: ['Create .env and add to .gitignore', 'Build REST endpoints', 'Verify CRUD tests'],
          },
        ],
      },
      {
        name: 'Automated multi-user service',
        summary: 'Support authenticated users, automated notifications, and persistent cloud storage.',
        tradeoff: 'More moving parts, auth setup, and ongoing hosting maintenance.',
        difficulty: 'advanced',
        costSummary: 'Local coding is free; hosted auth, database, and compute have free-tier caps or paid pricing.',
        stages: [
          {
            title: 'Configure user accounts',
            action: 'Add sign-in and role checks to separate regular users from moderators.',
            why: 'Role boundaries protect sensitive actions and data.',
            doneWhen: 'Unauthorized requests are blocked while signed-in users succeed.',
            toolNames: ['Auth0'],
            credentials: [
              {
                envVar: 'AUTH0_CLIENT_ID',
                provider: 'Auth0',
                howToGet: 'Create a free Auth0 Application in the Auth0 Dashboard and copy Client ID.',
                required: true,
              },
            ],
            checklist: ['Create Auth0 tenant', 'Configure callback URLs', 'Test role guard'],
          },
          {
            title: 'Connect cloud database',
            action: 'Migrate schema to a managed database with row-level access rules.',
            why: 'Persistent shared storage supports concurrent users.',
            doneWhen: 'Two separate test accounts read and write only their permitted records.',
            toolNames: ['Supabase', 'PostgreSQL'],
            checklist: ['Create Supabase project', 'Enable Row Level Security', 'Run migration'],
          },
          {
            title: 'Deploy and monitor',
            action: 'Publish the service with health checks, error logging, and rate limits.',
            why: 'Monitoring catches outages and quota spikes early.',
            doneWhen: 'Health endpoint returns 200 and rate-limit tests trigger 429 as expected.',
            toolNames: ['Vercel', 'Git & GitHub'],
            checklist: ['Add env vars in Vercel', 'Deploy production build', 'Verify /healthz'],
          },
        ],
      },
    ],
  };
}

export class MockProvider implements AIProvider {
  readonly name = 'mock';
  private readonly handler: MockHandler;

  constructor(handler?: MockHandler) {
    this.handler =
      handler ??
      (async (params) => ({
        raw: defaultMockRoadmap(params.idea),
        usage: { promptTokens: 120, outputTokens: 450, totalTokens: 570 },
      }));
  }

  isConfigured(): boolean {
    return true;
  }

  async generateRoadmap(params: GenerateRoadmapParams): Promise<ProviderResult> {
    if (params.signal.aborted) {
      throw new Error('Aborted');
    }
    return this.handler(params);
  }
}
