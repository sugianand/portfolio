import { useState } from 'react'
import { evidenceLabels, profile, projects, skillGroups, stats } from '../data'
import { LOGOS } from '../lib/logos'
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

/** Skills in plain rows by family. Hover, focus, or tap one to see where it was used. */
function SkillMap() {
  const [active, setActive] = useState<string | null>(null)
  const all = skillGroups.flatMap((g) => g.items)
  const item = all.find((i) => i.name === active)

  return (
    <Reveal className="skillmap">
      <h3 className="block-title">Skills</h3>
      <div className="skill-rows">
        {skillGroups.map((g) => (
          <div key={g.key} className={`skill-row fam-${g.key}`}>
            <p className="mono">{g.label}</p>
            <ul>
              {g.items.map((i) => (
                <li key={i.name}>
                  <button
                    type="button"
                    className={`chip-skill ${i.evidence ? '' : 'chip-noev'} ${active === i.name ? 'active' : ''}`}
                    onPointerEnter={() => setActive(i.name)}
                    onFocus={() => setActive(i.name)}
                    onClick={() => setActive(i.name)}
                    aria-pressed={active === i.name}
                  >
                    {LOGOS[i.name]
                      ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d={LOGOS[i.name]} /></svg>
                      : <i aria-hidden="true" />}
                    {i.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="skill-evidence" aria-live="polite">
        {item
          ? item.evidence
            ? <><b>{item.name}</b> <span className="mono">used in</span> {item.evidence.map(evidenceName).join(' · ')}</>
            : <><b>{item.name}</b> <span className="mono">no public project yet</span></>
          : <span className="mono">Hover or tap a skill to see where I&apos;ve used it. Dashed ones aren&apos;t in a public project yet.</span>}
      </p>
    </Reveal>
  )
}
