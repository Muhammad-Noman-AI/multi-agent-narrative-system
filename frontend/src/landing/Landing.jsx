import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { landingCopy, SAMPLE_LINES } from './content'
import { story } from './story-state'
import { LANGUAGES, setLanguage, useLanguage } from '../i18n/i18n'
import './landing.css'

// WebGL is heavy: the scene loads after the text is on screen, in its own chunk.
const LandingScene = lazy(() => import('./scene.jsx'))

const SIGNUP = '/signup?next=/play' // no anonymous trial: Try now starts with an account
const LOGIN = '/login'
const STUDIO = '/signup?next=/studio'

/** Renders nothing if the 3D scene throws (no WebGL, lost context…): the page still works. */
class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Fades its children in once they scroll into view (no motion with reduced motion). */
function Reveal({ children, delay = 0, as: Tag = 'div', className = '' }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown(true), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag ref={ref} className={`lp-reveal${shown ? ' is-shown' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  )
}

function TryNow({ label }) {
  return (
    <a href={SIGNUP} className="lp-cta">
      {label} <ArrowRight size={16} strokeWidth={1.75} aria-hidden />
    </a>
  )
}

function LanguagePicker({ label }) {
  const lang = useLanguage()
  return (
    <label className="lp-lang">
      <span className="lp-sr">{label}</span>
      <select value={lang} onChange={(e) => setLanguage(e.target.value)}>
        {LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select>
    </label>
  )
}

export default function Landing() {
  const t = landingCopy(useLanguage())
  const storyRef = useRef(null)
  const [webgl, setWebgl] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [sceneActive, setSceneActive] = useState(true)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    document.title = 'Unscripted — Live AI Street Theatre'
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onMq = () => setReduced(mq.matches)
    mq.addEventListener('change', onMq)
    // The scene draws its labels with the page fonts: wait for them, then mount it.
    let cancelled = false
    ;(document.fonts?.ready ?? Promise.resolve()).then(() => { if (!cancelled) setWebgl(hasWebGL()) })

    let frame = 0
    const update = () => {
      frame = 0
      const el = storyRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const span = rect.height - window.innerHeight
      story.progress = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0
      setScrolled(window.scrollY > 24)
      // Stop rendering once the story has scrolled away (the rest of the page covers it).
      setSceneActive(rect.bottom > 0)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    const onPointer = (e) => {
      story.pointerX = (e.clientX / window.innerWidth) * 2 - 1
      story.pointerY = (e.clientY / window.innerHeight) * 2 - 1
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    window.addEventListener('pointermove', onPointer, { passive: true })
    return () => {
      cancelled = true
      mq.removeEventListener('change', onMq)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('pointermove', onPointer)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  // Text alternates sides so each chapter's object sits in the free half (see STOPS in scene.jsx).
  const sides = ['right', 'left', 'right', 'left', 'right']

  return (
    <div className="lp">
      <a href="#main" className="lp-skip">Skip to content</a>

      {/* 3D stage behind the story; a soft light pool when WebGL isn't available */}
      <div className="lp-stage" aria-hidden>
        <div className="lp-stage-fallback" />
        {webgl && (
          <SceneBoundary>
            <Suspense fallback={null}>
              <LandingScene active={sceneActive} reduced={reduced} />
            </Suspense>
          </SceneBoundary>
        )}
        <div className="lp-vignette" />
      </div>
      <div className="lp-grain" aria-hidden />

      <header className={`lp-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="lp-wrap lp-header-row">
          <a href="#top" className="lp-logo" aria-label="Unscripted">
            <img src="/brand/logo.webp" alt="Unscripted" width="164" height="36" />
          </a>
          <nav className="lp-nav" aria-label="Page sections">
            <a href="#story">{t.nav.story}</a>
            <a href="#languages">{t.nav.languages}</a>
            <a href="#studio">{t.nav.studio}</a>
            <a href="#faq">{t.nav.faq}</a>
          </nav>
          <div className="lp-header-actions">
            <LanguagePicker label={t.footer.language} />
            <a href={LOGIN} className="lp-link">{t.nav.login}</a>
            <TryNow label={t.nav.tryNow} />
          </div>
        </div>
      </header>

      <main id="main">
        <div id="top" />
        {/* ---------------- the story: scroll drives the camera ---------------- */}
        <section ref={storyRef} id="story" className="lp-story" aria-label="Unscripted">
          <div className="lp-wrap lp-chapter is-hero">
            <div className="lp-hero-copy">
              <Reveal><p className="lp-eyebrow">{t.hero.eyebrow}</p></Reveal>
              <Reveal delay={80}>
                <h1 className="lp-h1">{t.hero.title} <em>{t.hero.accent}</em></h1>
              </Reveal>
              <Reveal delay={160}><p className="lp-lead">{t.hero.sub}</p></Reveal>
              <Reveal delay={240}>
                <div className="lp-actions">
                  <TryNow label={t.nav.tryNow} />
                  <a href={LOGIN} className="lp-link is-underlined">{t.nav.login}</a>
                </div>
              </Reveal>
              <Reveal delay={320}><p className="lp-mono-foot">{t.hero.foot}</p></Reveal>
            </div>
          </div>

          {t.chapters.map((c, i) => (
            <div key={c.label} id={i === 4 ? 'studio' : undefined}
              className={`lp-wrap lp-chapter${sides[i] === 'right' ? ' is-right' : ''}`}>
              <article className="lp-chapter-copy">
                <Reveal>
                  <p className="lp-eyebrow"><span className="lp-accent">0{i + 1}</span><span className="lp-slash">/</span>{c.label}</p>
                </Reveal>
                <Reveal delay={80}><h2 className="lp-h2">{c.title}</h2></Reveal>
                <Reveal delay={150}><p className="lp-body">{c.text}</p></Reveal>
                <Reveal delay={220}>
                  <ul className="lp-points">
                    {c.points.map((p) => <li key={p}><span className="lp-bullet" aria-hidden />{p}</li>)}
                  </ul>
                </Reveal>
              </article>
            </div>
          ))}
        </section>

        {/* ---------------- the rest scrolls over a solid background ---------------- */}
        <div className="lp-after">
          <div className="lp-after-fade" aria-hidden />

          <section id="languages" className="lp-wrap lp-split lp-section">
            <Reveal>
              <p className="lp-eyebrow">{t.languages.eyebrow}</p>
              <h2 className="lp-h2 is-wide">{t.languages.title}</h2>
              <p className="lp-body">{t.languages.intro}</p>
            </Reveal>
            <dl className="lp-rows">
              {SAMPLE_LINES.map(([lang, line], i) => (
                <Reveal key={lang} delay={i * 60}>
                  <div className="lp-row">
                    <dt>{lang}</dt>
                    <dd lang={['en', 'en', 'hi', 'es', 'id', 'ja'][i]}>{line}</dd>
                  </div>
                </Reveal>
              ))}
            </dl>
          </section>

          <section className="lp-band">
            <div className="lp-wrap lp-section">
              <Reveal>
                <p className="lp-eyebrow">{t.steps.eyebrow}</p>
                <h2 className="lp-h2 is-wide">{t.steps.title}</h2>
              </Reveal>
              <ol className="lp-steps">
                <span className="lp-steps-rule" aria-hidden />
                {t.steps.items.map(([title, text], i) => (
                  <Reveal key={title} as="li" delay={i * 90}>
                    <span className="lp-step-num">{i + 1}</span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </Reveal>
                ))}
              </ol>
            </div>
          </section>

          <section id="faq" className="lp-wrap lp-split lp-section">
            <Reveal>
              <p className="lp-eyebrow">{t.faq.eyebrow}</p>
              <h2 className="lp-h2 is-wide">{t.faq.title}</h2>
            </Reveal>
            <dl className="lp-faq">
              {t.faq.items.map(([q, a], i) => (
                <Reveal key={q} delay={i * 60}>
                  <div className="lp-faq-item">
                    <dt>{q}</dt>
                    <dd>{a}</dd>
                  </div>
                </Reveal>
              ))}
            </dl>
          </section>

          <section className="lp-final">
            <div className="lp-wrap lp-section">
              <Reveal>
                <h2 className="lp-h1 is-final">{t.final.title} <em>{t.final.accent}</em></h2>
                <p className="lp-lead">{t.final.sub}</p>
                <div className="lp-actions">
                  <TryNow label={t.nav.tryNow} />
                  <a href={LOGIN} className="lp-link is-underlined">{t.nav.login}</a>
                </div>
              </Reveal>
            </div>
          </section>

          <footer className="lp-footer">
            <div className="lp-wrap lp-footer-row">
              <div>
                <img src="/brand/logo.webp" alt="Unscripted" width="146" height="32" loading="lazy" className="lp-footer-logo" />
                <p className="lp-small">© 2026 {t.footer.rights}</p>
              </div>
              <nav className="lp-footer-nav" aria-label="Footer">
                <a href={SIGNUP}>{t.footer.player}</a>
                <a href={STUDIO}>{t.footer.studio}</a>
                <a href={LOGIN}>{t.nav.login}</a>
                <LanguagePicker label={t.footer.language} />
              </nav>
            </div>
          </footer>
        </div>
      </main>
    </div>
  )
}
