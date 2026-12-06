import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useNotebook } from './notebookStore'
import { formatPageNumber } from './pageRegistry'
import { Masthead, PageControls } from './shared'
import { clearLocalRoadmaps, listLocalRoadmaps } from './storage'

export default function NotebookIndexPage() {
  const {
    user,
    profile,
    projects,
    notebookLoading,
    notebookError,
    registry,
    importProjects,
    deleteProject,
    signOut,
  } = useNotebook()
  const navigate = useNavigate()

  const [menuOpen, setMenuOpen] = useState(false)
  const [dismissedImport, setDismissedImport] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState('')

  const localCandidates = useMemo(() => {
    if (dismissedImport) return []
    const existingIds = new Set(projects.map((p) => p.client_roadmap_id))
    return listLocalRoadmaps().filter((item) => !existingIds.has(item.roadmap.id))
  }, [projects, dismissedImport])

  const ownerName =
    profile?.display_name?.trim() ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Your'
  const ownerHeading = `${ownerName.toUpperCase()}’S PROJECT NOTEBOOK`

  const continueTarget = useMemo(() => {
    const savedPath = profile?.last_opened_path
    if (savedPath && savedPath !== '/notebook' && savedPath.startsWith('/roadmaps/')) {
      const exists = registry.pages.some((p) => p.path === savedPath)
      if (exists) return savedPath
    }
    if (registry.indexProjects.length > 0) {
      return registry.indexProjects[0].overviewPath
    }
    return null
  }, [profile?.last_opened_path, registry])

  async function handleImport() {
    if (importing || localCandidates.length === 0) return
    setImporting(true)
    const ok = await importProjects(
      localCandidates.map((item) => ({
        roadmap: item.roadmap,
        selectedPlanId: item.roadmap.plans[0].id,
        selectedPalette: item.selectedPalette,
        rememberedStages: item.rememberedStages,
        checklistState: item.checklistState,
      }))
    )
    setImporting(false)
    if (ok) {
      clearLocalRoadmaps()
      setDismissedImport(true)
      setImportMessage('Imported device-saved roadmaps into your private notebook.')
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <>
      <div className="leaf">
        <Masthead />

        <div className="notebook-topbar">
          <Link className="nav-link" to="/">
            ← Cover
          </Link>
          <div className="account-menu-wrap">
            <button
              type="button"
              className="account-pill"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {ownerName} ▾
            </button>
            {menuOpen && (
              <div className="account-dropdown" role="menu">
                <p className="small">
                  <strong>{ownerName}</strong>
                  <br />
                  {profile?.email ?? user?.email}
                </p>
                <button type="button" onClick={handleSignOut}>
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>

        <header className="page-heading">
          <p className="overline">Personal Contents</p>
          <h1>
            <mark>{ownerHeading}</mark>
          </h1>
          <p className="small">
            All of your project plans, approaches, and stage checklists live in this private
            notebook.
          </p>
        </header>

        <div className="index-actions">
          <Link className="cta-primary" to="/notebook/new">
            + New project
          </Link>
          {continueTarget && (
            <Link className="cta-secondary" to={continueTarget}>
              Continue reading →
            </Link>
          )}
        </div>

        {localCandidates.length > 0 && (
          <section className="import-banner" aria-label="Import local roadmaps">
            <p>
              <strong>
                Found {localCandidates.length} roadmap{localCandidates.length > 1 ? 's' : ''} saved
                on this device.
              </strong>{' '}
              Import them into your private account?
            </p>
            <div className="form-actions">
              <button type="button" className="primary" disabled={importing} onClick={handleImport}>
                {importing ? 'Importing…' : 'Import to my notebook'}
              </button>
              <button type="button" onClick={() => setDismissedImport(true)}>
                Not now
              </button>
            </div>
          </section>
        )}

        {importMessage && (
          <p role="status" className="auth-notice">
            {importMessage}
          </p>
        )}
        {notebookError && (
          <p role="alert" className="problem">
            {notebookError}
          </p>
        )}

        <div className="index-legend">
          <p className="small">
            Click any project, approach, or stage in the Contents list to turn directly to its
            numbered page.
          </p>
        </div>

        <PageControls currentPath="/notebook" pageNumber={1} />
      </div>

      <div className="leaf">
        <Masthead />
        <h2 className="contents-heading">
          <mark className="pink">Contents</mark>
        </h2>

        {notebookLoading && projects.length === 0 ? (
          <p role="status" className="loading-status">
            <span className="spinner" aria-hidden="true" /> Loading your notebook contents…
          </p>
        ) : registry.indexProjects.length === 0 ? (
          <div className="empty-notebook">
            <h3>Your notebook pages are blank</h3>
            <p>
              Start your first project to generate three distinct build approaches and populate
              your Contents index automatically.
            </p>
            <Link className="cta-primary" to="/notebook/new">
              Write your first project →
            </Link>
          </div>
        ) : (
          <ol className="contents-list">
            {registry.indexProjects.map((project) => (
              <li key={project.clientRoadmapId} className="contents-project">
                <div className="index-row project-row">
                  <Link to={project.overviewPath}>
                    <strong>
                      {project.projectNumber} {project.title}
                    </strong>
                  </Link>
                  <span className="index-dots" aria-hidden="true" />
                  <span className="page-ref">{formatPageNumber(project.pageNumber)}</span>
                  <button
                    type="button"
                    className="delete-project-btn"
                    title={`Remove ${project.title}`}
                    aria-label={`Remove ${project.title}`}
                    onClick={() => {
                      if (window.confirm(`Remove "${project.title}" from your notebook?`)) {
                        void deleteProject(project.clientRoadmapId)
                      }
                    }}
                  >
                    ×
                  </button>
                </div>

                <ul className="contents-plans">
                  {project.plans.map((plan, pIdx) => (
                    <li key={plan.planId}>
                      <div className="index-row plan-row">
                        <Link to={plan.path}>
                          Approach {pIdx + 1}: {plan.name}
                        </Link>
                        <span className="index-dots" aria-hidden="true" />
                        <span className="page-ref">{formatPageNumber(plan.pageNumber)}</span>
                      </div>
                      <ul className="contents-stages">
                        {plan.stages.map((stage) => (
                          <li key={stage.path} className="index-row stage-row">
                            <Link to={stage.path}>{stage.title}</Link>
                            <span className="index-dots" aria-hidden="true" />
                            <span className="page-ref">{formatPageNumber(stage.pageNumber)}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}

        <PageControls currentPath="/notebook" pageNumber={1} hidePrev />
      </div>
    </>
  )
}
