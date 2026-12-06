import { Link } from 'react-router-dom'
import { useNotebook } from './notebookStore'
import { formatPageNumber } from './pageRegistry'
import type { Tool } from './roadmap'

export const chartPath = (id: string, planId: string) => '/roadmaps/' + id + '/plans/' + planId
export const stagePath = (id: string, planId: string, stageId: string) => chartPath(id, planId) + '/stages/' + stageId
export const stagePattern = '/roadmaps/:id/plans/:planId/stages/:stageId'
export const returnTargets = new Map<string, string>()
export const tones = ['blue', 'mint', 'yellow', 'lilac']
export const costLabels: Record<Tool['costStatus'], string> = {
  free_local: 'Free locally', free_tier: 'Free tier', paid: 'Paid', unverified: 'Cost unverified',
}

export function Arrow({ delay = 0 }: { delay?: number }) {
  return <svg className="arrow" style={{ animationDelay: delay + 'ms' }} width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <path className="arrow-ink" pathLength="1" d="M16 1c-1 8 1.5 15 .2 28m-6-7 6 7 5.5-7.3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

export function BoxOutline() {
  return <svg className="box-outline" viewBox="0 0 360 76" preserveAspectRatio="none" aria-hidden="true">
    <path pathLength="1" d="M14 2.5C96 1 260 1 344 2.5Q358 2 358 15L357 61Q358 74 344 74L16 74.5Q2 73 2 63L2.5 16Q2 3 14 2.5Z" />
  </svg>
}

export function Masthead() {
  return <div className="mast" aria-hidden="true">
    <svg viewBox="0 0 36 44" width="32" height="40" fill="none" stroke="#b78018" strokeWidth="1.5" strokeLinecap="round">
      <path d="M13 32c0-6-6-7-6-14a11 11 0 0 1 22 0c0 7-6 8-6 14zM14 35h8m-7 3h6m-5 3h4M18 1v3M3 6l3 3M1 18h3m28 0h3M30 9l3-3M4 30l3-3m22 0 3 3"/>
    </svg>
    <span><b>IDEON</b>planning notes for projects</span><i/>Project Notebook
  </div>
}

export function NotebookLink() {
  return <Link className="nav-link" to="/notebook">← Contents</Link>
}

export function PageControls({
  currentPath,
  pageNumber,
  hidePrev = false,
}: {
  currentPath: string
  pageNumber?: number
  hidePrev?: boolean
}) {
  const { registry } = useNotebook()
  const resolvedPage = pageNumber ?? registry.getPageNumber(currentPath)
  const { prev, next } = registry.getAdjacentPages(currentPath)

  return (
    <nav className="page-controls" aria-label="Notebook page navigation">
      <div className="page-controls-links">
        {!hidePrev && prev ? (
          <Link className="nav-link" to={prev.path}>
            ← p. {formatPageNumber(prev.pageNumber)}
          </Link>
        ) : (
          <span className="small" aria-hidden="true" />
        )}
        <Link className="bookmark-link" to="/notebook">
          Index · p. 01
        </Link>
        {next ? (
          <Link className="nav-link" to={next.path}>
            p. {formatPageNumber(next.pageNumber)} →
          </Link>
        ) : (
          <span className="small" aria-hidden="true" />
        )}
      </div>
      <span className="page-num" aria-label={`Page ${resolvedPage}`}>
        p. {formatPageNumber(resolvedPage)}
      </span>
    </nav>
  )
}

export function Missing() {
  const { user } = useNotebook()
  return <div className="leaf missing"><Masthead/><NotebookLink/><h1>This page isn’t available</h1>
    <p>The requested roadmap, plan, or stage couldn’t be found in your notebook.</p>
    <Link to={user ? '/notebook' : '/'}>{user ? 'Go to Contents' : 'Go to cover'}</Link></div>
}
