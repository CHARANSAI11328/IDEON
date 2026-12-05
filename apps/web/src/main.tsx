import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import notebook from './notebook.png'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, matchPath, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/caveat/latin-700.css'
import { errors, fixtureMode, generate, lengthOf, offlineMessage } from './roadmap'
import { Arrow, BoxOutline, chartPath, Masthead, Missing, stagePattern, tones } from './shared'
import { clearDraft, latestRoadmap, loadDraft, saveDraft, saveRoadmap } from './storage'
import './style.css'

const RoadmapPage = lazy(() => import('./RoadmapView'))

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

function Home() {
  const [idea, setIdea] = useState(() => loadDraft())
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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveDraft(idea)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [idea])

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
      clearDraft()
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
        <p>Write your idea, compare the plans, then open any step for setup, design palettes, tools, and a checklist.</p>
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
          <span id="idea-length" aria-live="polite" className={length > 1500 ? 'problem' : 'small'}>{length.toLocaleString()} / 1,500</span>
        </div>
        {pending && <p role="status" className="loading-status"><span className="spinner" aria-hidden="true"/> Your plans are being written.</p>}
        {!online && !fixtureMode && <p role="status">{offlineMessage}</p>}
        {error && <p id="generation-error" role="alert" className="problem">{error}</p>}
        {fixtureMode && <p className="small"><mark className="pink">Development fixture</mark> Generates sample plans locally.</p>}
      </form>
      {last ? <p><Link to={chartPath(last.id, last.plans[0].id)}>Open your latest saved roadmap</Link></p>
        : <p className="small">No saved roadmaps on this device yet. Write an idea above to create your first three plans.</p>}</section></div>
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
    <Route path="*" element={<main className="sheet" tabIndex={-1}>
      <Suspense fallback={<div className="leaf missing"><Masthead/><p role="status">Opening notebook page…</p></div>}>
        <Routes>
          <Route path="/notes" element={<Home/>}/>
          <Route path="/roadmaps/:id/plans/:planId" element={<RoadmapPage/>}/>
          <Route path={stagePattern} element={<RoadmapPage detail/>}/>
          <Route path="*" element={<Missing/>}/>
        </Routes>
      </Suspense>
    </main>}/>
  </Routes>
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(console.error)
  })
}
