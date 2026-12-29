import { useState } from 'react'
import { evidenceLabels, profile, projects, skillGroups, stats } from '../data'
import { GLYPHS, LOGOS } from '../lib/logos'
import { CountUp, Reveal } from './effects'
import { SectionHead } from './Sections'

const facts = [
  ['Studying', 'M.S. Artificial Intelligence, Wayne State (May 2027)'],
  ['Degree', 'B.S. Computer Science, minor in Mathematics'],
  ['Working', 'Supervisor at TravisMathew'],
  ['Based in', profile.location],
  ['Looking for', 'AI, ML, backend, and full-stack roles'],
]

export function About() {
  return (
    <section className="section about" id="about">
      <SectionHead index="01" kicker="About" title="Curious enough to ask why." accent="Practical enough to ship." />
      <div className="about-grid">
        <Reveal className="about-copy">
          <p className="about-lead">
            I&apos;m Suganeshwara, or <em>Sugi</em>: a Wayne State CS grad now doing an M.S. in AI.
          </p>
          <p>
            I like the hard middle of a problem: edge cases, architecture, the moment an idea becomes real. I&apos;ve tested automotive software, built financial backends, and shipped a recommender and a multiplayer game.
          </p>
        </Reveal>
        <Reveal className="facts" delay={120}>
          <dl>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="mono">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>

      <div className="stats">
        {stats.map((s) => (
          <div key={s.label} className="stat">
            <strong><CountUp value={s.value} decimals={s.decimals} suffix={s.suffix} /></strong>
            <span className="mono">{s.label}</span>
          </div>
        ))}
      </div>

      <SkillMap />
    </section>
  )
}

const evidenceName = (key: string) => projects.find((p) => p.id === key)?.title ?? evidenceLabels[key] ?? key

function SkillMark({ name }: { name: string }) {
  if (LOGOS[name]) return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={LOGOS[name]} /></svg>
  return <svg className="skill-glyph" viewBox="1.5 1.5 21 21" aria-hidden="true"><path d={GLYPHS[name]} /></svg>
}

/** Every skill as a large mark and name, by family. Hover, focus, or tap one to see where it was used. */
function SkillMap() {
  const [active, setActive] = useState<string | null>(null)

  return (
    <Reveal className="skillmap">
      <h3 className="block-title">Skills</h3>
      <p className="skill-hint">Hover or tap one to see where I&apos;ve used it. Faded ones aren&apos;t in a public project yet.</p>
      <div className="skill-rows" onPointerLeave={() => setActive(null)}>
        {skillGroups.map((g) => {
          const item = g.items.find((i) => i.name === active)
          return (
            <div key={g.key} className={`skill-row fam-${g.key}`}>
              <div className="skill-side">
                <h4>{g.label}</h4>
                <p className="skill-evidence" aria-live="polite">
                  {item && <><b>{item.name}</b> {item.evidence ? item.evidence.map(evidenceName).join(', ') : 'No public project yet'}</>}
                </p>
              </div>
              <ul>
                {g.items.map((i) => (
                  <li key={i.name} className={i.name.length > 18 ? 'skill-long' : undefined}>
                    <button
                      type="button"
                      className={`chip-skill ${i.evidence ? '' : 'chip-noev'} ${active === i.name ? 'active' : ''}`}
                      onPointerEnter={() => setActive(i.name)}
                      onFocus={() => setActive(i.name)}
                      onClick={() => setActive(i.name)}
                      aria-pressed={active === i.name}
                    >
                      <SkillMark name={i.name} />
                      {i.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </Reveal>
  )
}
