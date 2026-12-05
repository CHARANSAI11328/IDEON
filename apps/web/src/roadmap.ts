export type Tool = {
  name: string
  costStatus: 'free_local' | 'free_tier' | 'paid' | 'unverified'
  costNote: string
  sourceUrl: string | null
  checkedAt: string | null
}
export type IdeOption = { name: string; bestFor: string; setupSteps: string[] }
export type DesignPalette = {
  name: string
  rationale: string
  fontPair: string
  colors: { background: string; surface: string; primary: string; accent: string; text: string }
}
export type CredentialRequirement = { envVar: string; provider: string; howToGet: string; required: boolean }
export type ClarifyingQuestion = { id: string; question: string; options: string[] }

export type Stage = {
  id: string; title: string; action: string; why: string; doneWhen: string; tools: Tool[]
  ideOptions?: IdeOption[]; designPalettes?: DesignPalette[]
  credentials?: CredentialRequirement[]; checklist?: string[]
}
export type Plan = {
  id: string; name: string; summary: string; tradeoff: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'; costSummary: string; stages: Stage[]
}
export type Roadmap = {
  version: '1'; id: string; title: string; idea: string
  clarifyingQuestions?: ClarifyingQuestion[]; plans: Plan[]
}

const ID_RE = /^[A-Za-z0-9_-]+$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const COST_STATUSES = new Set(['free_local', 'free_tier', 'paid', 'unverified'])
const DIFFICULTIES = new Set(['beginner', 'intermediate', 'advanced'])
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
const unique = (items: { id: string }[]) => new Set(items.map(item => item.id)).size === items.length

function isTool(v: unknown): v is Tool {
  if (!isRecord(v)) return false
  return isNonEmptyString(v.name) &&
    typeof v.costStatus === 'string' && COST_STATUSES.has(v.costStatus) &&
    isNonEmptyString(v.costNote) &&
    (v.sourceUrl === null || (typeof v.sourceUrl === 'string' && v.sourceUrl.length > 0)) &&
    (v.checkedAt === null || (typeof v.checkedAt === 'string' && DATE_RE.test(v.checkedAt)))
}

function isStage(v: unknown): v is Stage {
  if (!isRecord(v)) return false
  return typeof v.id === 'string' && ID_RE.test(v.id) &&
    isNonEmptyString(v.title) &&
    isNonEmptyString(v.action) &&
    isNonEmptyString(v.why) &&
    isNonEmptyString(v.doneWhen) &&
    Array.isArray(v.tools) && v.tools.every(isTool)
}

function isPlan(v: unknown): v is Plan {
  if (!isRecord(v)) return false
  return typeof v.id === 'string' && ID_RE.test(v.id) &&
    isNonEmptyString(v.name) &&
    isNonEmptyString(v.summary) &&
    isNonEmptyString(v.tradeoff) &&
    typeof v.difficulty === 'string' && DIFFICULTIES.has(v.difficulty) &&
    isNonEmptyString(v.costSummary) &&
    Array.isArray(v.stages) && v.stages.length >= 3 && v.stages.length <= 8 &&
    v.stages.every(isStage) && unique(v.stages)
}

export function isRoadmap(data: unknown): data is Roadmap {
  if (!isRecord(data)) return false
  return data.version === '1' &&
    typeof data.id === 'string' && ID_RE.test(data.id) &&
    isNonEmptyString(data.title) &&
    typeof data.idea === 'string' && lengthOf(data.idea) >= 12 && lengthOf(data.idea) <= 1500 &&
    Array.isArray(data.plans) && data.plans.length === 3 &&
    data.plans.every(isPlan) && unique(data.plans)
}

export const lengthOf = (idea: string) => Array.from(idea.trim()).length

export const errors: Record<number, string> = {
  400: 'Check that your idea is between 12 and 1,500 characters, then try again.',
  429: 'You’ve reached the generation limit. Give it a little time, then try again.',
  502: 'The planning service returned an unusable response. Try again.',
  503: 'The planning service is unavailable. Try again later.',
  504: 'The planning service took too long to respond. Try again.',
}
export const fixtureMode = import.meta.env.DEV && import.meta.env.VITE_IDEON_DEV_FIXTURE === 'true'
export const offlineMessage = 'You’re offline. Reconnect to generate plans. Saved plans are still available.'

export async function generate(idea: string, answers?: Record<string, string>): Promise<Roadmap> {
  if (fixtureMode) return (await import('./fixture')).makeFixture(idea)
  if (!navigator.onLine) throw new Error(offlineMessage)
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  let response: Response
  try {
    const payload = answers && Object.keys(answers).length > 0 ? { idea, answers } : { idea }
    response = await fetch(base + '/api/v1/roadmaps', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(60_000),
    })
  } catch (error) {
    throw new Error(!navigator.onLine ? offlineMessage :
      error instanceof DOMException && error.name === 'TimeoutError' ? errors[504] : errors[503])
  }
  if (response.status !== 200) throw new Error(errors[response.status] ?? errors[503])
  const data: unknown = await response.json().catch(() => null)
  if (!isRoadmap(data) || data.idea !== idea) throw new Error(errors[502])
  return data
}
