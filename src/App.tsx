import { AsciiWindow } from './ascii/AsciiWindow'
import { EmailLink } from './components/EmailLink'
import { NextLink } from './components/NextLink'
import { ProjectMedia } from './components/ProjectMedia'
import { Title } from './components/Title'
import { TypedName } from './components/TypedName'
import { ACTIVITIES, EMAIL, HERO, LINKS, PROJECTS, TEACHING, WORK } from './content'
import { useGridSnap } from './layout/gridSnap'
import { useSectionRoutes } from './layout/useSectionRoutes'
import { usePauseWhenAway } from './layout/usePauseWhenAway'


// Each section is a room with a round window onto its own scene: the text on
// one side, the window on the other, alternating down the page. The window
// stays in view while its section's content scrolls past. The words all come
// from content.ts; see docs/architecture.md for how the page fits together.
export default function App() {
  useGridSnap()
  useSectionRoutes()
  const hintRef = usePauseWhenAway<HTMLAnchorElement>()
  return (
    <>
      <div className="wall" aria-hidden="true" />

      <header className="topbar">
        <a className="mark" href="/" aria-label="Ryan Duong, back to home">
          RD
        </a>
        <nav className="nav">
          <a href="/">home</a>
          <a href="/experience">experience</a>
          <a href="/projects">projects</a>
          <a href="/blogs">blogs</a>
        </nav>
      </header>

      <main>
        <section id="home" className="room room--hero">
          <div className="room__text hero">
            <div className="hero__card">
              <TypedName className="hero__name" text={HERO.name} />
              <p className="hero__studies">{HERO.studies}</p>
              <p className="hero__lede">{HERO.lede}</p>
              <ul className="links">
                {LINKS.map((l) => (
                  <li key={l.label}>
                    {l.href.startsWith('mailto:') ? (
                      <EmailLink email={EMAIL} label={l.label} />
                    ) : (
                      <a href={l.href} target="_blank" rel="noreferrer">
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <a className="hint" href="/experience" ref={hintRef}>
              :&#41; shall we get started? <span className="hint__arrow">↓</span>
            </a>
          </div>
          <div className="room__view">
            <AsciiWindow scene="providence" />
          </div>
        </section>

        <section id="experience" className="room room--flip">
          <div className="room__text">
            <Title>experience</Title>
            <ol className="log">
              {WORK.map((w) => (
                <li className="log__item" key={w.org}>
                  <p className="log__meta">
                    <span>{w.when}</span>
                    {w.where && <span>{w.where}</span>}
                  </p>
                  <div>
                    <h3 className="log__name">{w.lead === 'role' ? w.role : w.org}</h3>
                    <p className="log__role">{w.lead === 'role' ? w.org : w.role}</p>
                    {w.note && <p className="log__note">{w.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
            <div className="notes">
              <div>
                <h3 className="label">
                  i've been
                  <br />
                  a TA for:
                </h3>
                <ul className="list">
                  {TEACHING.map((t) => (
                    <li key={t.course}>
                      {t.course}
                      <span className="list__meta">
                        {t.code} ({t.when})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="label">
                  other things
                  <br />
                  i do @ brown:
                </h3>
                <ul className="list">
                  {ACTIVITIES.map((a) => (
                    <li key={a.org}>
                      {a.org}
                      <span className="list__meta">{a.role}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <NextLink place="text" href="/projects" label="next up: some of my projects ↓" />
          </div>
          <div className="room__view">
            <AsciiWindow scene="pond" />
            <NextLink place="view" href="/projects" label="next up: some of my projects ↓" />
          </div>
        </section>

        <section id="projects" className="room">
          <div className="room__text">
            <Title>projects</Title>
            <ol className="log">
              {PROJECTS.map((p) => (
                <li className="log__item log__item--wide" key={p.title}>
                  <div>
                    <h3 className="log__name">{p.title}</h3>
                    {p.award && <p className="log__role">{p.award}</p>}
                    <p className="log__note">{p.blurb}</p>
                    <p className="log__stack">{p.stack.join(' / ')}</p>
                    {p.media && <ProjectMedia clips={p.media} />}
                    {p.links.length > 0 && (
                      <ul className="brackets">
                        {p.links.map((l) => (
                          <li key={l.label}>
                            <a href={l.href} target="_blank" rel="noreferrer">
                              {l.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <NextLink place="text" href="/blogs" label="see my blogs ↓" />
          </div>
          <div className="room__view">
            <AsciiWindow scene="gorge" />
            <NextLink place="view" href="/blogs" label="see my blogs ↓" />
          </div>
        </section>

        <section id="blogs" className="room room--flip">
          <div className="room__text">
            <Title>blogs</Title>
            <p className="log__note">coming soon! i'll draft something soon...hopefully</p>
            <NextLink place="text" href="/" label="can we go back up pls ↑" />
          </div>
          <div className="room__view">
            <AsciiWindow scene="cafe" />
            <NextLink place="view" href="/" label="can we go back up pls ↑" />
          </div>
        </section>

        <footer className="footer">
          <p>© 2026 Ryan Duong</p>
        </footer>
      </main>
    </>
  )
}
