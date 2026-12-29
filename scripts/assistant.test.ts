// The assistant must retrieve the right evidence for the questions recruiters
// actually ask, and refuse questions the site's data cannot answer.
import { projects } from '../src/data.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { answer } from '../src/lib/assistant.ts'
import { stem } from '../src/lib/retrieval.ts'

const cases: [string, RegExp][] = [
  ['What AI projects has Sugi built?', /^whereabout-summary$/],
  ['What backend experience does he have?', /^(role-6f1a8e9|skills-backend|cinedna|three-clues|home-cleaning)/],
  ['What technologies does he know?', /^skills-/],
  ['Which project best demonstrates distributed or realtime engineering?', /^three-clues/],
  ['Why would Sugi be a good fit for an AI engineering role?', /^(looking|profile|cinedna)/],
  ['What did he do at Accurate Technologies?', /^role-7c3d2b8/],
  ['What is his GPA?', /^(education|stats)/],
  ['How do I contact Sugi?', /^contact/],
  ['How does CineDNA rank movies?', /^cinedna/],
  ['Has Sugi taught or mentored anyone?', /^role-(4e8b1d0|2d7e5c1|0c4b7f2)/],
  ['Where is he located?', /^profile/],
  ['When does he graduate?', /^education/],
  ['Where did he do his undergrad?', /^education/],
  // His courses are his degrees; 11Planner's courses and classes are the app's data.
  ['What courses has he taken?', /^education$/],
  ['What classes did he take?', /^education$/],
  ['Relevant coursework?', /^education$/],
  ['What does 11Planner do with courses?', /^11planner-/],
  ['Does he have leadership experience?', /^role-(4e8b1d0|2d7e5c1|0c4b7f2)/],
  ['Has he worked with LLMs?', /^(11planner|skills-ai_ml)/],
  ['What databases has he used?', /^skills-data/],
  ['Can I see his resume?', /^contact/],
  ['What was the hardest problem he solved?', /-hardest$/],
  ['What is CineDNA?', /^cinedna-/],
  ['Tell me about 11Planner', /^11planner-/],
  ['Does he know React?', /^skills-frontend/],
  ['Has he used Docker?', /^skills-infra/],
  // A named skill's passage lists every project and job that used it, so it leads
  // over one project's stack line or a job that "worked" matched without the skill.
  ['Has he worked with Python?', /^skills-languages$/],
  ['Has he used Python?', /^skills-languages$/],
  ['Has he used TypeScript?', /^skills-languages$/],
  ['Has he used PyTorch?', /^skills-ai_ml$/],
  ['Has he worked with C#?', /^skills-languages$/],
  ['Which project uses Python?', /^(cinedna|whereabout|11planner)-/],
  // The data never says "Node.js"; his Node work is the Express API on Home Cleaning.
  ['Has he used Node.js?', /^skills-backend$/],
  ['Does he know Node?', /^skills-backend$/],
  ['Does he have NodeJS experience?', /^skills-backend$/],
  ['Has he built a Node backend?', /^home-cleaning-/],
  // "CI/CD" must find his GitHub Actions pipelines, not the QA role's "supporting CI".
  ['Does he have CI/CD experience?', /^(portfolio-arch|skills-infra)$/],
  ['Has he set up CI/CD pipelines?', /^(portfolio-arch|skills-infra)$/],
  ['Does he know continuous integration?', /^(portfolio-arch|skills-infra)$/],
  ['Does he have DevOps experience?', /^(portfolio-arch|skills-infra)$/],
  ['What is his current job?', /^role-(b5e2c71|4e8b1d0)/],
  ['What is his current role?', /^role-(b5e2c71|4e8b1d0)/],
  ['Where does he currently work?', /^role-(b5e2c71|4e8b1d0)/],
  ['What frameworks does he use?', /^skills-(frontend|backend)/],
  ['What is he studying?', /^education/],
  ['Is he available for internships?', /^looking/],
  // Career goals ask what he wants after the degree, which "looking" answers.
  ['What does he want to do next?', /^looking$/],
  ['What are his career goals?', /^looking$/],
  ["What's next for Sugi?", /^looking$/],
  ['Where does he see himself in five years?', /^looking$/],
  ['What does he want to do after graduation?', /^looking$/],
  ['What kind of work is he interested in?', /^looking$/],
  ['What is his dream job?', /^looking$/],
  // "Next" about a project asks for its roadmap; "Next.js" is still the framework.
  ['What is next for CineDNA?', /^cinedna-next$/],
  ['What are the next steps for CineDNA?', /^cinedna-next$/],
  ['What is planned for CineDNA?', /^cinedna-next$/],
  ['Has he used Next.js?', /^skills-frontend$/],
  ['Has he done machine learning?', /^skills-ai_ml/],
  ['What does he build?', /^profile/],
  ['Summarize Sugi in one line', /^profile/],
  // "Quick" must not match the contact passage that names the Quick summary panel.
  ['Give me a quick summary', /^profile$/],
  ['Can I get a short summary of Sugi?', /^profile$/],
  ['Give me a brief overview', /^profile$/],
  ['Is he a student?', /^education/],
  ['What did he learn from CineDNA?', /^cinedna-lessons$/],
  ['What lessons did he learn from Three Clues?', /^three-clues-lessons$/],
  ['What challenges did he face building 11Planner?', /^11planner-lessons$/],
  ['Does he know machine learning?', /^skills-ai_ml/],
  ['How many years of experience does he have?', /^role-/],
  ['What is his experience with RAG?', /^portfolio-/],
  // "Worked with X" asks if he used X: a bare "work" must not rank his jobs, and
  // RAG's "assistant" expansion must not reach his Student Assistant job.
  ['Has he worked with RAG?', /^portfolio-/],
  ['Has he worked with embeddings?', /^(skills-ai_ml|whereabout-)/],
  ['Has he worked on recommendation systems?', /^(profile|skills-ai_ml|cinedna)/],
  ['What projects has he worked on?', /^whereabout-summary$/],
  ['How does the portfolio assistant work?', /^portfolio-/],
  ['Has he deployed anything to production?', /^(home-cleaning|11planner|portfolio|cinedna)-/],
  // "Hosted" asks about deployment, not Three Clues' game host.
  ['Where is the portfolio hosted?', /^portfolio-/],
  ['Where is this site hosted?', /^portfolio-/],
  ['Can he start immediately?', /^looking$/],
  ['When can he start?', /^looking$/],
  // A start date the data never names still asks when he is available.
  ['Can he start in January?', /^looking$/],
  ['How soon can he start?', /^looking$/],
  // "Full" and "part" must not match NeverEnding's "part of a full website revamp".
  ['Is he full time or part time?', /^looking$/],
  ['Is he looking for full-time work?', /^looking$/],
  ['Would he take a part-time role?', /^looking$/],
  // "like AWS" must not match CineDNA's "like Interstellar", nor "services" its services/ai.py.
  ['Has he worked with cloud services like AWS?', /^skills-infra$/],
  ['What cloud platforms has he used?', /^skills-infra$/],
  ['Has he done any internships?', /^role-(6f1a8e9|7c3d2b8)$/],
  // "His code" asks for GitHub, not the portfolio's "Code-split" bullet.
  ['Where can I see his code?', /^contact$/],
  ['Can I see his repos?', /^contact$/],
  ['Is the code open source?', /^contact$/],
  ['What internships has he had?', /^role-(6f1a8e9|7c3d2b8)$/],
  ['Is he looking for internships?', /^looking$/],
  // Questions that name only a kind of passage list that kind.
  ['What jobs has he had?', /^role-/],
  ['Where has he worked?', /^role-/],
  // Recency words ask which job, so the newest job leads, not "the latest server snapshot".
  // TravisMathew (Jul 2026 - now) is the newest job; Accurate Technologies the newest internship.
  ['What was his most recent job?', /^role-b5e2c71$/],
  ['What was his previous job?', /^role-(b5e2c71|7c3d2b8)$/],
  ['Tell me about his latest internship', /^role-7c3d2b8$/],
  ['Where did he work most recently?', /^role-b5e2c71$/],
  ['What did he build at his last job?', /^role-(b5e2c71|7c3d2b8)$/],
  ['What did he do in his previous role at NeverEnding?', /^role-6f1a8e9$/],
  ['List his projects', /^whereabout-summary$/],
  ['Show me his projects', /^whereabout-summary$/],
  ['What has he built?', /^whereabout-summary$/],
  // "Shipped", "made", and "created" only say a project exists; the NeverEnding job's
  // "Shipped scalable Java backend features" must not answer for every project.
  ['What has he shipped?', /^whereabout-summary$/],
  ['What projects has he shipped?', /^whereabout-summary$/],
  ['What did he ship?', /^whereabout-summary$/],
  ['What has he created?', /^whereabout-summary$/],
  ['What projects has he made?', /^whereabout-summary$/],
  ['What did he ship at NeverEnding?', /^role-6f1a8e9$/],
  // Superlatives and "what's" add nothing to rank by, so these list the projects too.
  ['What is his strongest project?', /^whereabout-summary$/],
  ["What's his most impressive project?", /^whereabout-summary$/],
  ['Which project is he proudest of?', /^whereabout-summary$/],
  ['What is his biggest project?', /^whereabout-summary$/],
  ['What are his top projects?', /^whereabout-summary$/],
  ['What are his most notable projects?', /^whereabout-summary$/],
  ["What's his GitHub?", /^contact$/],
  // "Show me" asks for the link here, not for a project to show.
  ['Show me his GitHub', /^contact$/],
  ['Show me his LinkedIn', /^contact$/],
  // "APIs" skips the stemmer; it must find the APIs he built, not the "LLM APIs" skill.
  ['Has he built APIs?', /^(three-clues|home-cleaning|cinedna|11planner)-/],
  ['Has he built REST APIs?', /^(home-cleaning|cinedna|skills-backend)/],
  ['Has he worked with LLM APIs?', /^(skills-ai_ml|11planner)/],
  // Identity questions are all stop words apart from the name.
  ['Who is Sugi?', /^profile$/],
  ['Tell me about yourself', /^profile$/],
  ['What is his bachelors in?', /^education$/],
  ["Does he have a master's degree?", /^(education|role-a1f09e3)$/],
  ['Has he built a recommendation system?', /^cinedna-/],
  // A question that only names a project leads with what it is, not its numbers.
  ['What is Three Clues?', /^three-clues-summary$/],
  ['What is Movie in Three Clues?', /^three-clues-summary$/],
  ['What is the Home Cleaning Platform?', /^home-cleaning-summary$/],
  ['What is Spin the Plate?', /^spin-the-plate-summary$/],
  // "Go" the verb still works; only the language is missing from the data.
  ['Where did he go to school?', /^education$/],
  // Names that appear only in a project's stack or a role's place still answer.
  ['Has he used OpenAI?', /^11planner-/],
  ['Has he worked remotely?', /^role-6f1a8e9$/],
  ['Does he have experience with NLP?', /^(cinedna-|skills-ai_ml|looking)/],
  // Strengths questions ask why he fits; they were refused for lack of matching words.
  ['What are his strengths?', /^looking$/],
  ['What are his key strengths?', /^looking$/],
  ['What makes him stand out?', /^looking$/],
  ['What sets him apart?', /^looking$/],
  // "Other candidates" must not match Three Clues' "other players".
  ['What makes him different from other candidates?', /^looking$/],
  ['Why him over other candidates?', /^looking$/],
  ['Why is he better than other applicants?', /^looking$/],
  ["What's he good at?", /^looking$/],
  // "Strongest skill" asks for a judgment no skill list makes; it quoted the databases row.
  ['What is his strongest skill?', /^looking$/],
  ['What is he best at?', /^looking$/],
  ['What does he excel at?', /^looking$/],
  ['What are his top skills?', /^skills-/],
  // Plurals like "games" and "roles" keep their e, so they meet "game" and "role".
  ['Has he built games?', /^(whereabout|three-clues|spin-the-plate)-/],
  ['What games has he made?', /^(three-clues|spin-the-plate)-summary$/],
  // Roles he wants are not roles he has held.
  ['What roles is he targeting?', /^looking$/],
  ['Is he open to full-time roles?', /^looking$/],
  ['Which roles is he seeking?', /^looking$/],
  ['What roles has he held?', /^role-/],
  // Other ways recruiters ask what he wants next; these were refused.
  ['What kind of roles does he want?', /^looking$/],
  ['What positions is he interested in?', /^looking$/],
  ['What position is he applying for?', /^looking$/],
  ['Is he open to opportunities?', /^looking$/],
  ['Is he job hunting?', /^looking$/],
  ['What is his availability?', /^looking$/],
  ['What jobs has he had?', /^role-/],
  ['Why should we hire him?', /^looking$/],
  // Everyday phrasings of "where is he?" and "how do I contact him?".
  ['Where is he based?', /^profile$/],
  ['Where is Sugi based out of?', /^profile$/],
  ['Is he based in Michigan?', /^profile$/],
  ['How can I reach him?', /^contact$/],
  ['How do I reach out to Sugi?', /^contact$/],
  ['How can I get in touch?', /^contact$/],
  // "This site" is the portfolio project, not NeverEnding's "website revamp".
  ['What is this website built with?', /^portfolio-summary$/],
  ['Who built this site?', /^portfolio-summary$/],
  ['How did he build this page?', /^portfolio-summary$/],
  ['Tell me about your site', /^portfolio-summary$/],
  // Synonyms are keyed by stem: "distributed" and "devops" arrive stemmed.
  ['Does he understand distributed systems?', /^(profile|three-clues-)/],
  ['Has he built distributed systems?', /^three-clues-/],
  ['Has he done DevOps?', /^(skills-infra|portfolio-arch|cinedna-)/],
  // System design questions answer with the architecture passages, and a
  // project's architecture is not its summary or "looking for" a role.
  ['Is he good at system design?', /-arch$/],
  ['Can he design systems?', /-arch$/],
  ['Is he good at software architecture?', /-arch$/],
  ['What does the Three Clues architecture look like?', /^three-clues-arch$/],
  ['How is CineDNA architected?', /^cinedna-arch$/],
  // Teamwork questions answer with 11Planner's team and the Agile sprints, not
  // Three Clues' team modes or the HPC team's network maintenance.
  ['Has he worked on a team?', /^(11planner-summary|role-7c3d2b8)$/],
  ['Is he a team player?', /^(11planner-summary|role-7c3d2b8)$/],
  ['Does he have teamwork experience?', /^(11planner-summary|role-7c3d2b8)$/],
  ['Has he collaborated with other engineers?', /^(11planner-summary|role-7c3d2b8)$/],
  ['What team modes does Three Clues have?', /^three-clues-/],
  // "Accurate" is also an employer's name; a question about a named project's
  // accuracy is about that project and its error metric, not the QA internship.
  ['How accurate is Whereabout?', /^whereabout-metrics$/],
  ["What is Whereabout's accuracy?", /^whereabout-metrics$/],
  ['How accurate is CineDNA?', /^cinedna-/],
  ['What did he do at Accurate?', /^role-7c3d2b8$/],
  // A question that names one employer is about that job, whatever the verb; "test"
  // used to put the generic testing-skills passage first.
  ['What did he test at Accurate Technologies?', /^role-7c3d2b8$/],
  ['What did he automate at Accurate Technologies?', /^role-7c3d2b8$/],
  ['What did he teach at Rocket Companies?', /^role-2d7e5c1$/],
  ['What tools did he use at NeverEnding?', /^role-6f1a8e9$/],
  ['Where did he study at Wayne State?', /^education$/],
]

test('reads "his best work" as his projects, not where he works', () => {
  for (const q of ['Show me his best work', "What's his most impressive work?", 'What work is he proudest of?', 'Show me his work']) {
    assert.equal(answer(q).snippets[0]?.doc.id, 'whereabout-summary', q)
  }
  assert.match(answer('Where does he work?').snippets[0].doc.id, /^role-/)
  assert.equal(answer('What is his best work at NeverEnding?').snippets[0].doc.id, 'role-6f1a8e9')
})

test('keeps "rule-based" apart from "where is he based"', () => {
  assert.equal(answer('Has he built a rule-based parser?').snippets[0]?.doc.id.startsWith('cinedna-'), true)
})

test('strips -es only after a hissing sound', () => {
  assert.equal(stem('games'), stem('game'))
  assert.equal(stem('roles'), stem('role'))
  assert.equal(stem('boxes'), 'box')
  assert.equal(stem('matches'), 'match')
})

test('lists both games when asked about games', () => {
  const ids = answer('Has he built games?').snippets.map((s) => s.doc.source.kind === 'project' && s.doc.source.id)
  assert.ok(ids.includes('three-clues') && ids.includes('spin-the-plate'), String(ids))
})

test('lists the projects a category filter shows for "<category> projects"', () => {
  const ids = (q: string) => answer(q).snippets.map((s) => s.doc.id).join(' ')
  for (const q of ['What AI projects has Sugi built?', 'Has he made any AI projects?', 'Show me his AI projects']) {
    assert.equal(ids(q), 'whereabout-summary cinedna-summary portfolio-summary 11planner-summary', q)
  }
  assert.equal(ids('What backend projects has he built?'), 'three-clues-summary cinedna-summary home-cleaning-summary')
  assert.equal(ids('What realtime projects has he shipped?'), 'three-clues-summary')
  // Another topic word still goes to retrieval.
  assert.match(ids('Which AI project uses CLIP?'), /^whereabout-/)
})

test('quotes abbreviations like M.S. whole', () => {
  assert.match(answer('When does he graduate?').snippets[0].text, /^M\.S\. Artificial Intelligence/)
})

test('says what a project does, not just its name', () => {
  assert.match(answer('What does 11Planner do?').snippets[0].text, /study planner/)
})

test('quotes only the skills a question names from a skill group', () => {
  const lead = (q: string) => answer(q).snippets[0]
  assert.equal(lead('Does he know Java?').text, 'Languages: Java.')
  assert.equal(lead('Does he know C++?').text, 'Languages: C++.')
  assert.equal(lead('Has he used TFS?').text, 'Infra & tools: TFS (used in Accurate Technologies (internship)).')
  assert.equal(lead('Does he know Django?').text, 'Backend: Django / DRF (used in NeverEnding (internship)).')
  assert.match(lead('Has he used React and Next.js?').text, /^Frontend: React \(.*\); Next\.js \([^;]*\)\.$/)
  // A question that names no single item keeps the whole group.
  assert.match(lead('What languages does he know?').text, /Python.*Java.*SQL/)
  // Frontend and backend frameworks score within a hair of each other, so check both groups appear whole.
  const frameworks = answer('What frameworks does he use?').snippets.map((s) => s.text).join(' | ')
  assert.match(frameworks, /React.*Next\.js.*Blazor/)
  assert.match(frameworks, /FastAPI.*Django/)
  assert.match(answer('Has he done machine learning?').snippets[0].text, /CLIP.*PyTorch/)
})

test('lists only the internships when asked about internships', () => {
  const ids = (q: string) => answer(q).snippets.map((s) => s.doc.id).sort()
  assert.deepEqual(ids('Has he done any internships?'), ['role-6f1a8e9', 'role-7c3d2b8', 'role-9b2f6a4'])
  // "Role" names jobs too, but the internship is the kind asked about: no mentor job.
  assert.deepEqual(ids('What was his role at his internship?'), ['role-6f1a8e9', 'role-7c3d2b8', 'role-9b2f6a4'])
  assert.deepEqual(ids('What role did he have in his internships?'), ['role-6f1a8e9', 'role-7c3d2b8', 'role-9b2f6a4'])
  // Naming jobs as well keeps the other jobs.
  assert.ok(ids('What jobs and internships has he had?').some((id) => !['role-6f1a8e9', 'role-7c3d2b8', 'role-9b2f6a4'].includes(id)))
})

test('answers about the project or employer a question names', () => {
  // "build" favors projects and "stack" favors skills, but the named source still leads.
  const neverEnding = answer('What did he build at NeverEnding?').snippets[0]
  assert.equal(neverEnding.doc.id, 'role-6f1a8e9')
  assert.match(neverEnding.text, /Python, Django, and DRF/)
  const cineDNA = answer('What is the tech stack of CineDNA?').snippets[0]
  assert.equal(cineDNA.doc.id, 'cinedna-summary')
  assert.match(cineDNA.text, /Stack: Python, FastAPI/)
  assert.equal(answer('What skills did he use at Accurate Technologies?').snippets[0].doc.id, 'role-7c3d2b8')
  assert.equal(answer('What is the stack of Movie in Three Clues?').snippets[0].doc.id, 'three-clues-summary')
  // One word of a longer name is not the name: "plate" is not Spin the Plate.
  assert.notEqual(answer('Has he worked on license plate recognition?').snippets[0]?.doc.id, 'spin-the-plate-summary')
})

test('reads "good at" as strengths only when nothing follows it', () => {
  assert.notEqual(answer('Is he good at Python?').snippets[0].doc.id, 'looking')
  assert.notEqual(answer('Is he best at Python?').snippets[0]?.doc.id, 'looking')
})

test('keeps ML terms apart from look-alike words', () => {
  assert.ok(!answer('Has he worked with embeddings?').snippets.some((s) => s.doc.id === 'role-7c3d2b8'))
  assert.ok(!answer('Has he fine-tuned models?').snippets.some((s) => s.doc.id === 'spin-the-plate-lessons'))
  assert.ok(answer('Has he worked with computer vision?').snippets.some((s) => s.doc.id === 'whereabout-summary'))
  assert.equal(answer('Has he tested embedded software?').snippets[0].doc.id, 'role-7c3d2b8')
  assert.equal(answer('What computer science degree does he have?').snippets[0].doc.id, 'education')
})

test('refuses kinds of apps and deployments the data never mentions', () => {
  for (const q of ['Has he built a mobile app?', 'Has he built an iOS app?', 'Has he built a blockchain app?', 'Has he built a desktop application?', 'Does he have experience with Kubernetes deployments?']) {
    assert.equal(answer(q).snippets.length, 0, q)
  }
  // "Development" is generic too: "web development" from the mentor role is not mobile work.
  for (const q of ['Has he done mobile development?', 'Does he do iOS development?', 'Has he done Android development?']) {
    assert.equal(answer(q).snippets.length, 0, q)
  }
  assert.match(answer('Has he done game development?').snippets[0].doc.id, /^(three-clues|spin-the-plate)-summary$/)
  assert.equal(answer('Has he built a realtime system?').snippets[0].doc.id, 'three-clues-summary')
  assert.equal(answer('Has he built a Next.js app?').snippets[0].doc.id, '11planner-summary')
})

test('leads with the skill when a question names it by one of its aliases', () => {
  // These quoted one project's summary or feature line instead of where he used the skill.
  const cases: [string, string][] = [
    ['Has he used Cloudflare?', 'skills-backend'],
    ['Has he worked with Cloudflare?', 'skills-backend'],
    ['Has he used WebGL?', 'skills-frontend'],
    ['Has he used CLIP?', 'skills-ai_ml'],
    ['Does he know BM25?', 'skills-ai_ml'],
  ]
  for (const [q, id] of cases) assert.equal(answer(q).snippets[0].doc.id, id, q)
  // Without a usage verb a first word alone is not the skill.
  assert.equal(answer("What's his GitHub?").snippets[0].doc.id, 'contact')
})

test('refuses kinds of databases, APIs, and clouds the data never mentions', () => {
  // These quoted his SQL databases, REST APIs, or Docker as if he had used them.
  for (const q of ['Has he used Pinecone vector database?', 'Has he used vector databases?', 'Has he used a NoSQL database?', 'Has he used GraphQL APIs?', 'Has he used Azure cloud?', 'Does he know Sass?']) {
    assert.equal(answer(q).snippets.length, 0, q)
  }
  assert.match(answer('Has he used a relational database?').snippets[0].doc.id, /^(skills-data|home-cleaning-arch)$/)
  assert.match(answer('Has he built REST APIs?').snippets[0].doc.id, /^home-cleaning-/)
  assert.equal(answer('Has he used Cloudflare D1 database?').snippets[0].doc.id, 'skills-data')
  assert.equal(answer('Has he used LLM APIs?').snippets[0].doc.id, 'skills-ai_ml')
  assert.equal(answer('Has he used cloud platforms?').snippets.length > 0, true)
})

test('refuses experience with tools the data never mentions instead of quoting a job', () => {
  for (const q of ['Does he have AWS experience?', 'Any Rust experience?', 'Does he have Azure experience?', 'What GCP projects has he built?']) {
    assert.equal(answer(q).snippets.length, 0, q)
  }
  assert.match(answer('Does he have Docker experience?').snippets[0].text, /Docker/)
  assert.match(answer('Tell me about his work experience').snippets[0].doc.id, /^role-/)
})

test('refuses tools named after a verb when the data never mentions them', () => {
  // These quoted his Vercel deploys, unit tests, or 11Planner's cache as if they were the tool.
  for (const q of ['Has he deployed to AWS?', 'Has he deployed on Kubernetes?', 'Has he tested with Selenium?', 'Did he write tests in pytest?', 'Did he use Redis for caching?']) {
    assert.equal(answer(q).snippets.length, 0, q)
  }
  assert.match(answer('Has he deployed to Vercel?').snippets[0].text, /Vercel/)
  assert.match(answer('Did he test with Miniflare?').snippets.map((s) => s.text).join(' '), /Miniflare/)
  assert.match(answer('Has he coded in C#?').snippets[0].text, /C#/)
  assert.match(answer('Has he built a REST API in Express?').snippets[0].text, /Express/)
  assert.match(answer('Has he written tests for his projects?').snippets[0].text, /tests/)
  assert.equal(answer('Can he start in January?').snippets.length > 0, true)
})

test('answers life off the clock from the Off-Screen section', () => {
  for (const q of ['What does he do for fun?', 'What are his hobbies?', 'What does he do outside of work?', 'What does he do in his free time?', 'Does he play sports?']) {
    assert.equal(answer(q).snippets[0]?.doc.id, 'hobbies', q)
  }
  assert.match(answer("What's his favorite movie?").snippets[0].text, /Infinity War/)
  assert.match(answer("What's his favorite show?").snippets.map((x) => x.text).join(' '), /Stranger Things/)
  assert.match(answer("What's his favorite food?").snippets.map((x) => x.text).join(' '), /Chipotle/)
  assert.match(answer('Does he like basketball?').snippets[0].text, /Basketball/)
  // The site no longer lists the gym, so working out is not mistaken for his jobs either.
  for (const q of ['Does he go to the gym?', 'Does he lift?', 'Does he work out?', 'Does he exercise?']) assert.equal(answer(q).snippets.length, 0, q)
  for (const q of ['Does he like to travel?', 'Does he go on trips?', "What's his favorite hobby?"]) assert.equal(answer(q).snippets[0]?.doc.id, 'hobbies', q)
  assert.match(answer("What's his favorite hobby?").snippets[0].text, /Top hobbies: travel\./)
  // Movie questions about his work still go to the work.
  assert.equal(answer('How does CineDNA rank movies?').snippets[0].doc.id, 'cinedna-summary')
  assert.notEqual(answer('What are his research interests?').snippets[0]?.doc.id, 'hobbies')
})

// "Time" alone matched 11Planner's "LLM time estimates".
test('answers time zone questions with his location', () => {
  for (const q of ['What is his time zone?', 'What timezone is he in?', 'Which time-zone does he work in?']) {
    const lead = answer(q).snippets[0]
    assert.equal(lead?.doc.id, 'profile', q)
    assert.match(lead.text, /America\/Detroit/, q)
  }
})

test('refuses work authorization questions the data cannot answer', () => {
  assert.equal(answer('Does he need visa sponsorship?').snippets.length, 0)
})

for (const [q, expected] of cases) {
  test(q, () => {
    const a = answer(q)
    assert.ok(a.snippets.length > 0, 'expected an answer')
    assert.match(a.snippets[0].doc.id, expected, `top hit was ${a.snippets[0].doc.id}`)
  })
}

test('refuses questions outside the data', () => {
  for (const q of ['What is the capital of France?', 'Give me a pizza recipe', 'zzzz', 'Does he need visa sponsorship?', 'Is he open to relocation?', 'What is his salary expectation?', 'Has he used AWS?', 'Is he a US citizen?', 'Has he worked at Google?', 'What is his phone number?', 'Does he know Go?', 'Has he used Golang?']) {
    assert.equal(answer(q).snippets.length, 0, q)
  }
})

// "I review every spot I go to" is about food; no passage covers reviewing code.
test('does not answer code review questions with the food hobby', () => {
  for (const q of ['Does he do code reviews?', 'Has he done code review?', 'Does he review pull requests?', 'Has he reviewed PRs?']) {
    assert.ok(answer(q).snippets.every((s) => s.doc.id !== 'hobbies'), q)
  }
  assert.equal(answer('Does he review restaurants?').snippets[0]?.doc.id, 'hobbies')
})

// "The assistant" is this site's BM25 assistant; his "Student Assistant" job title must not win.
test('answers questions about the site assistant from its architecture', () => {
  for (const q of ['How does the assistant work?', 'Tell me about the assistant', 'How does the chatbot work?', 'What is the Ask about Sugi assistant?', 'What does the AI assistant run on?']) {
    const lead = answer(q).snippets[0]
    assert.equal(lead?.doc.id, 'portfolio-arch', q)
    assert.match(lead.text, /BM25 in the browser/, q)
  }
  for (const q of ['Was he a student assistant?', 'What did he do as a student assistant?', 'Has he worked as an assistant?']) {
    assert.equal(answer(q).snippets[0]?.doc.id, 'role-9b2f6a4', q)
  }
})

// "IT" is his C&IT job; tokenized, "it" is a stop word and "C&IT" left a bare "c".
test('answers IT questions with his C&IT job', () => {
  for (const q of ['What did he do at Wayne State IT?', 'What was his job at C&IT?', 'Has he worked in IT?', 'What IT experience does he have?', 'Has he done IT support?', 'Did he work in information technology?']) {
    assert.equal(answer(q).snippets[0]?.doc.id, 'role-9b2f6a4', q)
  }
  // Lowercase "it" stays a pronoun, and C is C, not C# or C++.
  assert.equal(answer('How does it work?').snippets.length, 0)
  assert.equal(answer('Does he know C?').snippets[0]?.text, 'Languages: C.')
})

test('reads "led" as leadership', () => {
  for (const q of ['Has he led a project?', 'Has he ever led anyone?']) {
    assert.match(answer(q).snippets[0]?.doc.id ?? '', /^role-(4e8b1d0|2d7e5c1|0c4b7f2)$/, q)
  }
})

test('answers team size with the contributor count, not the Movies hobby', () => {
  for (const q of ['How big was the 11Planner team?', 'How many people worked on 11Planner?', 'What was the team size?']) {
    const lead = answer(q).snippets[0]
    assert.equal(lead?.doc.id, '11planner-summary', q)
    assert.match(lead.text, /three contributors/, q)
  }
})

// Only the title line repeats the employer's name, so a question that names one
// employer and nothing else must still quote what he did there.
test('answers "what did he do at" one employer with the work, not just the title', () => {
  const asked: [string, string, RegExp][] = [
    ['What did he do at NeverEnding?', 'role-6f1a8e9', /15\+ REST API endpoints/],
    ['What was his role at NeverEnding?', 'role-6f1a8e9', /15\+ REST API endpoints/],
    ['Tell me about his NeverEnding internship', 'role-6f1a8e9', /15\+ REST API endpoints/],
    ['What did he do at Mathnasium?', 'role-0c4b7f2', /algebra, calculus, and geometry/],
    ['What did he do at Rocket Companies?', 'role-2d7e5c1', /JavaScript game in an 8-week/],
  ]
  for (const [q, id, work] of asked) {
    const lead = answer(q).snippets[0]
    assert.equal(lead?.doc.id, id, q)
    assert.match(lead.text, /^\S.* at .*\(.*\)\. /, q)
    assert.match(lead.text, work, q)
  }
  // A skill group quoted beside the job keeps only the items used there, not the whole group.
  const skills = answer('What did he do at Rocket?').snippets.filter((s) => s.doc.id.startsWith('skills-'))
  assert.ok(skills.length)
  for (const s of skills) {
    assert.doesNotMatch(s.text, /^Skills and technologies/)
    assert.ok(s.text.split('; ').every((item) => /Rocket Companies/.test(item)), s.text)
  }
  // A topic beyond the name still quotes only the matching lines.
  const java = answer('Did he use Java at NeverEnding?').snippets[0]
  assert.equal(java?.doc.id, 'role-6f1a8e9')
  assert.doesNotMatch(java.text, /Django/)
})

// A kind-only question about what he did lists each job; the title line alone
// says nothing about the work, so quote the first thing he did there too.
test('answers "what did he do at his internships" with the work, not just titles', () => {
  for (const q of ['What did he do at his internships?', 'What did he build at his internship?', 'Tell me about his latest internship']) {
    const got = answer(q).snippets
    assert.deepEqual(got.map((s) => s.doc.id).sort(), ['role-6f1a8e9', 'role-7c3d2b8', 'role-9b2f6a4'], q)
    assert.match(got.find((s) => s.doc.id === 'role-6f1a8e9')!.text, /Intern at NeverEnding.*\. Built and tested 15\+ REST API endpoints/, q)
    assert.match(got.find((s) => s.doc.id === 'role-7c3d2b8')!.text, /\. Reproduced, documented, and verified fixes for 50\+/, q)
  }
  assert.ok(answer('What did he do at his jobs?').snippets.every((s) => /\)\. \S/.test(s.text)))
  // Listing questions keep one line per job.
  for (const q of ['What jobs has he had?', 'Has he done any internships?', 'What was his role at his internship?']) {
    assert.ok(answer(q).snippets.every((s) => /\)\.$/.test(s.text)), q)
  }
})

test('the input hint fits a phone-width field and is a question it answers', () => {
  const panel = readFileSync(new URL('../src/components/AssistantPanel.tsx', import.meta.url), 'utf8')
  const hint = panel.match(/id="ask-input"[^\n]*?placeholder="([^"]+)"/)?.[1]
  assert.ok(hint, 'ask-input has a placeholder')
  // The field is ~209px of 15px Geist at a 360px viewport: about 26 characters before it clips.
  assert.ok(hint.length <= 26, `"${hint}" is clipped on phones`)
  const lead = answer(hint.replace(/^e\.g\.\s*/, '')).snippets[0]
  assert.match(lead?.doc.id ?? '', /^(cinedna|11planner)-/, hint)
  assert.match(lead.text + lead.doc.text, /FastAPI/, hint)
})

test('asking for the resume, CV, or résumé points to the PDF and nothing else', () => {
  for (const q of ['Can I see his resume?', 'Where can I download his résumé PDF?', 'Is there a link to his CV?', 'Send me his curriculum vitae']) {
    const { snippets } = answer(q)
    assert.deepEqual(snippets.map((s) => s.doc.id), ['contact'], q)
    assert.match(snippets[0].text, /resume PDF/, q)
  }
  // "CV" next to a topic is computer vision, not the resume.
  assert.notEqual(answer('Has he done CV projects?').snippets[0]?.doc.id, 'contact')
})

test('answers recommendation and ranking systems without the particle system', () => {
  for (const q of ['Has he built a recommendation system?', 'Has he built a ranking system?', 'Has he built a recommender engine?', 'Does he have experience with recommendation systems?']) {
    const { snippets } = answer(q)
    assert.match(snippets[0]?.doc.id ?? '', /^(cinedna|skills-ai_ml)/, q)
    for (const s of snippets) assert.doesNotMatch(s.text, /particle/, q)
  }
  // The profile says "ranking and retrieval systems", so "retrieval systems" still finds it.
  assert.equal(answer('Has he worked on retrieval systems?').snippets[0]?.doc.id, 'profile')
})

// BM25 used to pick the lead for "List his projects" by whichever summary said "built",
// so editing any project's text could reorder the list.
test('lists projects in the order the site shows them', () => {
  const order = projects.slice(0, 4).map((p) => `${p.id}-summary`).join(' ')
  for (const q of ['List his projects', 'What has he built?', 'Show me his work', 'What projects has he shipped?']) {
    assert.equal(answer(q).snippets.map((s) => s.doc.id).join(' '), order, q)
  }
})

test('answers cloud platform questions with every host he has used', () => {
  assert.equal(answer('What cloud platforms has he used?').snippets[0].doc.id, 'skills-infra')
})

// A stray "solved" in a features list used to outrank every "hardest problem" passage.
test('answers "hardest problem" with the hardest-problem passages', () => {
  const ids = answer('What was the hardest problem he solved?').snippets.map((s) => s.doc.id)
  assert.ok(ids.length > 1 && ids.every((id) => id.endsWith('-hardest')), String(ids))
})
