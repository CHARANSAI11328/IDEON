import type { CostStatus, Tool } from '../types.js';

export interface CatalogEntry {
  name: string;
  aliases: string[];
  costStatus: CostStatus;
  costNote: string;
  sourceUrl: string | null;
  checkedAt: string | null;
}

/**
 * Backend-owned tool catalog with verified official sources, check dates,
 * and plain-language distinctions between free-to-run-local software,
 * limited free tiers, and paid hosting.
 */
export const TOOL_CATALOG: CatalogEntry[] = [
  {
    name: 'Local spreadsheet',
    aliases: ['spreadsheet', 'excel', 'libreoffice calc', 'csv'],
    costStatus: 'free_local',
    costNote: 'Free to run locally using a spreadsheet editor already installed on your computer.',
    sourceUrl: null,
    checkedAt: null,
  },
  {
    name: 'SQLite',
    aliases: ['sqlite3', 'sqlite database'],
    costStatus: 'free_local',
    costNote: 'Free open-source database that runs locally as a single file; hosting a server online may cost extra.',
    sourceUrl: 'https://www.sqlite.org/copyright.html',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Node.js',
    aliases: ['node', 'nodejs'],
    costStatus: 'free_local',
    costNote: 'Free open-source runtime for local development; deploying a live backend incurs hosting costs.',
    sourceUrl: 'https://nodejs.org/en/about',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Python',
    aliases: ['python3', 'fastapi', 'flask', 'django'],
    costStatus: 'free_local',
    costNote: 'Free open-source software to run locally; cloud hosting for public access may require a paid plan.',
    sourceUrl: 'https://www.python.org/psf/license/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'PostgreSQL',
    aliases: ['postgres', 'psql'],
    costStatus: 'free_local',
    costNote: 'Free open-source database when run locally; managed cloud databases have free-tier limits or paid plans.',
    sourceUrl: 'https://www.postgresql.org/about/licence/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Git & GitHub',
    aliases: ['git', 'github', 'github pages'],
    costStatus: 'free_tier',
    costNote: 'Git is free locally. GitHub offers a free tier for public/private repos and static Pages with usage limits.',
    sourceUrl: 'https://github.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Google Forms',
    aliases: ['google form', 'forms'],
    costStatus: 'free_tier',
    costNote: 'Free for personal Google accounts within Google Drive storage quotas; requires a Google account.',
    sourceUrl: 'https://www.google.com/forms/about/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Google Sheets',
    aliases: ['sheets'],
    costStatus: 'free_tier',
    costNote: 'Free for personal Google accounts subject to Google Drive storage and cell limits.',
    sourceUrl: 'https://www.google.com/sheets/about/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Airtable',
    aliases: ['airtable base'],
    costStatus: 'free_tier',
    costNote: 'Limited free tier (capped records per base and attachment space); larger projects require paid plans.',
    sourceUrl: 'https://airtable.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Notion',
    aliases: ['notion database'],
    costStatus: 'free_tier',
    costNote: 'Free plan for individual use with file upload and team collaboration limits; team features cost extra.',
    sourceUrl: 'https://www.notion.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Supabase',
    aliases: ['supabase auth', 'supabase db'],
    costStatus: 'free_tier',
    costNote: 'Limited free tier (project pause after inactivity, storage and row limits); production scale requires paid hosting.',
    sourceUrl: 'https://supabase.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Vercel',
    aliases: ['vercel hosting'],
    costStatus: 'free_tier',
    costNote: 'Hobby free tier for non-commercial personal projects with bandwidth and execution limits; commercial/team use is paid.',
    sourceUrl: 'https://vercel.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Cloudflare Pages',
    aliases: ['cloudflare workers', 'cloudflare'],
    costStatus: 'free_tier',
    costNote: 'Free tier with daily request and build limits; higher usage or advanced features require a paid plan.',
    sourceUrl: 'https://www.cloudflare.com/plans/developer-platform/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Render',
    aliases: ['render.com'],
    costStatus: 'free_tier',
    costNote: 'Free tier for web services spins down on inactivity and has monthly hour caps; always-on hosting is paid.',
    sourceUrl: 'https://render.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'React',
    aliases: ['vite', 'next.js', 'nextjs', 'html/css/js'],
    costStatus: 'free_local',
    costNote: 'Free open-source frontend tools to run locally; publishing to the web requires static or server hosting.',
    sourceUrl: 'https://react.dev/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Auth0',
    aliases: ['clerk', 'firebase auth'],
    costStatus: 'free_tier',
    costNote: 'Managed authentication services offer limited free monthly active user tiers; check current MAU caps before launch.',
    sourceUrl: 'https://auth0.com/pricing',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Vite',
    aliases: ['vite.js'],
    costStatus: 'free_local',
    costNote: 'Free open-source frontend build tool and dev server that runs locally.',
    sourceUrl: 'https://vite.dev/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Tailwind CSS',
    aliases: ['tailwindcss', 'tailwind'],
    costStatus: 'free_local',
    costNote: 'Free open-source CSS framework for styling locally with no runtime fees.',
    sourceUrl: 'https://tailwindcss.com/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'TypeScript',
    aliases: ['ts', 'tsc'],
    costStatus: 'free_local',
    costNote: 'Free open-source typed JavaScript compiler that runs locally.',
    sourceUrl: 'https://www.typescriptlang.org/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Express',
    aliases: ['express.js', 'expressjs'],
    costStatus: 'free_local',
    costNote: 'Free open-source Node.js web framework locally; public hosting incurs server or serverless tier limits.',
    sourceUrl: 'https://expressjs.com/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Next.js',
    aliases: ['next'],
    costStatus: 'free_local',
    costNote: 'Free open-source React framework locally; cloud deployment relies on free-tier limits or paid hosting.',
    sourceUrl: 'https://nextjs.org/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Astro',
    aliases: ['astro.build'],
    costStatus: 'free_local',
    costNote: 'Free open-source static & content site framework locally; static hosting has generous free tiers.',
    sourceUrl: 'https://astro.build/',
    checkedAt: '2026-12-01',
  },
  {
    name: 'Playwright',
    aliases: ['playwright test'],
    costStatus: 'free_local',
    costNote: 'Free open-source end-to-end browser testing framework that runs locally.',
    sourceUrl: 'https://playwright.dev/',
    checkedAt: '2026-12-01',
  },
];

function isStale(checkedAt: string | null, staleDays: number, now: Date): boolean {
  if (!checkedAt) return false;
  const checkedDate = new Date(`${checkedAt}T00:00:00Z`);
  if (Number.isNaN(checkedDate.getTime())) return true;
  const diffMs = now.getTime() - checkedDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > staleDays;
}

function findCatalogEntry(rawName: string): CatalogEntry | undefined {
  const normalized = rawName.trim().toLowerCase();
  if (!normalized) return undefined;
  return TOOL_CATALOG.find(
    (entry) =>
      entry.name.toLowerCase() === normalized ||
      entry.aliases.some((alias) => alias.toLowerCase() === normalized)
  );
}

/**
 * Enrich a model-suggested tool name using the backend-owned catalog.
 * Unknown tools and stale entries are marked `unverified` with guidance
 * on what the student must verify.
 */
export function enrichTool(
  rawToolName: string,
  catalogStaleDays: number,
  now: Date = new Date()
): Tool {
  const cleanName = rawToolName.trim();
  const entry = findCatalogEntry(cleanName);

  if (!entry) {
    return {
      name: cleanName,
      costStatus: 'unverified',
      costNote:
        'Unverified tool pricing and limits. Check the official vendor website for current free-tier quotas, licensing, and hosting costs.',
      sourceUrl: null,
      checkedAt: null,
    };
  }

  if (isStale(entry.checkedAt, catalogStaleDays, now)) {
    return {
      name: entry.name,
      costStatus: 'unverified',
      costNote: `Pricing check from ${entry.checkedAt} is stale. Verify current free-tier limits and pricing on the official website.`,
      sourceUrl: entry.sourceUrl,
      checkedAt: entry.checkedAt,
    };
  }

  return {
    name: entry.name,
    costStatus: entry.costStatus,
    costNote: entry.costNote,
    sourceUrl: entry.sourceUrl,
    checkedAt: entry.checkedAt,
  };
}
