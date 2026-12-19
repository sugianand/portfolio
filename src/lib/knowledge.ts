// Builds the assistant's knowledge base from the same data the site renders,
// so it can only ever say what the site itself says.
import { evidenceLabels, favorites, hobbies, profile, projects, roles, skillGroups, stats } from '../data.ts'

// Queries read "full-time" and "part-time" as availability, and so would the passages, so
// "Full-Time Supervisor" would answer every question about what roles he is open to. The
// Experience section still shows the full title.
const jobTitle = (title: string) => title.replace(/^(full|part)[\s-]?time /i, '')
import type { Doc } from './retrieval.ts'

const projectName = (key: string) => projects.find((p) => p.id === key)?.title ?? evidenceLabels[key] ?? key

export function buildKnowledge(): Doc[] {
  const docs: Doc[] = []
  const about = { kind: 'section', id: 'about' } as const

  docs.push({
    id: 'profile',
    title: `${profile.name} (Sugi), ${profile.headline}`,
    text: `Location: ${profile.location} (time zone ${profile.timezone}). Sugi is a software engineer and AI builder working on an M.S. in Artificial Intelligence at Wayne State University after a B.S. in Computer Science with a minor in Mathematics. Sugi builds ranking and retrieval systems, real-time multiplayer backends, and full-stack products.`,
    source: about,
  })
  docs.push({
    id: 'looking',
    title: 'Roles Sugi is looking for',
    text: `Sugi is looking for ${profile.targets.join(', ')} roles. ${profile.availability} The projects that best show AI work are CineDNA (natural-language recommendation and ranking) and this portfolio's retrieval assistant; Movie in Three Clues shows real-time backend engineering.`,
    source: { kind: 'section', id: 'contact' },
  })
  docs.push({
    id: 'education',
    title: 'Education and GPA',
    text: `${profile.education.map((e) => `${e.degree}, ${e.school} (${e.when.toLowerCase()})`).join('. ')}. GPA: 3.97.`,
    source: about,
  })
  docs.push({
    id: 'contact',
    title: 'Contact, resume, GitHub, LinkedIn',
    text: `Email: ${profile.email}. GitHub: github.com/sugianand. LinkedIn: linkedin.com/in/suganeshwara-anand-b86367219. The resume PDF is linked in the hero, the Quick summary, and the contact section.`,
    source: { kind: 'section', id: 'contact' },
  })
  docs.push({
    id: 'stats',
    title: 'Numbers',
    text: stats.map((s) => `${s.decimals ? s.value.toFixed(s.decimals) : s.value}${s.suffix} ${s.label.toLowerCase()}`).join('. ') + '.',
    source: about,
  })

  docs.push({
    id: 'hobbies',
    title: 'Hobbies and interests: what Sugi does for fun outside work',
    // Favorites come before the hobby blurbs: "favorite food" matches both "Food: Always trying…"
    // and "Go-to food: Chipotle.", and on a tie the earlier sentence is quoted.
    text: `Hobbies: ${hobbies.map((h) => h.name.toLowerCase()).join(', ')}. ${favorites.map(([k, v]) => `${k}: ${v}.`).join(' ')} Top hobbies: ${hobbies.filter((h) => h.top).map((h) => h.name.toLowerCase()).join(' and ')}. ${hobbies.map((h) => `${h.name}: ${h.text}`).join(' ')}`,
    source: { kind: 'section', id: 'personal' },
  })

  for (const r of roles) {
    docs.push({
      id: `role-${r.hash}`,
      title: `${jobTitle(r.title)} at ${r.org}`,
      text: `${jobTitle(r.title)} at ${r.org}, ${r.place} (${r.date === 'now' ? 'current' : r.date.endsWith('now') ? `${r.date}, current` : r.date}). ${r.diff.map((d) => d.replace(/\.?$/, '.')).join(' ')}`,
      source: { kind: 'section', id: 'log' },
    })
  }

  for (const p of projects) {
    const src = { kind: 'project', id: p.id } as const
    docs.push({ id: `${p.id}-summary`, title: `${p.title}: ${p.tagline}`, text: `${p.title} (${p.kind}, ${p.year}): ${p.body} Role: ${p.role}. Status: ${p.status}. Stack: ${p.stack.join(', ')}.`, source: src, boost: 3 })
    docs.push({ id: `${p.id}-problem`, title: `${p.title} problem and solution`, text: `${p.problem} ${p.overview}`, source: src })
    if (p.hardest) docs.push({ id: `${p.id}-hardest`, title: `${p.title} hardest engineering problem`, text: p.hardest, source: src })
    if (p.built) docs.push({ id: `${p.id}-built`, title: `What Sugi built in ${p.title}`, text: p.built.map((b) => `${b}.`).join(' '), source: src })
    if (p.metrics) docs.push({ id: `${p.id}-metrics`, title: `${p.title} numbers`, text: p.metrics.map((m) => `${p.title}: ${m.value} ${m.label}.`).join(' '), source: src })
    if (p.architecture) docs.push({ id: `${p.id}-arch`, title: `${p.title} architecture`, text: p.architecture.nodes.map((n) => `${n.label} (${n.tech}): ${n.detail}`).join(' '), source: src })
    docs.push({ id: `${p.id}-features`, title: `${p.title} features`, text: p.features.map((f) => f.replace(/\.?$/, '.')).join(' '), source: src })
    if (p.next) docs.push({ id: `${p.id}-next`, title: `What's next for ${p.title}: roadmap`, text: `Roadmap for ${p.title}: ${p.next.join('; ')}.`, source: src })
    docs.push({ id: `${p.id}-lessons`, title: `What Sugi learned from ${p.title}: challenges and lessons`, text: `Challenges and lessons learned: ${p.challenges.map((c) => c.replace(/\.?$/, '.')).join(' ')}`, source: src })
  }

  for (const g of skillGroups) {
    docs.push({
      id: `skills-${g.key}`,
      title: `${g.label} skills`,
      text: `Skills and technologies, ${g.label}: ` + g.items.map((i) => (i.evidence ? `${i.name} (used in ${i.evidence.map(projectName).join(', ')})` : i.name)).join('; ') + '.',
      source: about,
    })
  }

  return docs
}
