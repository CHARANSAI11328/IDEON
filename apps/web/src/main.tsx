import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import notebook from './notebook.png'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, matchPath, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/caveat/latin-700.css'
import { errors, fixtureMode, generate, lengthOf, offlineMessage, type Roadmap, type Tool } from './roadmap'
import { latestRoadmap, loadRoadmap, rememberedStage, rememberStage, saveRoadmap } from './storage'
import './style.css'

const chartPath = (id: string, planId: string) => '/roadmaps/' + id + '/plans/' + planId
const stagePath = (id: string, planId: string, stageId: string) => chartPath(id, planId) + '/stages/' + stageId
const stagePattern = '/roadmaps/:id/plans/:planId/stages/:stageId'
const returnTargets = new Map<string, string>()
const tones = ['blue', 'mint', 'yellow', 'lilac']
const costLabels: Record<Tool['costStatus'], string> = {
  free_local: 'Free locally', free_tier: 'Free tier', paid: 'Paid', unverified: 'Cost unverified',
}

function Arrow({ delay = 0 }: { delay?: number }) {
  return <svg className="arrow" style={{ animationDelay: delay + 'ms' }} width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <path className="arrow-ink" pathLength="1" d="M16 1c-1 8 1.5 15 .2 28m-6-7 6 7 5.5-7.3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

function BoxOutline() {
  return <svg className="box-outline" viewBox="0 0 360 76" preserveAspectRatio="none" aria-hidden="true">
    <path d="M14 2.5C96 1 260 1 344 2.5Q358 2 358 15L357 61Q358 74 344 74L16 74.5Q2 73 2 63L2.5 16Q2 3 14 2.5Z" />
  </svg>
}

function ClosedBook() {
  return <main className="closed" tabIndex={-1}>
    <img src={notebook} alt="Dark blue IDEON notebook by K. Charan Sai" fetchPriority="high"/>
    <section>
      <h1>IDEON</h1>
      <p>The Planning Notes for Projects</p>
      <Link to="/notes">Open Notes <span aria-hidden="true">→</span></Link>
    </section>
  </main>
}

function Masthead() {
  return <div className="mast" aria-hidden="true">
    <svg viewBox="0 0 36 44" width="32" height="40" fill="none" stroke="#b78018" strokeWidth="1.5" strokeLinecap="round">
      <path d="M13 32c0-6-6-7-6-14a11 11 0 0 1 22 0c0 7-6 8-6 14zM14 35h8m-7 3h6m-5 3h4M18 1v3M3 6l3 3M1 18h3m28 0h3M30 9l3-3M4 30l3-3m22 0 3 3"/>
    </svg>
    <span><b>IDEON</b>planning notes for projects</span><i/>Project Notebook
  </div>
}

function Home() {
  const [idea, setIdea] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const submitting = useRef(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const navigate = useNavigate()
  const last = latestRoadmap()
  const length = lengthOf(idea)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (submitting.current) return
    if (length < 12 || length > 1500) {
      setError(errors[400])
      input.current?.focus()
      return
    }
    if (!online && !fixtureMode) return
    submitting.current = true
    setPending(true)
    setError('')
    try {
      const roadmap = await generate(idea.trim())
      const saved = saveRoadmap(roadmap)
      navigate(chartPath(roadmap.id, roadmap.plans[0].id), { state: { saved } })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : errors[503])
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return <>
    <div className="leaf"><Masthead/><header className="cover">
      <h1>IDEON</h1>
      <p>The Planning Notes for Projects</p>
    </header>
    <div className="intro">
      <section>
        <h2><mark>What is IDEON?</mark></h2>
        <p>A planning notebook that turns your project idea into three practical ways to build it.</p>
      </section>
      <section>
        <h2><mark>How it works</mark></h2>
        <p>Write your idea, compare the plans, then open any step for the tools and a checklist for finishing it.</p>
      </section>
    </div>
    <figure className="worked">
      <figcaption><mark className="pink">Worked example</mark> <span>Campus lost and found</span></figcaption>
      <div className="mini">
        {['Item found', 'Log at the desk', 'Check the claim', 'Return the item'].map((title, index) =>
          <Fragment key={title}>{index > 0 && <Arrow />}<span className={'node example-box ' + tones[index]}><BoxOutline/><span>{title}</span></span></Fragment>)}
      </div>
    </figure>
    <Link className="close-book nav-link" to="/">← Close notes</Link></div><div className="leaf"><Masthead/><section className="write">
      <form onSubmit={submit}>
        <h2><label htmlFor="idea"><mark>Write your project idea</mark></label></h2>
        <p id="idea-help">What do you want to make, and who is it for?</p>
        <textarea id="idea" ref={input} rows={4} value={idea} readOnly={pending}
          aria-describedby={'idea-help idea-length' + (error ? ' generation-error' : '')}
          aria-invalid={error === errors[400] || undefined}
          placeholder="I want to build a campus lost-and-found service so students can reclaim their belongings…"
          onChange={event => { setIdea(event.target.value); setError('') }}/>
        <div className="form-actions">
          <button className="primary" disabled={pending || (!online && !fixtureMode)}>
            {pending ? 'Generating plans…' : error && error !== errors[400] ? 'Retry generation' : 'Generate Plans'}
          </button>
          <span id="idea-length" className={length > 1500 ? 'problem' : 'small'}>{length.toLocaleString()} / 1,500</span>
        </div>
        {pending && <p role="status">Your plans are being written.</p>}
        {!online && !fixtureMode && <p role="status">{offlineMessage}</p>}
        {error && <p id="generation-error" role="alert" className="problem">{error}</p>}
        {fixtureMode && <p className="small"><mark className="pink">Development fixture</mark> Generates sample plans locally.</p>}
      </form>
      {last && <p><Link to={chartPath(last.id, last.plans[0].id)}>Open your latest saved roadmap</Link></p>}</section></div>
  </>
}

function NotebookLink() {
  return <Link className="nav-link" to="/notes">← IDEON notebook</Link>
}

function Missing() {
  return <div className="leaf missing"><Masthead/><NotebookLink/><h1>This page isn’t available</h1>
    <p>The requested roadmap, plan, or stage couldn’t be found on this device. Saved plans are stored in the browser where they were generated.</p>
    <Link to="/notes">Go to the notebook</Link></div>
}

function RoadmapPage({ detail = false }: { detail?: boolean }) {
  const { id, planId, stageId } = useParams()
  const roadmap = id ? loadRoadmap(id) : null
  const plan = roadmap?.plans.find(item => item.id === planId)
  if (!roadmap || !plan) return <Missing/>
  const index = roadmap.plans.indexOf(plan)
  const stageIndex = plan.stages.findIndex(stage => stage.id === stageId)
  if (detail && stageIndex < 0) return <Missing/>
  return detail ? <StagePage roadmap={roadmap} index={index} stageIndex={stageIndex}/> :
    <Flowchart roadmap={roadmap} index={index}/>
}

function Flowchart({ roadmap, index }: { roadmap: Roadmap; index: number }) {
  const location = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const plan = roadmap.plans[index]
  const last = rememberedStage(roadmap.id, plan.id)
  useLayoutEffect(() => {
    const state = location.state as { restoreStage?: string; saved?: boolean } | null
    const lastStage = rememberedStage(roadmap.id, plan.id)
    const previous = returnTargets.get(location.key) ?? state?.restoreStage ?? (location.state?.switchPlan ? null : lastStage)
    returnTargets.delete(location.key)
    const target = typeof previous === 'string' ? document.getElementById('stage-' + previous) : null
    if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'nearest' }) }
    else if (location.state?.switchPlan !== true) heading.current?.focus()
  }, [location.key, location.state, roadmap.id, plan.id])

  return <>
    <div className="leaf"><Masthead/><NotebookLink/>
    <header className="page-heading">
      <p className="overline">Project roadmap {roadmap.id.startsWith('fixture-') && <mark className="pink">Development fixture</mark>}</p>
      <h1 ref={heading} tabIndex={-1}>{roadmap.title}</h1>
      <p className="project-idea">{roadmap.idea}</p>
      {location.state?.saved === false && <p role="status" className="problem">Browser storage is unavailable. This roadmap is available until you close or reload this page.</p>}
    </header>
    <nav className="choices" aria-label="Plan choices">
      {roadmap.plans.map((option, optionIndex) =>
        <Link key={option.id} to={chartPath(roadmap.id, option.id)} replace
          state={{ switchPlan: true, saved: location.state?.saved }}
          aria-current={index === optionIndex ? 'page' : undefined} className={'choice ' + tones[optionIndex]}>
          <span className="choice-number">Plan {optionIndex + 1}</span>
          <strong>{option.name}</strong>
          <span>{option.difficulty}</span>
          <span><b>Cost</b> {option.costSummary}</span>
          <span><b>Tradeoff</b> {option.tradeoff}</span>
        </Link>)}
    </nav>
    </div><div className="leaf"><Masthead/><section aria-labelledby="chart-title" className="chart-section">
      <h2 id="chart-title"><mark>Plan {index + 1} · {plan.name}</mark></h2>
      <p>{plan.summary} Open a step for details.</p>
      <ol className="flow" key={plan.id}>
        <li><span className="node terminal mint">Start</span></li>
        {plan.stages.map((stage, step) => <li key={stage.id}>
          <Arrow delay={step * 170}/>
          <Link id={'stage-' + stage.id} className={'node process ' + tones[step % tones.length]}
            style={{ animationDelay: step * 170 + 80 + 'ms' }}
            to={stagePath(roadmap.id, plan.id, stage.id)} state={{ fromChart: true, chartKey: location.key, trigger: stage.id, saved: location.state?.saved }}>
            <BoxOutline/>
            <span className="process-copy"><small>Step {step + 1}{last === stage.id && ' · Last opened'}</small>{stage.title}</span>
            <svg className="detail-arrow" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M4 12q7 .5 15-.5m-6-5 6 5-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </Link>
        </li>)}
        <li><Arrow delay={plan.stages.length * 170}/><span className="node terminal lilac" style={{ animationDelay: plan.stages.length * 170 + 80 + 'ms' }}>Finish</span></li>
      </ol></section></div>
  </>
}

function StagePage({ roadmap, index, stageIndex }: { roadmap: Roadmap; index: number; stageIndex: number }) {
  const plan = roadmap.plans[index]
  const stage = plan.stages[stageIndex]
  const previous = plan.stages[stageIndex - 1]
  const next = plan.stages[stageIndex + 1]
  const location = useLocation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const context = location.state as { fromChart?: boolean; chartKey?: string; trigger?: string; saved?: boolean } | null
  const chart = chartPath(roadmap.id, plan.id)

  useLayoutEffect(() => {
    if (context?.chartKey && context.trigger) returnTargets.set(context.chartKey, context.trigger)
    rememberStage(roadmap.id, plan.id, stage.id)
    heading.current?.focus()
  }, [roadmap.id, plan.id, stage.id, context?.chartKey, context?.trigger])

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
      <section><h2><mark className="pink">Tools</mark></h2>
        {stage.tools.length ? <ul>{stage.tools.map((tool, n) => <li key={n}>{tool.name}</li>)}</ul> : <p>No specific tools listed for this step.</p>}
      </section>
      <section><h2><mark>Why these tools</mark></h2><p>{stage.why}</p></section>
    </div><div className="leaf stage"><Masthead/><section><h2><mark className="pink">Cost and limits</mark></h2>
        <p>{plan.costSummary}</p>
        {!!stage.tools.length && <ul>{stage.tools.map((tool, n) => <li key={n}>
          <strong>{tool.name} · {costLabels[tool.costStatus]}</strong> {tool.costNote}
          {tool.sourceUrl?.startsWith('https://') && <> <a href={tool.sourceUrl}>Source</a></>}
          {tool.checkedAt && <small> · Checked {tool.checkedAt}</small>}
        </li>)}</ul>}
      </section>
      <section className="done"><h2>Done when</h2><p>{stage.doneWhen}</p></section>
      <nav className="stage-nav" aria-label="Stage navigation">
        {previous ? <Link className="nav-link" replace state={{ ...context, turnBack: true }} to={stagePath(roadmap.id, plan.id, previous.id)}>← Previous</Link> : <button disabled>← Previous</button>}
        {next ? <Link className="nav-link" replace state={{ ...context, turnBack: false }} to={stagePath(roadmap.id, plan.id, next.id)}>Next →</Link> : <button disabled>Next →</button>}
      </nav>
    </div>
  </>
}

function pageDepth(path: string) {
  if (path === '/') return 0
  if (path === '/notes') return 1
  return matchPath(stagePattern, path) ? 3 : 2
}

function App() {
  const location = useLocation()
  const [visible, setVisible] = useState(location)
  const active = useRef<ViewTransition | null>(null)

  useLayoutEffect(() => {
    if (visible.key === location.key) return
    active.current?.skipTransition()
    const from = pageDepth(visible.pathname)
    const to = pageDepth(location.pathname)
    const backwards = to < from || (to === from && location.state?.turnBack)
    const root = document.documentElement
    root.dataset.turn = backwards ? 'back' : 'forward'
    root.dataset.binding = from === 0 || to === 0 ? 'cover' : 'paper'
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(location)
      return
    }

    let current = true
    const transition = document.startViewTransition(() => {
      if (current) flushSync(() => setVisible(location))
    })
    active.current = transition
    return () => { current = false }
  }, [location, visible])

  useLayoutEffect(() => {
    if (visible.pathname === '/' || visible.pathname === '/notes') {
      window.scrollTo(0, 0)
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
    }
  }, [visible.key, visible.pathname])

  return <Routes location={visible}>
    <Route path="/" element={<ClosedBook/>}/>
    <Route path="*" element={<main className="sheet" tabIndex={-1}><Routes>
      <Route path="/notes" element={<Home/>}/>
      <Route path="/roadmaps/:id/plans/:planId" element={<RoadmapPage/>}/>
      <Route path={stagePattern} element={<RoadmapPage detail/>}/>
      <Route path="*" element={<Missing/>}/>
    </Routes></main>}/>
  </Routes>
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(console.error)
  })
}
