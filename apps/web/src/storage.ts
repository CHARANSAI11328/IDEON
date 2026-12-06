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

export function listLocalRoadmaps(): Array<{
  roadmap: Roadmap
  selectedPalette: string | null
  rememberedStages: Record<string, string>
  checklistState: Record<string, Record<string, boolean>>
}> {
  const results: Array<{
    roadmap: Roadmap
    selectedPalette: string | null
    rememberedStages: Record<string, string>
    checklistState: Record<string, Record<string, boolean>>
  }> = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const fullKey = localStorage.key(i)
      if (!fullKey || !fullKey.startsWith(prefix + 'roadmap:')) continue
      const id = fullKey.slice((prefix + 'roadmap:').length)
      const roadmap = loadRoadmap(id)
      if (!roadmap) continue
      const rememberedStages: Record<string, string> = {}
      const checklistState: Record<string, Record<string, boolean>> = {}
      for (const plan of roadmap.plans) {
        const st = rememberedStage(id, plan.id)
        if (typeof st === 'string') rememberedStages[plan.id] = st
        for (const stage of plan.stages) {
          const chk = loadChecklist(id, plan.id, stage.id)
          if (Object.keys(chk).length > 0) {
            checklistState[`${plan.id}:${stage.id}`] = chk
          }
        }
      }
      results.push({
        roadmap,
        selectedPalette: loadSelectedPalette(id),
        rememberedStages,
        checklistState,
      })
    }
  } catch {
    return []
  }
  return results
}

export function clearLocalRoadmaps() {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(prefix)) keys.push(k)
    }
    for (const k of keys) localStorage.removeItem(k)
    memory.clear()
  } catch { /* ignore */ }
}
