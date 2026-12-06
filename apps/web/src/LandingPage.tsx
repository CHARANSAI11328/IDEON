import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import notebook from './notebook.png'
import { useNotebook } from './notebookStore'
import { usePwaInstall } from './pwa'
import { Arrow, BoxOutline, tones } from './shared'

export default function LandingPage() {
  const { authReady, user, profile } = useNotebook()
  const { canInstall, installApp } = usePwaInstall()

  return (
    <main className="landing" tabIndex={-1}>
      <section className="closed landing-hero">
        <img
          src={notebook}
          alt="Dark blue IDEON notebook by K. Charan Sai"
          fetchPriority="high"
        />
        <div className="landing-cover-copy">
          <p className="landing-eyebrow">Personal Project Planning</p>
          <h1>IDEON</h1>
          <p className="landing-tagline">The Planning Notes for Projects</p>
          <p className="landing-lead">
            Turn any rough project idea into three practical build paths inside your own private
            notebook—complete with a personal contents index, numbered pages, tool cost notes,
            design palettes, and saved stage checklists.
          </p>

          <div className="landing-actions">
            {authReady && user ? (
              <>
                <Link className="cta-primary" to="/notebook">
                  Open {profile?.display_name ? `${profile.display_name}’s` : 'my'} notebook{' '}
                  <span aria-hidden="true">→</span>
                </Link>
                <Link className="cta-secondary" to="/notebook/new">
                  Start a new project
                </Link>
              </>
            ) : (
              <>
                <Link className="cta-primary" to="/auth?mode=signup">
                  Create your notebook <span aria-hidden="true">→</span>
                </Link>
                <Link className="cta-secondary" to="/auth?mode=login">
                  Log in
                </Link>
              </>
            )}
            {canInstall && (
              <button type="button" className="cta-secondary" onClick={() => void installApp()}>
                Install app
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="landing-sheet-wrap" aria-label="Inside the notebook">
        <div className="sheet landing-preview-sheet">
          <div className="leaf">
            <p className="overline">How IDEON works</p>
            <h2>
              <mark>One private notebook for all your projects</mark>
            </h2>
            <ol className="landing-steps">
              <li>
                <strong>1. Write your idea</strong> — Describe what you want to build and who it
                is for.
              </li>
              <li>
                <strong>2. Compare three approaches</strong> — Beginner, intermediate, and
                advanced paths with honest tool cost and tradeoff notes.
              </li>
              <li>
                <strong>3. Turn the pages as you build</strong> — Every project gets its own
                contents entry, numbered pages, palette choices, and saved checklist progress.
              </li>
            </ol>

            <div className="landing-index-sample" aria-label="Sample contents page">
              <p className="index-sample-title">CHARAN’S PROJECT NOTEBOOK · Contents</p>
              <div className="index-row">
                <span>01 Campus Lost &amp; Found</span>
                <span className="index-dots" aria-hidden="true" />
                <span>03</span>
              </div>
              <div className="index-row sub">
                <span>Approach one · Setup &amp; tools</span>
                <span className="index-dots" aria-hidden="true" />
                <span>04</span>
              </div>
              <div className="index-row">
                <span>02 Portfolio Website</span>
                <span className="index-dots" aria-hidden="true" />
                <span>12</span>
              </div>
            </div>
          </div>

          <div className="leaf">
            <p className="overline">Notebook preview</p>
            <h2>
              <mark className="pink">Worked example · Campus lost and found</mark>
            </h2>
            <p className="small">
              Every approach opens as a clear step-by-step flowchart. Click any stage to turn to
              its dedicated page.
            </p>
            <div className="mini landing-mini">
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
            <div className="landing-benefits">
              <div>
                <strong>Private by default</strong>
                <p className="small">
                  Your projects, drafts, and progress belong only to your account.
                </p>
              </div>
              <div>
                <strong>Pick up where you left off</strong>
                <p className="small">
                  IDEON remembers your last opened page across desktop spreads and mobile.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
