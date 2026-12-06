import type { Roadmap } from './roadmap'
import { chartPath, stagePath } from './shared'

export type NotebookProject = {
  id: string
  client_roadmap_id: string
  title: string
  idea: string
  roadmap: Roadmap
  selected_plan_id: string
  selected_palette: string | null
  remembered_stages: Record<string, string>
  checklist_state: Record<string, Record<string, boolean>>
  sort_order: number
  created_at: string
  updated_at: string
}

export type PageKind = 'cover' | 'auth' | 'index' | 'new' | 'plan' | 'stage'

export type PageEntry = {
  pageNumber: number
  path: string
  label: string
  kind: PageKind
  projectId?: string
  planId?: string
  stageId?: string
}

export type IndexStageItem = {
  title: string
  path: string
  pageNumber: number
}

export type IndexPlanItem = {
  planId: string
  name: string
  path: string
  pageNumber: number
  stages: IndexStageItem[]
}

export type IndexProjectItem = {
  projectNumber: string
  clientRoadmapId: string
  title: string
  overviewPath: string
  pageNumber: number
  plans: IndexPlanItem[]
}

export type PageRegistry = {
  pages: PageEntry[]
  indexProjects: IndexProjectItem[]
  getPageNumber: (path: string) => number
  getAdjacentPages: (path: string) => { prev: PageEntry | null; next: PageEntry | null }
  formatPage: (n: number) => string
}

export function formatPageNumber(n: number): string {
  return String(n).padStart(2, '0')
}

export function buildPageRegistry(projects: NotebookProject[]): PageRegistry {
  const pages: PageEntry[] = [
    { pageNumber: 1, path: '/notebook', label: 'Contents', kind: 'index' },
    { pageNumber: 2, path: '/notebook/new', label: 'New Project', kind: 'new' },
  ]

  let cursor = 3
  const indexProjects: IndexProjectItem[] = []

  projects.forEach((project, idx) => {
    const roadmap = project.roadmap
    const defaultPlan =
      roadmap.plans.find((p) => p.id === project.selected_plan_id) ?? roadmap.plans[0]
    const overviewPath = chartPath(roadmap.id, defaultPlan.id)
    const projectStartPage = cursor

    const planItems: IndexPlanItem[] = []
    for (const plan of roadmap.plans) {
      const pPath = chartPath(roadmap.id, plan.id)
      const planPage = cursor++
      pages.push({
        pageNumber: planPage,
        path: pPath,
        label: `${roadmap.title} · ${plan.name}`,
        kind: 'plan',
        projectId: roadmap.id,
        planId: plan.id,
      })

      const stageItems: IndexStageItem[] = []
      for (const stage of plan.stages) {
        const sPath = stagePath(roadmap.id, plan.id, stage.id)
        const stagePage = cursor++
        pages.push({
          pageNumber: stagePage,
          path: sPath,
          label: stage.title,
          kind: 'stage',
          projectId: roadmap.id,
          planId: plan.id,
          stageId: stage.id,
        })
        stageItems.push({
          title: stage.title,
          path: sPath,
          pageNumber: stagePage,
        })
      }

      planItems.push({
        planId: plan.id,
        name: plan.name,
        path: pPath,
        pageNumber: planPage,
        stages: stageItems,
      })
    }

    indexProjects.push({
      projectNumber: formatPageNumber(idx + 1),
      clientRoadmapId: roadmap.id,
      title: roadmap.title,
      overviewPath,
      pageNumber: projectStartPage,
      plans: planItems,
    })
  })

  const pathToIndex = new Map<string, number>()
  pages.forEach((entry, i) => {
    pathToIndex.set(entry.path, i)
  })

  function getPageNumber(path: string): number {
    if (path === '/') return 0
    if (path.startsWith('/auth')) return 0.5
    const idx = pathToIndex.get(path)
    if (idx !== undefined) return pages[idx].pageNumber
    if (path === '/notes') return 2
    return 1
  }

  function getAdjacentPages(path: string): { prev: PageEntry | null; next: PageEntry | null } {
    const idx = pathToIndex.get(path)
    if (idx === undefined) {
      return { prev: pages[0] ?? null, next: null }
    }
    return {
      prev: idx > 0 ? pages[idx - 1] : null,
      next: idx < pages.length - 1 ? pages[idx + 1] : null,
    }
  }

  return {
    pages,
    indexProjects,
    getPageNumber,
    getAdjacentPages,
    formatPage: formatPageNumber,
  }
}
