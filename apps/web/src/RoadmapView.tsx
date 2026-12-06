import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useNotebook } from './notebookStore'
import { errors, generate, type DesignPalette, type Roadmap } from './roadmap'
import {
  chartPath,
  costLabels,
  Masthead,
  Missing,
  NotebookLink,
  PageControls,
  returnTargets,
  stagePath,
} from './shared'
import {
  loadChecklist,
  loadRoadmap,
  loadSelectedPalette,
  rememberedStage,
  rememberStage,
  saveChecklist,
  saveRoadmap,
  saveSelectedPalette,
} from './storage'
import WorkflowCanvas from './WorkflowCanvas'
import {
  buildWorkflowFromRoadmap,
  parseSavedPositions,
  type NodePositionMap,
  type WorkflowNode,
} from './workflow'

export default function RoadmapPage({ detail = false }: { detail?: boolean }) {
  const { id, planId, stageId } = useParams()
  const { projects, user, notebookLoading } = useNotebook()
  const cloudProject = id ? projects.find(p => p.client_roadmap_id === id) : undefined
  const roadmap = cloudProject?.roadmap ?? (id ? loadRoadmap(id) : null)
  const plan = roadmap?.plans.find(item => item.id === planId)
  if (!roadmap && user && notebookLoading) {
    return <div className="leaf missing"><Masthead/><p role="status">Turning to your page…</p></div>
  }
  if (!roadmap || !plan) return <Missing/>
  const index = roadmap.plans.indexOf(plan)
  const stageIndex = plan.stages.findIndex(stage => stage.id === stageId)
  if (detail && stageIndex < 0) return <Missing/>
  return detail ? <StagePage roadmap={roadmap} index={index} stageIndex={stageIndex}/> :
    <Flowchart roadmap={roadmap} index={index}/>
}

function Flowchart({ roadmap, index }: { roadmap: Roadmap; index: number }) {
  const location = useLocation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const { projects, user, saveProject, updateProject, updateProfile } = useNotebook()
  const cloudProject = projects.find(p => p.client_roadmap_id === roadmap.id)
  const plan = roadmap.plans[index]
  const last = cloudProject?.remembered_stages?.[plan.id] ?? rememberedStage(roadmap.id, plan.id)
  const [refineOpen, setRefineOpen] = useState(false)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [refining, setRefining] = useState(false)
  const [refineError, setRefineError] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  const [localPositions, setLocalPositions] = useState<NodePositionMap>(() =>
    parseSavedPositions(cloudProject?.remembered_stages)
  )

  useEffect(() => {
    setLocalPositions(parseSavedPositions(cloudProject?.remembered_stages))
  }, [cloudProject?.remembered_stages])

  const graph = useMemo(
    () => buildWorkflowFromRoadmap(roadmap, localPositions),
    [roadmap, localPositions]
  )

  useEffect(() => {
    if (!user) return
    void updateProfile({ lastOpenedPath: location.pathname })
    if (cloudProject && cloudProject.selected_plan_id !== plan.id) {
      void updateProject(roadmap.id, { selectedPlanId: plan.id })
    }
  }, [user, location.pathname, roadmap.id, plan.id])

  useLayoutEffect(() => {
    const state = location.state as { restoreStage?: string; saved?: boolean } | null
    const lastStage = cloudProject?.remembered_stages?.[plan.id] ?? rememberedStage(roadmap.id, plan.id)
    const previous = returnTargets.get(location.key) ?? state?.restoreStage ?? (location.state?.switchPlan ? null : lastStage)
    returnTargets.delete(location.key)
    const target = typeof previous === 'string' ? document.getElementById('stage-' + previous) : null
    if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'nearest' }) }
    else if (location.state?.switchPlan !== true) heading.current?.focus()
  }, [location.key, location.state, roadmap.id, plan.id])

  async function handleRefine() {
    if (refining || Object.keys(answers).length === 0) return
    setRefining(true)
    setRefineError('')
    try {
      const updated = await generate(roadmap.idea, answers)
      const saved = user ? Boolean(await saveProject(updated)) : saveRoadmap(updated)
      setRefineOpen(false)
      navigate(chartPath(updated.id, updated.plans[0].id), { state: { saved } })
    } catch (err) {
      setRefineError(err instanceof Error ? err.message : errors[503])
    } finally {
      setRefining(false)
    }
  }

  function handleSelectBranch(branchId: string) {
    if (branchId === plan.id) return
    navigate(chartPath(roadmap.id, branchId), {
      replace: true,
      state: { switchPlan: true, saved: location.state?.saved },
    })
  }

  function handleOpenNode(node: WorkflowNode) {
    if (node.stage && node.planId) {
      navigate(stagePath(roadmap.id, node.planId, node.stage.id), {
        state: {
          fromChart: true,
          chartKey: location.key,
          trigger: node.stage.id,
          saved: location.state?.saved,
        },
      })
      return
    }
    if (node.id === 'node-decision-approach') {
      const nextPlan = roadmap.plans[(index + 1) % roadmap.plans.length]
      if (nextPlan) handleSelectBranch(nextPlan.id)
    }
  }

  function handlePositionsChange(positions: NodePositionMap) {
    setLocalPositions(positions)
    if (user && cloudProject) {
      void updateProject(roadmap.id, {
        rememberedStages: {
          ...(cloudProject.remembered_stages ?? {}),
          __positions: positions as unknown as string,
        },
      })
    }
  }

  function handleResetLayout() {
    setLocalPositions({})
    if (user && cloudProject) {
      const nextRemembered = { ...(cloudProject.remembered_stages ?? {}) }
      delete (nextRemembered as Record<string, unknown>).__positions
      void updateProject(roadmap.id, { rememberedStages: nextRemembered })
    }
  }

  return <>
    <div className="leaf workflow-sidebar"><Masthead/><NotebookLink/>
    <header className="page-heading">
      <p className="overline">Project workflow {roadmap.id.startsWith('fixture-') && <mark className="pink">Development fixture</mark>}</p>
      <h1 ref={heading} tabIndex={-1}>{roadmap.title}</h1>
      <p className="project-idea">{roadmap.idea}</p>
      {location.state?.saved === false && <p role="status" className="problem">Browser storage is unavailable. This roadmap is available until you close or reload this page.</p>}
    </header>
    <nav className="branch-selector" aria-label="Branch options">
      <p className="small"><strong>Choose path on canvas:</strong></p>
      {roadmap.plans.map((option, optionIndex) =>
        <Link key={option.id} to={chartPath(roadmap.id, option.id)} replace
          state={{ switchPlan: true, saved: location.state?.saved }}
          aria-current={index === optionIndex ? 'page' : undefined}
          className={'branch-pill' + (index === optionIndex ? ' active' : '')}>
          <span className="branch-pill-head">
            <strong>{option.name}</strong>
            <span className="branch-badge">{option.difficulty}</span>
          </span>
          <span className="small">{option.summary}</span>
        </Link>)}
    </nav>
    {roadmap.clarifyingQuestions && roadmap.clarifyingQuestions.length > 0 && (
      <section className="refine-box" aria-label="Refine roadmap">
        <button type="button" className="refine-toggle" aria-expanded={refineOpen} onClick={() => setRefineOpen(v => !v)}>
          {refineOpen ? 'Hide clarifying questions' : 'Refine with questions'}
        </button>
        {refineOpen && (
          <div className="refine-body">
            <p className="small">Answer any of these to tailor the workflow and regenerate:</p>
            {roadmap.clarifyingQuestions.map(q => (
              <fieldset key={q.id} className="refine-q">
                <legend>{q.question}</legend>
                <div className="refine-options">
                  {q.options.map(opt => (
                    <button key={opt} type="button"
                      className={'chip' + (answers[q.question] === opt ? ' selected' : '')}
                      aria-pressed={answers[q.question] === opt}
                      onClick={() => setAnswers(prev => ({ ...prev, [q.question]: opt }))}>
                      {opt}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="form-actions">
              <button type="button" className="primary" disabled={refining || Object.keys(answers).length === 0} onClick={handleRefine}>
                {refining ? 'Regenerating…' : 'Regenerate with answers'}
              </button>
              {refining && <span className="spinner" aria-hidden="true"/>}
            </div>
            {refineError && <p role="alert" className="problem">{refineError}</p>}
          </div>
        )}
      </section>
    )}
    <PageControls currentPath={location.pathname}/>
    </div><div className="leaf workflow-main"><Masthead/><section aria-labelledby="chart-title" className="chart-section">
      <div className="wf-header">
        <div>
          <h2 id="chart-title"><mark>Workflow · {plan.name}</mark></h2>
          <p className="small">Drag nodes to arrange · Click any step to open its page · Click a branch label to switch paths</p>
        </div>
      </div>
      <WorkflowCanvas
        graph={graph}
        activeBranchId={plan.id}
        rememberedStageId={typeof last === 'string' ? last : null}
        onSelectBranch={handleSelectBranch}
        onOpenNode={handleOpenNode}
        onPositionsChange={handlePositionsChange}
        onResetLayout={handleResetLayout}
        fullscreen={fullscreen}
        onToggleFullscreen={() => setFullscreen(v => !v)}
      />
    </section></div>
  </>
}

function PalettePreview({ palette, selected, onSelect }: { palette: DesignPalette; selected: boolean; onSelect: () => void }) {
  const c = palette.colors
  return (
    <button type="button" className={'palette-card' + (selected ? ' selected' : '')} aria-pressed={selected} onClick={onSelect}>
      <div className="palette-preview" style={{ background: c.background, color: c.text, borderColor: c.primary }}>
        <div className="palette-bar" style={{ background: c.surface, borderColor: c.primary }}>
          <span style={{ color: c.primary, fontWeight: 700 }}>Preview</span>
          <span className="palette-btn" style={{ background: c.accent, color: c.surface }}>Action</span>
        </div>
        <div className="palette-swatches">
          {Object.entries(c).map(([label, hex]) => (
            <span key={label} className="swatch" title={`${label}: ${hex}`} style={{ background: hex }}/>
          ))}
        </div>
      </div>
      <strong>{palette.name}</strong>
      <small>{palette.fontPair}</small>
      <span className="small">{palette.rationale}</span>
    </button>
  )
}

function StagePage({ roadmap, index, stageIndex }: { roadmap: Roadmap; index: number; stageIndex: number }) {
  const plan = roadmap.plans[index]
  const stage = plan.stages[stageIndex]
  const previous = plan.stages[stageIndex - 1]
  const next = plan.stages[stageIndex + 1]
  const location = useLocation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const { projects, user, updateProject, updateProfile } = useNotebook()
  const cloudProject = projects.find(p => p.client_roadmap_id === roadmap.id)
  const checklistKey = `${plan.id}:${stage.id}`
  const context = location.state as { fromChart?: boolean; chartKey?: string; trigger?: string; saved?: boolean } | null
  const chart = chartPath(roadmap.id, plan.id)

  const [selectedIde, setSelectedIde] = useState(0)
  const [selectedPalette, setSelectedPalette] = useState<string | null>(
    () => cloudProject?.selected_palette ?? loadSelectedPalette(roadmap.id)
  )
  const [checks, setChecks] = useState<Record<string, boolean>>(
    () => cloudProject?.checklist_state?.[checklistKey] ?? loadChecklist(roadmap.id, plan.id, stage.id)
  )
  const [copiedEnv, setCopiedEnv] = useState(false)

  useEffect(() => {
    if (!user) return
    void updateProfile({ lastOpenedPath: location.pathname })
    if (cloudProject) {
      const nextRemembered = { ...(cloudProject.remembered_stages ?? {}), [plan.id]: stage.id }
      if (cloudProject.remembered_stages?.[plan.id] !== stage.id) {
        void updateProject(roadmap.id, { rememberedStages: nextRemembered })
      }
    }
  }, [user, location.pathname, roadmap.id, plan.id, stage.id])

  useLayoutEffect(() => {
    if (context?.chartKey && context.trigger) returnTargets.set(context.chartKey, context.trigger)
    rememberStage(roadmap.id, plan.id, stage.id)
    setSelectedIde(0)
    setSelectedPalette(cloudProject?.selected_palette ?? loadSelectedPalette(roadmap.id))
    setChecks(cloudProject?.checklist_state?.[checklistKey] ?? loadChecklist(roadmap.id, plan.id, stage.id))
    setCopiedEnv(false)
    heading.current?.focus()
  }, [roadmap.id, plan.id, stage.id, checklistKey, context?.chartKey, context?.trigger])

  function toggleCheck(item: string) {
    const updated = { ...checks, [item]: !checks[item] }
    setChecks(updated)
    saveChecklist(roadmap.id, plan.id, stage.id, updated)
    if (user && cloudProject) {
      void updateProject(roadmap.id, {
        checklistState: {
          ...(cloudProject.checklist_state ?? {}),
          [checklistKey]: updated,
        },
      })
    }
  }

  function copyEnvSnippet() {
    if (!stage.credentials?.length) return
    const snippet = stage.credentials.map(c => `${c.envVar}=your_${c.envVar.toLowerCase()}_here`).join('\n')
    navigator.clipboard?.writeText(snippet).then(() => {
      setCopiedEnv(true)
      setTimeout(() => setCopiedEnv(false), 2000)
    }).catch(() => {})
  }

  return <>
    <div className="leaf stage"><Masthead/><Link className="nav-link" to={chart} replace state={{ restoreStage: stage.id, saved: context?.saved }}
      onClick={event => {
        if (context?.fromChart && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
          event.preventDefault()
          navigate(-1)
        }
      }}>← Back to flowchart</Link>

      <header className="page-heading">
        <p className="overline">Plan {index + 1} · {plan.name} · Step {stageIndex + 1} of {plan.stages.length}</p>
        {roadmap.id.startsWith('fixture-') && <p><mark className="pink">Development fixture</mark></p>}
        <h1 tabIndex={-1} ref={heading}>{stage.title}</h1>
      </header>
      <section><h2><mark>What to do</mark></h2><p>{stage.action}</p></section>

      {stage.ideOptions && stage.ideOptions.length > 0 && (
        <section className="stage-widget">
          <h2><mark>Choose your coding platform</mark></h2>
          <div className="ide-tabs" role="tablist" aria-label="Development platforms">
            {stage.ideOptions.map((ide, idx) => (
              <button key={ide.name} type="button" role="tab" aria-selected={selectedIde === idx}
                className={'chip' + (selectedIde === idx ? ' selected' : '')}
                onClick={() => setSelectedIde(idx)}>
                {ide.name}
              </button>
            ))}
          </div>
          {stage.ideOptions[selectedIde] && (
            <div className="ide-panel" role="tabpanel">
              <p className="small"><strong>Best for:</strong> {stage.ideOptions[selectedIde].bestFor}</p>
              <ol>{stage.ideOptions[selectedIde].setupSteps.map((step, i) => <li key={i}>{step}</li>)}</ol>
            </div>
          )}
        </section>
      )}

      {stage.designPalettes && stage.designPalettes.length > 0 && (
        <section className="stage-widget">
          <h2><mark className="pink">Choose a UI/UX color palette</mark></h2>
          <div className="palette-grid">
            {stage.designPalettes.map((palette, idx) => (
              <PalettePreview key={palette.name} palette={palette}
                selected={(selectedPalette ?? stage.designPalettes![0].name) === palette.name}
                onSelect={() => {
                  setSelectedPalette(palette.name)
                  saveSelectedPalette(roadmap.id, palette.name)
                  if (user) {
                    void updateProject(roadmap.id, { selectedPalette: palette.name })
                  }
                }}/>
            ))}
          </div>
        </section>
      )}

      <section><h2><mark className="pink">Tools</mark></h2>
        {stage.tools.length ? <ul>{stage.tools.map((tool, n) => <li key={n}>{tool.name}</li>)}</ul> : <p>No specific tools listed for this step.</p>}
      </section>
      <section><h2><mark>Why these tools</mark></h2><p>{stage.why}</p></section>
    </div><div className="leaf stage"><Masthead/>
      {stage.credentials && stage.credentials.length > 0 && (
        <section className="stage-widget">
          <h2><mark>Required keys &amp; .env setup</mark></h2>
          <ul className="cred-list">
            {stage.credentials.map(cred => (
              <li key={cred.envVar}>
                <code>{cred.envVar}</code> ({cred.provider}{cred.required ? '' : ' · optional'}) — {cred.howToGet}
              </li>
            ))}
          </ul>
          <button type="button" className="chip" onClick={copyEnvSnippet}>
            {copiedEnv ? 'Copied .env template!' : 'Copy .env template'}
          </button>
        </section>
      )}

      {stage.checklist && stage.checklist.length > 0 && (
        <section className="stage-widget">
          <h2><mark>Step checklist</mark></h2>
          <ul className="checklist">
            {stage.checklist.map(item => (
              <li key={item}>
                <label>
                  <input type="checkbox" checked={Boolean(checks[item])} onChange={() => toggleCheck(item)}/>
                  <span>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section><h2><mark className="pink">Cost and limits</mark></h2>
        <p>{plan.costSummary}</p>
        {!!stage.tools.length && <ul>{stage.tools.map((tool, n) => <li key={n}>
          <strong>{tool.name} · {costLabels[tool.costStatus]}</strong> {tool.costNote}
          {tool.sourceUrl?.startsWith('https://') && <> <a href={tool.sourceUrl} target="_blank" rel="noreferrer">Source</a></>}
          {tool.checkedAt && <small> · Checked {tool.checkedAt}</small>}
        </li>)}</ul>}
      </section>
      <section className="done"><h2>Done when</h2><p>{stage.doneWhen}</p></section>
      <nav className="stage-nav" aria-label="Stage navigation">
        {previous ? <Link className="nav-link" replace state={{ ...context, turnBack: true }} to={stagePath(roadmap.id, plan.id, previous.id)}>← Previous</Link> : <button disabled>← Previous</button>}
        {next ? <Link className="nav-link" replace state={{ ...context, turnBack: false }} to={stagePath(roadmap.id, plan.id, next.id)}>Next →</Link> : <button disabled>Next →</button>}
      </nav>
      <PageControls currentPath={location.pathname}/>
    </div>
  </>
}
