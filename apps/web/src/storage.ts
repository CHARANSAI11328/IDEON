import { isRoadmap, type Roadmap } from './roadmap'

const prefix = 'ideon:v1:'
const memory = new Map<string, string>()

function read(key: string): unknown {
  try { return JSON.parse(memory.get(key) ?? localStorage.getItem(prefix + key) ?? 'null') }
  catch { return null }
}

function write(key: string, value: unknown) {
  const encoded = JSON.stringify(value)
  memory.set(key, encoded)
  try {
    localStorage.setItem(prefix + key, encoded)
    return true
  } catch { return false }
}

export function loadRoadmap(id: string) {
  const data = read('roadmap:' + id)
  return isRoadmap(data) && data.id === id ? data : null
}

export function saveRoadmap(roadmap: Roadmap) {
  const saved = write('roadmap:' + roadmap.id, roadmap)
  return write('latest', roadmap.id) && saved
}

export function latestRoadmap() {
  const id = read('latest')
  return typeof id === 'string' ? loadRoadmap(id) : null
}

export function rememberStage(id: string, planId: string, stageId: string) {
  write('stage:' + id + ':' + planId, stageId)
}

export function rememberedStage(id: string, planId: string) {
  return read('stage:' + id + ':' + planId)
}

export function loadDraft(): string {
  try {
    return sessionStorage.getItem(prefix + 'draft-idea') ?? ''
  } catch { return '' }
}

export function saveDraft(idea: string) {
  try {
    if (idea) sessionStorage.setItem(prefix + 'draft-idea', idea)
    else sessionStorage.removeItem(prefix + 'draft-idea')
  } catch { /* ignore */ }
}

export function clearDraft() {
  try { sessionStorage.removeItem(prefix + 'draft-idea') } catch { /* ignore */ }
}

export function loadSelectedPalette(roadmapId: string): string | null {
  const value = read('palette:' + roadmapId)
  return typeof value === 'string' ? value : null
}

export function saveSelectedPalette(roadmapId: string, paletteName: string) {
  write('palette:' + roadmapId, paletteName)
}

export function loadChecklist(roadmapId: string, planId: string, stageId: string): Record<string, boolean> {
  const value = read('checklist:' + roadmapId + ':' + planId + ':' + stageId)
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, boolean>) : {}
}

export function saveChecklist(roadmapId: string, planId: string, stageId: string, state: Record<string, boolean>) {
  write('checklist:' + roadmapId + ':' + planId + ':' + stageId, state)
}
