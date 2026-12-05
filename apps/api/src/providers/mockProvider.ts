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
          },
          {
            title: 'Track entries in sheet',
            action: 'Organize incoming submissions with status labels and review notes.',
            why: 'A structured log prevents lost requests.',
            doneWhen: 'Five test entries are filtered by status without errors.',
            toolNames: ['Google Sheets'],
          },
          {
            title: 'Run pilot feedback',
            action: 'Test the end-to-end flow with three classmates and record friction points.',
            why: 'Early feedback catches confusing steps before coding.',
            doneWhen: 'Three pilot runs finish and top two bottlenecks are documented.',
            toolNames: [],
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
            title: 'Model core data',
            action: 'Create a minimal schema for primary records and status transitions.',
            why: 'Clear data boundaries simplify API and UI logic.',
            doneWhen: 'Create and read operations pass against a local database.',
            toolNames: ['SQLite', 'Node.js'],
          },
          {
            title: 'Build interactive UI',
            action: 'Implement the main submission and review views with clear validation messages.',
            why: 'Immediate feedback helps users fix input mistakes.',
            doneWhen: 'A user submits valid data and sees the updated view without reloading.',
            toolNames: ['React'],
          },
          {
            title: 'Verify edge cases',
            action: 'Test empty states, invalid inputs, and offline or error recovery.',
            why: 'Handling errors gracefully prevents lost work.',
            doneWhen: 'Automated tests pass for valid and invalid submission paths.',
            toolNames: ['Git & GitHub'],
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
          },
          {
            title: 'Connect cloud database',
            action: 'Migrate schema to a managed database with row-level access rules.',
            why: 'Persistent shared storage supports concurrent users.',
            doneWhen: 'Two separate test accounts read and write only their permitted records.',
            toolNames: ['Supabase', 'PostgreSQL'],
          },
          {
            title: 'Deploy and monitor',
            action: 'Publish the service with health checks, error logging, and rate limits.',
            why: 'Monitoring catches outages and quota spikes early.',
            doneWhen: 'Health endpoint returns 200 and rate-limit tests trigger 429 as expected.',
            toolNames: ['Vercel'],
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
