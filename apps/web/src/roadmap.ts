import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import schema from '../../../contracts/roadmap-v1.schema.json'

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

const ajv = new Ajv2020()
addFormats(ajv)
const validate = ajv.compile<Roadmap>(schema)
const unique = (items: { id: string }[]) => new Set(items.map(item => item.id)).size === items.length

export function isRoadmap(data: unknown): data is Roadmap {
  return validate(data) && unique(data.plans) && data.plans.every(plan => unique(plan.stages))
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
