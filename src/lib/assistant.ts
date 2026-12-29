import { profile, projects, roles, skillGroups } from '../data.ts'
import { buildKnowledge } from './knowledge.ts'
import { expand, extract, Index, sentences, tokenize, type Doc, type Hit } from './retrieval.ts'

export type Snippet = { text: string; doc: Doc; score: number }
export type Answer = { snippets: Snippet[]; hits: Hit[]; terms: [string, number][] }

let docs: Doc[] | null = null
const getDocs = () => (docs ??= buildKnowledge())
let index: Index | null = null
const getIndex = () => (index ??= new Index(getDocs()))

/** Below this BM25 score the best passage is not about the question. */
export const MIN_SCORE = 3

// One-word project and skill names. Each appears in many passages, so its IDF
// is too low to clear MIN_SCORE alone, yet a question that names one ("What is
// CineDNA?", "Does he know React?") is always on topic.
let names: Set<string> | null = null
const getNames = () =>
  (names ??= new Set([...projects.map((p) => p.title), ...skillGroups.flatMap((g) => g.items.map((i) => i.name))].map(tokenize).filter((t) => t.length === 1).map(([t]) => t)))

/**
 * Retrieval-only answering: rank passages with BM25, keep the ones close to
 * the best match, and quote their most relevant sentences with citations.
 */
// The timeline lists the degree in progress next to the jobs; it is not a job.
const degrees = profile.education.map((e) => e.degree)
const isJob = (d: Doc) => d.id.startsWith('role-') && !degrees.some((deg) => d.title.startsWith(deg))
const isSkill = (d: Doc) => d.id.startsWith('skills-')

// Retrieve-then-rerank: what the question asks for (projects, roles, skills)
// decides which kind of passage should lead.
const INTENTS: [RegExp, (d: Doc) => boolean][] = [
  [/^(intern|internship)$/, (d) => isJob(d) && /\bIntern\b/.test(d.title)],
  [/^(project|built|build|demonstrat|show)$/, (d) => d.source.kind === 'project'],
  [/^(experience|jobs?|role|work|worked|company)$/, isJob],
  [/^(skill|stack|language|know|framework)$/, isSkill],
  [/^architecture$/, (d) => d.id.endsWith('-arch')],
]

// Words that say what kind of passage is wanted, not what it should be about.
const INTENT_WORDS = new Set(['project', 'built', 'build', 'demonstrat', 'show', 'experience', 'intern', 'internship', 'job', 'jobs', 'role', 'work', 'worked', 'company', 'skill', 'stack', 'language', 'know', 'framework', 'architecture'])

const KIND_VERBS = new Set(['build', 'demonstrat', 'show', 'know'])

const internKind = INTENTS[0][1]

const wantedKinds = (question: string) => {
  const tokens = tokenize(question)
  return INTENTS.filter(([re]) => tokens.some((t) => re.test(t))).map(([, match]) => match)
}

// A project or employer the question names. "What did he build at NeverEnding?"
// or "What is CineDNA's tech stack?" asks about that one source: a job has no
// project passages and a project no skill passages, so the kind word ("build",
// "stack") means that source's own, and its passages must lead.
let sources: { tokens: string[]; match: (d: Doc) => boolean }[] | null = null
const getSources = () =>
  (sources ??= [
    ...projects.map((p) => ({ name: p.title, match: (d: Doc) => d.source.kind === 'project' && d.source.id === p.id })),
    ...roles.map((r) => ({ name: r.org, match: (d: Doc) => d.id === `role-${r.hash}` })),
  ].map(({ name, match }) => ({ tokens: tokenize(name).filter((t) => !GENERIC.has(t) && !INTENT_WORDS.has(t)), match })))

// More than half of the name, so "plate" alone is not Spin the Plate, nor "movie" Movie in Three Clues.
// When the source has passages of the wanted kind ("CineDNA's architecture"), the kind still decides.
// With no kind word a named project alone decides (see rerank): "How accurate is
// Whereabout?" is about Whereabout, though "accurate" is a third of an employer's name.
function namedSource(question: string) {
  const tokens = tokenize(question)
  const wanted = wantedKinds(question)
  const named = getSources().filter((s) => s.tokens.length && s.tokens.filter((t) => tokens.includes(t)).length * 2 > s.tokens.length)
  if (!named.length) return undefined
  const match = (d: Doc) => named.some((s) => s.match(d))
  if (!wanted.length) return match
  return getDocs().some((d) => match(d) && wanted.some((m) => m(d))) ? undefined : match
}

function rerank(question: string, hits: Hit[]) {
  const wanted = wantedKinds(question)
  const named = namedSource(question)
  if (!wanted.length) {
    // Only a project: "Wayne State" names jobs, but the education passage answers too.
    const own = named ? hits.filter((h) => h.doc.source.kind === 'project' && named(h.doc)) : []
    if (own.length) return own
    // One employer: "What did he test at Accurate Technologies?" is about that job, not
    // every testing passage. A name shared by several jobs (Wayne State) leaves the order.
    const jobs = named ? getDocs().filter((d) => isJob(d) && named(d)) : []
    const i = jobs.length === 1 ? hits.findIndex((h) => h.doc === jobs[0]) : -1
    if (i <= 0) return hits
    return [{ ...hits[i], score: hits[0].score }, ...hits.slice(0, i), ...hits.slice(i + 1)]
  }
  const kinds = INTENTS.map(([, match]) => match)
  const others = named ? kinds : kinds.filter((m) => !wanted.includes(m))
  const weight = (d: Doc) => ((named ? named(d) : wanted.some((m) => m(d))) ? 1.6 : others.some((m) => m(d)) ? 0.6 : 1)
  return hits.map((h) => ({ ...h, score: h.score * weight(h.doc) })).sort((a, b) => b.score - a.score)
}

/**
 * "What is Three Clues?" names a project and nothing else, so its summary should
 * lead, even when a passage that repeats the title (its numbers) scores higher.
 */
function namedProject(question: string) {
  // "What is this site built with?" still names only the project: "built" says what kind of answer.
  const tokens = tokenize(question).filter((t) => !INTENT_WORDS.has(t))
  if (!tokens.length) return undefined
  return projects.find((p) => {
    const title = tokenize(p.title)
    return tokens.every((t) => title.includes(t)) && tokens.length * 2 >= title.length
  })
}

function leadWithSummary(question: string, hits: Hit[]) {
  // "What does the Three Clues architecture look like?" wants the diagram's passage, not the summary.
  if (tokenize(question).includes('architecture')) return hits
  const project = namedProject(question)
  const i = project ? hits.findIndex((h) => h.doc.id === `${project.id}-summary`) : -1
  if (i <= 0) return hits
  return [{ ...hits[i], score: hits[0].score }, ...hits.slice(0, i), ...hits.slice(i + 1)]
}

// "WebGL / GLSL" or "Computer vision (CLIP)" names one skill several ways, and
// "Cloudflare Workers" goes by its first word. A question about using a skill
// ("Has he used CLIP?") matches any alias by its first word; without a usage verb
// only a one-word skill name does, so "What's his GitHub?" stays contact.
const skillAliases = (name: string) => name.split(/\s*[/()]\s*/).map(tokenize).filter((t) => t.length > 0)
const ASKS_USE = /\b(?:us(?:e|es|ed|ing)|know|knows|familiar|experience)\b/i

/**
 * "Has he worked with Python?" names one skill. Its skills passage says where he
 * used it, across projects and jobs, so it should lead over a single project's
 * stack line or a job that "worked" matched but that never mentions the skill.
 */
function leadWithSkill(question: string, hits: Hit[]) {
  const tokens = tokenize(question)
  const wanted = wantedKinds(question)
  // "Which project uses Python?" or "CineDNA's stack" asks about something else.
  if (namedSource(question) || namedProject(question) || wanted.some((m) => m !== isJob && m !== isSkill)) return hits
  const named = (match: (name: string) => boolean) => skillGroups.find((g) => g.items.some((i) => match(i.name)))
  const whole = (name: string) => {
    const t = tokenize(name)
    return t.length === 1 && tokens.includes(t[0])
  }
  // A whole name ("Cloudflare D1 database" names D1) wins over a first word ("Cloudflare").
  const group = named(whole) ?? (ASKS_USE.test(question)
    ? named((name) => skillAliases(name).some((a) => a.every((t) => tokens.includes(t)))) ?? named((name) => skillAliases(name).some((a) => tokens.includes(a[0])))
    : undefined)
    // "Cloud platforms" names no single tool but a whole group: the infra skills list
    // every host with its evidence, where one project's summary names only its own.
    ?? (tokens.includes('cloud') ? skillGroups.find((g) => g.key === 'infra') : undefined)
  const i = group ? hits.findIndex((h) => h.doc.id === `skills-${group.key}`) : -1
  if (i <= 0) return hits
  return [{ ...hits[i], score: hits[0].score }, ...hits.slice(0, i), ...hits.slice(i + 1)]
}

// Nouns so common in the data that they match on their own. "Has he built an
// iOS app?" asks about a kind of app, so when the word before one of these is
// nowhere in the data, any passage about some other app is the wrong answer.
// Likewise "Pinecone vector database" or "GraphQL APIs" must not quote his SQL
// databases or REST APIs as if he had used them.
const GENERIC = new Set(tokenize('app application deployment development system platform website service model software database databases api apis cloud css library libraries'))

const unknown = (t: string) => ![...expand([t]).keys()].some((e) => getIndex().has(e))

const unknownModifier = (tokens: string[]) => tokens.some((t, i) => GENERIC.has(tokens[i + 1]) && unknown(t))

// "Has he deployed to AWS?" or "tested with Selenium?" names a tool after "use"
// or a building verb and a preposition; when the data never mentions it, the
// verb alone would quote his Vercel deploys or unit tests as the answer.
const TOOL_AFTER =
  /\b(?:use[sd]?|using|(?:deploy|host|test|buil[dt]|wr[io]te?|written|develop|train|cod|program|implement|integrat)\w*(?:\s+\w+)?\s+(?:to|on|with|in|into|using|via))\s+(?:(?:a|an|the|his)\s+)?([a-z][\w.+#-]*)/gi

const unknownTool = (question: string) =>
  [...question.matchAll(TOOL_AFTER)].some((m) => {
    const t = tokenize(m[1])
    return t.length > 0 && t.every(unknown)
  })

// "Does he have AWS experience?" asks about AWS; when the data never mentions
// it, "experience" alone would quote his first job as if it were the answer.
const unknownSubject = (tokens: string[]) => {
  const subject = tokens.filter((t) => !INTENT_WORDS.has(t))
  return subject.length > 0 && subject.every(unknown)
}

/**
 * "What jobs has he had?" or "List his projects" names only a kind of passage,
 * so no text scores well; answer with the first passage of each such source.
 */
// "What did he do at his internships?" asks for the work, not just the title line.
const ASKS_WORK = /\b(do|did|doing|build|built|tell me about|describe|responsibilit(y|ies)|duties)\b/i

function kindAnswer(kinds: ((d: Doc) => boolean)[], tokens: string[], question: string): Snippet[] {
  // Internships are jobs, so "his role at his internship" asks for the internships
  // only; "jobs and internships" still names both.
  if (kinds.includes(internKind) && !tokens.some((t) => /^jobs?$/.test(t))) kinds = [internKind]
  const seen = new Set<string>()
  const out: Snippet[] = []
  for (const doc of getDocs()) {
    const key = doc.source.kind === 'project' ? doc.source.id : doc.id
    if (out.length >= 4 || seen.has(key) || !kinds.some((m) => m(doc))) continue
    seen.add(key)
    const [title, work] = doc.text.split(/(?<=[.!?])\s+(?=[A-Z])/)
    out.push({ text: isJob(doc) && work && ASKS_WORK.test(question) ? `${title} ${work}` : title, doc, score: 0 })
  }
  return out
}

// Verbs that only say a project exists: "made", "created", "shipped".
const MADE = new Set(tokenize('made create created shipped ship'))
const projectKind = INTENTS[1][1]
// "List his projects" or "What has he built?" names no topic, only projects. BM25 would
// still rank whichever summary happens to say "built", and that choice flips whenever
// any project's text changes, so these list the projects in the order the site shows.
const LIST_WORDS = new Set(tokenize('project built build show work demonstrate'))
const listsProjects = (kinds: ((d: Doc) => boolean)[], tokens: string[]) =>
  kinds.length === 1 && kinds[0] === projectKind && tokens.length > 0 && tokens.every((t) => LIST_WORDS.has(t) || MADE.has(t))
const categories = [...new Set(projects.flatMap((p) => p.categories))]

/**
 * "What AI projects has he built?" names a project filter from the Projects
 * section, so answer with the same projects that filter shows, in the same
 * order, instead of whichever passages repeat "AI" most. Any other topic word
 * ("Which AI project uses CLIP?") is left to retrieval.
 */
function categoryAnswer(question: string): Snippet[] {
  if (!wantedKinds(question).includes(projectKind)) return []
  const tokens = tokenize(question)
  const category = categories.find((c) => tokens.includes(tokenize(c)[0]))
  if (!category || !tokens.every((t) => INTENT_WORDS.has(t) || MADE.has(t) || t === tokenize(category)[0])) return []
  return projects
    .filter((p) => p.categories.includes(category))
    .slice(0, 4)
    .flatMap((p) => {
      const doc = getDocs().find((d) => d.id === `${p.id}-summary`)
      return doc ? [{ text: doc.text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0], doc, score: 0 }] : []
    })
}

// "Can I see his resume?" asks for the PDF. Elsewhere "resume" only appears in the
// "(resume project)" evidence labels, which would cite whole skill lists.
const RESUME_ASKS = new Set(tokenize('resume pdf copy link download send show there get view open find share latest current'))

function resumeAnswer(tokens: string[]): Snippet[] {
  if (!tokens.includes('resume') || !tokens.every((t) => RESUME_ASKS.has(t))) return []
  const doc = getDocs().find((d) => d.id === 'contact')
  const text = doc && sentences(doc.text).find((s) => /resume/i.test(s))
  return doc && text ? [{ text, doc, score: 0 }] : []
}

/**
 * "What did he do at NeverEnding?" names one employer and nothing else. Only the
 * job's title line repeats the name, so quoting matches alone would drop what he
 * did there; the job is the whole answer.
 */
function wholeJob(tokens: string[]) {
  const subject = tokens.filter((t) => !INTENT_WORDS.has(t))
  if (!subject.length) return undefined
  const jobs = roles.filter((r) => {
    const name = tokenize(r.org).filter((t) => !GENERIC.has(t) && !INTENT_WORDS.has(t))
    return subject.every((t) => name.includes(t)) && subject.length * 2 > name.length
  })
  const docs = jobs.flatMap((r) => getDocs().filter((d) => d.id === `role-${r.hash}` && isJob(d)))
  return docs.length === 1 ? docs[0] : undefined
}

// A skill group is one long sentence. "Does he know Java?" asks about one item
// in it, so quote the group's label and only the items the question names. A
// question naming a job or project ("What did he do at Rocket?") keeps the items
// used there instead of the whole group.
const SKILLS_PREFIX = 'Skills and technologies, '

function narrowSkills(text: string, asked: Set<string>) {
  if (!text.startsWith(SKILLS_PREFIX)) return text
  const body = text.slice(SKILLS_PREFIX.length, -1)
  const colon = body.indexOf(': ')
  const items = body.slice(colon + 2).split('; ')
  const names = (part: string) => (item: string) => tokenize(item.split(' (used in ')[part === 'skill' ? 0 : 1] ?? '').some((t) => asked.has(t))
  const named = items.filter(names('skill'))
  const picked = named.length ? named : items.filter(names('where'))
  return picked.length && picked.length < items.length ? `${body.slice(0, colon)}: ${picked.join('; ')}.` : text
}

export function answer(asked: string): Answer {
  // The data only uses "go" as a verb ("tasks go in"), so "Does he know Go?" must not match it.
  // "This site" is the portfolio project, not NeverEnding's "website revamp".
  // "Review" in the data is only the food hobby, so a code review question must not match it.
  const question = asked
    // A capitalized "IT" ("his job at Wayne State IT") is his C&IT job, unless the whole question is shouted.
    .replace(/(?<![\w&])IT(?![\w&])/g, (m) => (asked === asked.toUpperCase() ? m : 'C&IT'))
    .replace(/\bgo(lang)?\b/gi, 'golang')
    .replace(/\b(code|pull requests?|prs?) reviews?\b|\breview(s|ed|ing)? (\w+ )?(code|pull requests?|prs?)\b/gi, 'codereview')
    .replace(/\b(this|your) (web ?site|site|web ?page|page)\b/gi, 'this portfolio')
    // "Has he worked with RAG?" asks whether he used it, like "has he used RAG?": a bare
    // "work" ranks his jobs, and RAG's "assistant" his Student Assistant job. Teams keep
    // their own rewrite, and "what projects has he worked on?" asks for the projects.
    .replace(/\bwork(ed|s|ing)? (with|on|using) (?!(a |the )?teams?\b)(?=[a-z0-9#])/gi, 'used ')
    .replace(/\b(projects?\b.*)\bwork(ed|s|ing)? on\W*$/i, '$1')
    // "Recommendation system" or "ranking system" asks about ranking; a bare "system" would quote the
    // portfolio's particle system.
    .replace(/\b(recommend(?:ation|er)s?|ranking) (?:systems?|engines?)\b/gi, '$1')
    // The profile says "time zone"; "timezone" alone would match nothing.
    .replace(/\btime-?zones?\b/gi, 'time zone')
    // "Résumé" and "curriculum vitae" are the resume; "his CV" is too, but "CV projects" is computer vision.
    .replace(/(?<![a-z])(r[eé]sum[eé]s?|curriculum vitae)(?![a-z])|\b((?:his|a|the|your|sugi'?s) )cvs?\b(?! (?:projects?|work|models?|experience|skills?)\b)/gi, (_m, _r, owner = '') => `${owner}resume`)
    // "The assistant" or "this chatbot" is the site's BM25 assistant, not his Student Assistant job.
    .replace(/\b(?:(?:the|this|your|that|site'?s|portfolio'?s?|retrieval|rag|bm25|ai)\s+(?:ai\s+)?(?:assistant|chat ?bot|bot)|chat ?bot|ask about sugi(?:\s+(?:assistant|chat ?bot|bot))?)\b/gi, 'BM25 browser assistant')
  const raw = getIndex().search(question, 14)
  // A roadmap is planned work: it answers "what's next?", never "has he used embeddings?".
  if (!raw.terms.has('roadmap')) raw.hits = raw.hits.filter((h) => !h.doc.id.endsWith('-next'))
  const terms = raw.terms
  const hits = leadWithSkill(question, leadWithSummary(question, rerank(question, raw.hits)))
  const trace = [...terms.entries()]
  const kinds = wantedKinds(question)
  // "What does he build?" asks what he does, so verbs alone don't make a kind-only question.
  const tokens = tokenize(question)
  const kindWord = (t: string) => INTENT_WORDS.has(t) || MADE.has(t)
  // "What has he shipped?" asks for his projects, not the job line that says "Shipped".
  // With a topic ("Has he shipped Java backend features?") retrieval still decides.
  if (tokens.some((t) => MADE.has(t)) && tokens.every(kindWord) && !kinds.includes(projectKind)) kinds.push(projectKind)
  const kindOnly = kinds.length > 0 && tokens.every(kindWord) && !tokens.every((t) => KIND_VERBS.has(t))
  const fallback = kindOnly ? kindAnswer(kinds, tokens, question) : []
  const filtered = categoryAnswer(question)
  if (filtered.length) return { snippets: filtered, hits, terms: trace }
  if (fallback.length && listsProjects(kinds, tokens)) return { snippets: fallback, hits, terms: trace }
  const resume = resumeAnswer(tokens)
  if (resume.length) return { snippets: resume, hits, terms: trace }
  const named = tokens.some((t) => getNames().has(t))
  // Relevance is judged before the rerank: it only reorders passages, so it
  // must not turn an on-topic question into a refusal.
  if (!hits.length || unknownModifier(tokens) || unknownSubject(tokens) || unknownTool(question) || (raw.hits[0].score < MIN_SCORE && !named)) return { snippets: fallback, hits, terms: trace }

  const topical = new Map([...terms].filter(([t]) => !INTENT_WORDS.has(t)))
  if (!topical.size) terms.forEach((w, t) => topical.set(t, w))
  const subject = new Set(tokens.filter((t) => !INTENT_WORDS.has(t)))
  const cutoff = hits[0].score * 0.45
  const candidates = hits.filter((h) => h.score >= cutoff)

  const collect = (pick: (hit: Hit) => string) => {
    const perSource = new Map<string, number>()
    const out: Snippet[] = []
    for (const hit of candidates) {
      if (out.length >= 4) break
      const key = hit.doc.source.kind === 'project' ? hit.doc.source.id : hit.doc.id
      const used = perSource.get(key) ?? 0
      if (used >= 2) continue
      const text = narrowSkills(pick(hit), subject)
      if (!text) continue
      perSource.set(key, used + 1)
      out.push({ text, doc: hit.doc, score: hit.score })
    }
    return out
  }

  // Pass 1 quotes passages that match the question's topic. If none do, the
  // question only names a kind of thing ("what technologies…"), so pass 2
  // lets passages of that kind answer on their own, along with passages whose
  // title names the topic ("hardest problem") even if their text never does.
  const titled = (d: Doc) => tokenize(d.title).some((t) => topical.has(t))
  // Within a named source the kind words are the topic: "CineDNA's stack" quotes its stack.
  const source = namedSource(question)
  const job = wholeJob(tokens)
  // The title line, then the first two things he did there.
  // A passage whose title is the topic ("CineDNA: hardest problem") answers it even when its
  // text never repeats those words; otherwise a stray "solved" elsewhere would outrank it.
  // One shared word ("taken" in Whereabout's tagline) is not enough: the title must carry
  // most of what was asked.
  const askedTopic = [...topical].filter(([, w]) => w === 1).map(([t]) => t)
  const titledTopic = (d: Doc) => {
    const t = new Set(tokenize(d.title))
    return askedTopic.length > 1 && askedTopic.filter((a) => t.has(a)).length * 2 > askedTopic.length
  }
  let snippets = collect((h) => (h.doc === job ? sentences(h.doc.text).slice(0, 3).join(' ') : extract(h.doc.text, source?.(h.doc) ? terms : topical, 2) || (titledTopic(h.doc) ? sentences(h.doc.text).slice(0, 2).join(' ') : '')))
  if (!snippets.length) {
    snippets = collect((h) => (kinds.some((m) => m(h.doc)) || titled(h.doc) ? extract(h.doc.text, terms, 2) || h.doc.text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] : ''))
  }
  // A kind-only question led by a passage of some other kind missed its point, and
  // one answered by a single source ("What has he built?") undersells the rest.
  if (kindOnly && (!(snippets.length && kinds.some((m) => m(snippets[0].doc))) || (snippets.length === 1 && fallback.length > 1))) snippets = fallback
  return { snippets, hits, terms: trace }
}
