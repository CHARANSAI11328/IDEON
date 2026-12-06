import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotebook } from './notebookStore'
import { errors, fixtureMode, generate, lengthOf, offlineMessage } from './roadmap'
import { Arrow, BoxOutline, chartPath, Masthead, PageControls, tones } from './shared'

export default function NewProjectPage() {
  const { draft, saveCloudDraft, saveProject, updateProfile } = useNotebook()
  const [idea, setIdea] = useState(draft)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const submitting = useRef(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const navigate = useNavigate()
  const length = lengthOf(idea)

  useEffect(() => {
    if (draft && !idea) setIdea(draft)
  }, [draft])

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
      void saveCloudDraft(idea)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [idea, saveCloudDraft])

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
      await saveProject(roadmap)
      await saveCloudDraft('')
      const dest = chartPath(roadmap.id, roadmap.plans[0].id)
      await updateProfile({ lastOpenedPath: dest })
      navigate(dest)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : errors[503])
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <>
      <div className="leaf">
        <Masthead />
        <PageControls currentPath="/notebook/new" pageNumber={2} />
        <header className="cover">
          <h1>IDEON</h1>
          <p>Start a New Project</p>
        </header>
        <div className="intro">
          <section>
            <h2>
              <mark>Three build paths</mark>
            </h2>
            <p>
              Describe your idea once and IDEON writes beginner, intermediate, and advanced
              approaches into your notebook.
            </p>
          </section>
          <section>
            <h2>
              <mark>Saved to your index</mark>
            </h2>
            <p>
              Your new project gets its own numbered pages, tool cost notes, palettes, and stage
              checklists.
            </p>
          </section>
        </div>
        <figure className="worked">
          <figcaption>
            <mark className="pink">Example flow</mark> <span>Campus lost and found</span>
          </figcaption>
          <div className="mini">
            {['Item found', 'Log at the desk', 'Check the claim', 'Return the item'].map(
              (title, index) => (
                <Fragment key={title}>
                  {index > 0 && <Arrow />}
                  <span className={'node example-box ' + tones[index]}>
                    <BoxOutline />
                    <span>{title}</span>
                  </span>
                </Fragment>
              )
            )}
          </div>
        </figure>
      </div>

      <div className="leaf">
        <Masthead />
        <section className="write">
          <form onSubmit={submit}>
            <h2>
              <label htmlFor="idea">
                <mark>Write your project idea</mark>
              </label>
            </h2>
            <p id="idea-help">What do you want to make, and who is it for?</p>
            <textarea
              id="idea"
              ref={input}
              rows={5}
              value={idea}
              readOnly={pending}
              aria-describedby={'idea-help idea-length' + (error ? ' generation-error' : '')}
              aria-invalid={error === errors[400] || undefined}
              placeholder="I want to build a campus lost-and-found service so students can reclaim their belongings…"
              onChange={(event) => {
                setIdea(event.target.value)
                setError('')
              }}
            />
            <div className="form-actions">
              <button className="primary" disabled={pending || (!online && !fixtureMode)}>
                {pending
                  ? 'Writing pages…'
                  : error && error !== errors[400]
                    ? 'Retry generation'
                    : 'Generate Plans'}
              </button>
              <span
                id="idea-length"
                aria-live="polite"
                className={length > 1500 ? 'problem' : 'small'}
              >
                {length.toLocaleString()} / 1,500
              </span>
            </div>
            {pending && (
              <p role="status" className="loading-status">
                <span className="spinner" aria-hidden="true" /> Your plans are being written.
              </p>
            )}
            {!online && !fixtureMode && <p role="status">{offlineMessage}</p>}
            {error && (
              <p id="generation-error" role="alert" className="problem">
                {error}
              </p>
            )}
            {fixtureMode && (
              <p className="small">
                <mark className="pink">Development fixture</mark> Generates sample plans locally.
              </p>
            )}
          </form>
        </section>
        <PageControls currentPath="/notebook/new" pageNumber={2} />
      </div>
    </>
  )
}
