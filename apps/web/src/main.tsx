import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/caveat/latin-700.css'
import AuthPage, { AuthCallbackPage } from './AuthPage'
import LandingPage from './LandingPage'
import { NotebookProvider, useNotebook } from './notebookStore'
import NotebookIndexPage from './NotebookIndexPage'
import NewProjectPage from './NewProjectPage'
import { Masthead, Missing, stagePattern } from './shared'
import './style.css'

const RoadmapPage = lazy(() => import('./RoadmapView'))

function RequireAuth({ children }: { children: ReactNode }) {
  const { authReady, user } = useNotebook()
  if (!authReady) {
    return (
      <div className="leaf missing">
        <Masthead />
        <p role="status">Checking your notebook access…</p>
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/auth?mode=login" replace />
  }
  return <>{children}</>
}

function AppRoutes() {
  const location = useLocation()
  const [visible, setVisible] = useState(location)
  const active = useRef<ViewTransition | null>(null)
  const { registry } = useNotebook()

  useLayoutEffect(() => {
    if (visible.key === location.key) return
    active.current?.skipTransition()
    const from = registry.getPageNumber(visible.pathname)
    const to = registry.getPageNumber(location.pathname)
    const backwards = to < from || (to === from && Boolean(location.state?.turnBack))
    const root = document.documentElement
    root.dataset.turn = backwards ? 'back' : 'forward'
    root.dataset.jump = Math.abs(to - from) > 2 ? 'far' : 'near'
    root.dataset.binding = from === 0 || to === 0 ? 'cover' : 'paper'

    if (
      !document.startViewTransition ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(location)
      return
    }
    let current = true
    const transition = document.startViewTransition(() => {
      if (current) flushSync(() => setVisible(location))
    })
    active.current = transition
    return () => {
      current = false
    }
  }, [location, visible, registry])

  useLayoutEffect(() => {
    if (
      visible.pathname === '/' ||
      visible.pathname === '/notebook' ||
      visible.pathname === '/notebook/new'
    ) {
      window.scrollTo(0, 0)
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
    }
  }, [visible.key, visible.pathname])

  return (
    <Routes location={visible}>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="*"
        element={
          <main className="sheet" tabIndex={-1}>
            <Suspense
              fallback={
                <div className="leaf missing">
                  <Masthead />
                  <p role="status">Opening notebook page…</p>
                </div>
              }
            >
              <Routes>
                <Route
                  path="/notebook"
                  element={
                    <RequireAuth>
                      <NotebookIndexPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/notebook/new"
                  element={
                    <RequireAuth>
                      <NewProjectPage />
                    </RequireAuth>
                  }
                />
                <Route path="/notes" element={<Navigate to="/notebook/new" replace />} />
                <Route
                  path="/roadmaps/:id/plans/:planId"
                  element={
                    <RequireAuth>
                      <RoadmapPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path={stagePattern}
                  element={
                    <RequireAuth>
                      <RoadmapPage detail />
                    </RequireAuth>
                  }
                />
                <Route path="*" element={<Missing />} />
              </Routes>
            </Suspense>
          </main>
        }
      />
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <NotebookProvider>
      <AppRoutes />
    </NotebookProvider>
  </BrowserRouter>
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(console.error)
  })
}
