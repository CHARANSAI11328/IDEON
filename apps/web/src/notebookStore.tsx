import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { Roadmap } from './roadmap'
import { buildPageRegistry, type NotebookProject, type PageRegistry } from './pageRegistry'
import { supabase } from './supabase'

export type UserProfile = {
  id: string
  display_name: string
  email: string | null
  last_opened_path: string | null
}

export type LocalImportItem = {
  roadmap: Roadmap
  selectedPlanId?: string
  selectedPalette?: string | null
  rememberedStages?: Record<string, string>
  checklistState?: Record<string, Record<string, boolean>>
}

type NotebookContextValue = {
  authReady: boolean
  session: Session | null
  user: User | null
  profile: UserProfile | null
  projects: NotebookProject[]
  draft: string
  notebookLoading: boolean
  notebookError: string
  registry: PageRegistry
  refreshNotebook: () => Promise<void>
  saveProject: (roadmap: Roadmap) => Promise<NotebookProject | null>
  updateProject: (
    clientRoadmapId: string,
    patch: {
      selectedPlanId?: string
      selectedPalette?: string | null
      rememberedStages?: Record<string, string>
      checklistState?: Record<string, Record<string, boolean>>
    }
  ) => Promise<void>
  deleteProject: (clientRoadmapId: string) => Promise<void>
  importProjects: (items: LocalImportItem[]) => Promise<boolean>
  saveCloudDraft: (ideaDraft: string) => Promise<void>
  updateProfile: (patch: { displayName?: string; lastOpenedPath?: string | null }) => Promise<void>
  signOut: () => Promise<void>
}

const NotebookContext = createContext<NotebookContextValue | null>(null)

function apiBase(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
}

async function apiFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(apiBase() + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && data.error?.message
        ? String(data.error.message)
        : 'Request failed.'
    throw new Error(message)
  }
  return data as T
}

export function NotebookProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [projects, setProjects] = useState<NotebookProject[]>([])
  const [draft, setDraft] = useState('')
  const [notebookLoading, setNotebookLoading] = useState(false)
  const [notebookError, setNotebookError] = useState('')

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session ?? null)
      setAuthReady(true)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession ?? null)
      setAuthReady(true)
      if (!nextSession) {
        setProfile(null)
        setProjects([])
        setDraft('')
        setNotebookError('')
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const refreshNotebook = useCallback(async () => {
    const token = session?.access_token
    if (!token) return
    setNotebookLoading(true)
    setNotebookError('')
    try {
      const data = await apiFetch<{
        profile: UserProfile
        projects: NotebookProject[]
        draft: string
      }>('/api/v1/notebook', token)
      setProfile(data.profile)
      setProjects(data.projects)
      setDraft(data.draft ?? '')
    } catch (err) {
      setNotebookError(
        err instanceof Error ? err.message : 'Unable to load your personal notebook.'
      )
    } finally {
      setNotebookLoading(false)
    }
  }, [session?.access_token])

  useEffect(() => {
    if (session?.access_token) {
      void refreshNotebook()
    }
  }, [session?.access_token, refreshNotebook])

  const saveProject = useCallback(
    async (roadmap: Roadmap): Promise<NotebookProject | null> => {
      const token = session?.access_token
      if (!token) return null
      const data = await apiFetch<{ project: NotebookProject }>(
        '/api/v1/notebook/projects',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            roadmap,
            selectedPlanId: roadmap.plans[0].id,
          }),
        }
      )
      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.client_roadmap_id === data.project.client_roadmap_id)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = data.project
          return next
        }
        return [...prev, data.project]
      })
      return data.project
    },
    [session?.access_token]
  )

  const updateProject = useCallback(
    async (
      clientRoadmapId: string,
      patch: {
        selectedPlanId?: string
        selectedPalette?: string | null
        rememberedStages?: Record<string, string>
        checklistState?: Record<string, Record<string, boolean>>
      }
    ) => {
      const token = session?.access_token
      if (!token) return

      setProjects((prev) =>
        prev.map((p) => {
          if (p.client_roadmap_id !== clientRoadmapId) return p
          return {
            ...p,
            selected_plan_id: patch.selectedPlanId ?? p.selected_plan_id,
            selected_palette:
              patch.selectedPalette !== undefined ? patch.selectedPalette : p.selected_palette,
            remembered_stages: patch.rememberedStages ?? p.remembered_stages,
            checklist_state: patch.checklistState ?? p.checklist_state,
          }
        })
      )

      try {
        const data = await apiFetch<{ project: NotebookProject }>(
          `/api/v1/notebook/projects/${encodeURIComponent(clientRoadmapId)}`,
          token,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        )
        setProjects((prev) =>
          prev.map((p) => (p.client_roadmap_id === clientRoadmapId ? data.project : p))
        )
      } catch {
        // Optimistic state kept; next refresh reconciles
      }
    },
    [session?.access_token]
  )

  const deleteProject = useCallback(
    async (clientRoadmapId: string) => {
      const token = session?.access_token
      if (!token) return
      await apiFetch<{ deleted: boolean }>(
        `/api/v1/notebook/projects/${encodeURIComponent(clientRoadmapId)}`,
        token,
        { method: 'DELETE' }
      )
      setProjects((prev) => prev.filter((p) => p.client_roadmap_id !== clientRoadmapId))
    },
    [session?.access_token]
  )

  const importProjects = useCallback(
    async (items: LocalImportItem[]): Promise<boolean> => {
      const token = session?.access_token
      if (!token || items.length === 0) return false
      try {
        await apiFetch<{ imported: NotebookProject[] }>(
          '/api/v1/notebook/projects/import',
          token,
          {
            method: 'POST',
            body: JSON.stringify({ items }),
          }
        )
        await refreshNotebook()
        return true
      } catch {
        return false
      }
    },
    [session?.access_token, refreshNotebook]
  )

  const saveCloudDraft = useCallback(
    async (ideaDraft: string) => {
      setDraft(ideaDraft)
      const token = session?.access_token
      if (!token) return
      try {
        await apiFetch<{ draft: string }>('/api/v1/notebook/draft', token, {
          method: 'PUT',
          body: JSON.stringify({ ideaDraft }),
        })
      } catch {
        // Ignore transient draft sync errors
      }
    },
    [session?.access_token]
  )

  const updateProfile = useCallback(
    async (patch: { displayName?: string; lastOpenedPath?: string | null }) => {
      const token = session?.access_token
      if (!token) return
      try {
        const data = await apiFetch<{ profile: UserProfile }>(
          '/api/v1/notebook/profile',
          token,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        )
        setProfile(data.profile)
      } catch {
        // Ignore transient profile update errors
      }
    },
    [session?.access_token]
  )

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const registry = useMemo(() => buildPageRegistry(projects), [projects])

  const value = useMemo<NotebookContextValue>(
    () => ({
      authReady,
      session,
      user: session?.user ?? null,
      profile,
      projects,
      draft,
      notebookLoading,
      notebookError,
      registry,
      refreshNotebook,
      saveProject,
      updateProject,
      deleteProject,
      importProjects,
      saveCloudDraft,
      updateProfile,
      signOut,
    }),
    [
      authReady,
      session,
      profile,
      projects,
      draft,
      notebookLoading,
      notebookError,
      registry,
      refreshNotebook,
      saveProject,
      updateProject,
      deleteProject,
      importProjects,
      saveCloudDraft,
      updateProfile,
      signOut,
    ]
  )

  return <NotebookContext.Provider value={value}>{children}</NotebookContext.Provider>
}

export function useNotebook(): NotebookContextValue {
  const ctx = useContext(NotebookContext)
  if (!ctx) throw new Error('useNotebook must be used inside NotebookProvider')
  return ctx
}
