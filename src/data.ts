export const profile = {
  name: 'Suganeshwara Anand',
  short: 'SA',
  role: 'Software + AI',
  location: 'Detroit, MI',
  timezone: 'America/Detroit',
  email: 'sugianand89@gmail.com',
  github: 'https://github.com/sugianand',
  linkedin: 'https://www.linkedin.com/in/suganeshwara-anand-b86367219/',
  resume: `${import.meta.env?.BASE_URL ?? "./"}resume.pdf`,
  source: 'https://github.com/sugianand/portfolio',
  headline: 'Software Engineer + AI Builder',
  targets: ['AI Engineer', 'ML Engineer', 'Software Engineer', 'Backend', 'Full-Stack'],
  // The M.S. date is from the resume (expected May 2027).
  availability: 'Graduating May 2027. Looking for Summer 2027 internships and co-ops, and full-time roles after.',
  education: [
    { degree: 'M.S. Artificial Intelligence', school: 'Wayne State University', when: 'In progress' },
    { degree: 'B.S. Computer Science, minor in Mathematics', school: 'Wayne State University', when: 'Completed' },
  ],
}

export type Category = 'AI' | 'Full Stack' | 'Realtime' | 'Backend' | 'Games'

export type ArchNode = {
  id: string
  label: string
  /** Short tech name shown under the label. */
  tech: string
  /** One or two sentences shown when the node is focused. */
  detail: string
  /** Column in the diagram, left to right. */
  tier: number
}

export type Project = {
  id: string
  title: string
  year: string
  kind: string
  categories: Category[]
  /** Shown in the featured row with a demo. */
  featured?: boolean
  tagline: string
  body: string
  stack: string[]
  links: { label: string; href: string }[]
  tone: 'orange' | 'cream' | 'green' | 'ink' | 'blue'
  role: string
  status: string
  problem: string
  overview: string
  why: string
  /** What Sugi personally built; omitted where it is not verified. */
  built?: string[]
  /** Only numbers that can be checked in the repo or README. */
  metrics?: { value: string; label: string }[]
  architecture?: { nodes: ArchNode[]; edges: [string, string, string?][] }
  hardest?: string
  features: string[]
  challenges: string[]
  next?: string[]
}

// Every technical claim below is taken from the project's repository (code,
// tests, or README). The "why" sections are drafts worth a personal pass.
export const projects: Project[] = [
  {
    id: 'whereabout',
    title: 'Whereabout',
    year: '2026',
    kind: 'AI / Computer Vision',
    categories: ['AI', 'Games', 'Full Stack'],
    featured: true,
    tagline: 'Can you beat the AI at guessing where a photo was taken?',
    body: 'A geography game against Atlas, a zero-shot CLIP geolocation model.',
    stack: ['Python', 'PyTorch', 'CLIP', 'Next.js', 'TypeScript', 'FastAPI', 'transformers.js', 'MapLibre'],
    links: [
      { label: 'Live', href: 'https://playwhereabout.netlify.app' },
      { label: 'Source', href: 'https://github.com/sugianand/whereabout' },
    ],
    tone: 'blue',
    role: 'Solo',
    status: 'Live at playwhereabout.netlify.app',
    problem: 'Geolocation models are usually a black box: a pin with no sense of how sure the model was or why.',
    overview: 'You and Atlas each pin a photo on a 3D globe, then arcs draw to the true location. Atlas picks a country by prompt-ensembled CLIP, then a city within it, and shows where it looked.',
    why: 'I wanted an ML project people would actually play, with an evaluation honest enough to show where the model fails.',
    built: [
      'Atlas v0: zero-shot CLIP geolocation, country then city',
      'Evaluation harness: 388 photos, bootstrap intervals, a ship rule',
      'Occlusion saliency maps, checked by a deletion test',
      'Next.js game on a 3D globe, with 47 end-to-end specs',
      'Pocket Atlas: CLIP in the browser with transformers.js and int8 embeddings',
    ],
    metrics: [
      { value: '388', label: 'photos from 79 countries' },
      { value: '758 km', label: 'median error, ViT-L/14' },
      { value: '50%', label: 'within 750 km' },
    ],
    architecture: {
      nodes: [
        { id: 'web', label: 'Next.js game', tech: 'static export', tier: 0, detail: 'A pure reducer drives the game over a MapLibre globe, with interchangeable static and API backends.' },
        { id: 'pocket', label: 'Pocket Atlas', tech: 'transformers.js', tier: 0, detail: 'Runs CLIP in the browser against an int8 text index, so your own photo never leaves your device.' },
        { id: 'api', label: 'FastAPI', tech: 'Python', tier: 1, detail: 'Deals rounds, keeps answers server-side until you guess, and scores both you and Atlas.' },
        { id: 'atlas', label: 'Atlas v0', tech: 'CLIP + GeoNames', tier: 2, detail: 'Hierarchical zero-shot geolocation: P(city) = P(country) × P(city | country), plus occlusion saliency maps checked by a deletion test.' },
        { id: 'ci', label: 'Cold-path inference', tech: 'GitHub Actions', tier: 3, detail: 'The model runs once over the catalog in CI and commits its guesses and evaluation, so no visit waits on a model.' },
      ],
      edges: [['web', 'api'], ['api', 'atlas'], ['atlas', 'ci', 'atlas.json'], ['ci', 'web', 'guesses'], ['ci', 'pocket', 'int8 index']],
    },
    hardest: "Not fooling myself. On 388 photos a better number can be noise, so a new model plays only if a paired bootstrap shows it beats Atlas v0. Retrieval refinement and a geocell head both looked promising and both failed that rule (retrieval made the median error 263 km worse), so neither ships. The saliency maps face a test too: hiding the five cells they rank highest cuts Atlas's confidence by 58% on average, versus 24% for five random cells.",
    features: [
      'Hierarchical zero-shot CLIP geolocation, country then city',
      'Occlusion saliency ("where Atlas looked") validated by a deletion test',
      'Private in-browser inference with transformers.js and int8 embeddings',
      "Daily Five, difficulty tiers from the model's own errors, and Country Streak",
      'Fully keyboard-playable, with an end-to-end test that does exactly that',
    ],
    challenges: [
      "Keeping the browser model honest: a real-Chromium test checks its embeddings against PyTorch's before the index ships.",
      'Evaluating on a small set: bootstrap confidence intervals and paired tests instead of single numbers.',
      'Making "85% sure" mean 85%: temperature scaling, chosen by spatially blocked cross-validation, cut calibration error from 8.2% to 3.8%.',
    ],
  },
  {
    id: 'three-clues',
    title: 'Movie in Three Clues',
    year: '2026',
    kind: 'Realtime / Multiplayer',
    categories: ['Realtime', 'Full Stack', 'Backend', 'Games'],
    featured: true,
    tagline: 'A party game with a server-owned clock.',
    body: 'Real-time movie guessing for 2–8 players, plus a Daily Premiere solo puzzle, on Cloudflare Workers and D1.',
    stack: ['TypeScript', 'Next.js', 'React', 'Cloudflare Workers', 'D1 (SQLite)', 'Drizzle', 'Miniflare', 'Vercel'],
    links: [
      { label: 'Live', href: 'https://movie-in-three-clues.vercel.app' },
      { label: 'Source', href: 'https://github.com/sugianand/movie-in-three-clues' },
    ],
    tone: 'cream',
    role: 'Solo: game design, backend, frontend, testing',
    status: 'Live at movie-in-three-clues.vercel.app',
    problem: 'Multiplayer breaks when clocks drift, answers leak, or a refresh drops a player.',
    overview: 'Up to three clues per round; earlier guesses score more. The server owns the clock and scoring, and versioned writes keep concurrent guesses safe.',
    why: 'Most movie trivia covers one film industry. I wanted Indian and American cinema fans in the same room.',
    built: [
      'Game engine: rounds, timing, scoring, teams',
      'Worker API with versioned D1 writes',
      'Typo-tolerant matching that rejects wrong sequels',
      'Unit and Miniflare integration tests',
    ],
    metrics: [
      { value: '2–8', label: 'players per room' },
      { value: '800 ms', label: 'client sync interval' },
      { value: '200', label: 'curated films in play' },
      { value: '72', label: 'test files: 68 unit, 4 integration' },
    ],
    architecture: {
      nodes: [
        { id: 'client', label: 'Next.js client', tech: 'React 19 + TS', tier: 0, detail: 'Renders the lobby, clue cards, timer, and standings. It never decides the outcome; it shows the latest server snapshot. Same-origin route handlers forward its API calls to the Worker.' },
        { id: 'poll', label: 'Snapshot sync', tech: 'poll every 800 ms', tier: 1, detail: 'Clients fetch versioned room snapshots, pause in hidden tabs, and catch up immediately on return. Ordering checks stop a slow, stale response from hiding a newly revealed clue.' },
        { id: 'worker', label: 'Game Worker', tech: 'Cloudflare Workers', tier: 2, detail: 'Owns the clock, clue reveals, scoring, guess validation, host permissions, and the Daily Premiere puzzle, so no client can cheat or drift.' },
        { id: 'd1', label: 'Room state', tech: 'D1 (SQLite)', tier: 3, detail: 'Rooms, players, guesses, and history. Writes carry a version number and fail on conflict, so concurrent guesses are safe.' },
        { id: 'deck', label: 'Movie deck', tech: '200 active films', tier: 3, detail: 'Story, cast, director, and character clues. Decks avoid repeats across games until the pool is exhausted.' },
      ],
      edges: [['client', 'poll'], ['poll', 'worker', 'snapshot'], ['worker', 'd1', 'versioned writes'], ['worker', 'deck']],
    },
    hardest: 'Consistency without WebSockets. Versioned writes, a server-owned clock, and snapshot ordering keep every screen in sync, and integration tests replay full games to prove it.',
    features: [
      '2 to 8 players with room codes, invite links, and individual or team modes',
      'Easy, Normal, and Hard timers with server-controlled clue timing',
      'Answers and other players\' scores stay hidden until the reveal',
      'Reconnects on refresh, and host handoff when the host leaves',
      'Daily Premiere: one shared puzzle a day, with the answer kept on the server until it is solved',
      'Indian and American film collections plus 107 TV shows, filterable by era',
    ],
    challenges: [
      'Fuzzy matching that forgives "Interstelar" but not "Toy Story 2" for "Toy Story".',
      'Equal-team enforcement and team selection permissions across joins and replays.',
      'Rotating 40 games through one room before any title repeats.',
    ],
  },
  {
    id: 'cinedna',
    title: 'CineDNA',
    year: '2026',
    kind: 'AI / Recommendation',
    categories: ['AI', 'Full Stack', 'Backend'],
    featured: true,
    tagline: 'Movies by how they feel, not by genre.',
    body: 'Describe a vibe in plain language; CineDNA ranks films across 14 weighted "DNA" dimensions.',
    stack: ['Python', 'FastAPI', 'React', 'Vite', 'Gemini API', 'TMDB API', 'Vercel', 'Docker', 'GitHub Actions'],
    links: [
      { label: 'Live', href: 'https://cinedna-hpji.onrender.com' },
      { label: 'Source', href: 'https://github.com/sugianand/CineDNA' },
    ],
    tone: 'orange',
    role: 'Solo: design, backend, ranking engine, frontend, deployment',
    status: 'Live, and actively developed',
    problem: 'Genre filters can\'t express "slow-burn, a little dark, no romance."',
    overview: 'CineDNA turns a sentence into a target profile across 14 dimensions, then ranks films by weighted distance to it. On the live site, Gemini reads the request first and reranks real TMDB films. It handles negation, themes, and reference titles like "like Interstellar."',
    why: 'Two "thrillers" can feel nothing alike. I wanted to search by feel, and to build a ranking pipeline end to end.',
    built: [
      'Intent parser: 14 dimensions, negation, reference titles',
      'Weighted-RMSE ranking blended with theme matching',
      'TMDB client that infers DNA for live titles',
      'FastAPI service and React UI, deployed together on Vercel or as one Docker image',
    ],
    metrics: [
      { value: '14', label: 'weighted DNA dimensions' },
      { value: '42', label: 'test files run in CI: API, frontend, extension' },
      { value: '1', label: 'deployment serving the UI and API' },
    ],
    architecture: {
      nodes: [
        { id: 'ui', label: 'React UI', tech: 'Vite', tier: 0, detail: 'A search box and result cards. In development, Vite proxies /api to the backend; in production, both share one origin.' },
        { id: 'api', label: 'FastAPI', tech: 'POST /api/search', tier: 1, detail: 'Validates the query with Pydantic models and orchestrates parsing, retrieval, and ranking. Also serves /api/health and /api/movies. On Vercel, api/index.py exports the same app as a Python function.' },
        { id: 'intent', label: 'Intent parser', tech: 'Gemini, with a rule-based fallback', tier: 2, detail: 'Gemini turns the request into genres, keywords, mood traits, and exclusions, then scores real TMDB films against the exact words. If it fails or has no key, rule-based NLU maps phrases onto 14 dimensions instead.' },
        { id: 'score', label: 'Ranking engine', tech: 'services/scoring.py', tier: 2, detail: 'Weighted RMSE between each film and the target profile, blended with theme overlap. Excluded themes push matches down.' },
        { id: 'catalog', label: 'Movie DNA catalog', tech: 'hand-curated', tier: 3, detail: 'Starter films with hand-scored dimensions, themes, and genres. These are the ground truth the ranker learns its scale from.' },
        { id: 'tmdb', label: 'TMDB API', tech: 'services/tmdb.py', tier: 3, detail: 'Optional live catalog. Dimensions are inferred from TMDB genres, overview keywords, and rating, and only used when a token is set.' },
      ],
      edges: [['ui', 'api', 'query'], ['api', 'intent'], ['intent', 'score', 'target profile'], ['score', 'catalog'], ['score', 'tmdb']],
    },
    hardest: 'Compound requests. "Dark, without romance, like Interstellar" needs negation, excluded themes, and a seed film resolved before ranking, without one exclusion zeroing out every result.',
    features: [
      'Natural-language search: describe a vibe and get ranked recommendations',
      'Negation ("without romance") and reference titles ("like Interstellar")',
      'Live TMDB catalog when configured, with Indian-language titles',
      'REST API with interactive OpenAPI docs',
      'One Vercel project (static SPA plus a Python function for the API), or one multi-stage Docker image',
    ],
    challenges: [
      'Search has to work even when the model does not. Any Gemini failure falls back to the rule-based parser and ranking, which stay transparent and testable.',
      'Inferring DNA for live TMDB titles from sparse metadata without drowning out the hand-curated catalog.',
      'Packaging a Python API and a Vite frontend as one deployable unit with no separate backend URL: on Vercel, API rewrites run before the SPA fallback so refreshed client routes still load and API calls still return JSON.',
    ],
    next: ['Semantic embeddings for retrieval'],
  },
  {
    id: 'portfolio',
    title: 'This Portfolio',
    year: '2026',
    kind: 'Frontend / Graphics / AI',
    categories: ['AI', 'Full Stack'],
    featured: true,
    tagline: 'The site you are on is a project too.',
    body: 'Hand-coded WebGL, a live CineDNA demo, and an in-browser retrieval assistant.',
    stack: ['React 19', 'TypeScript', 'WebGL (GLSL)', 'Canvas 2D', 'Vite', 'GitHub Actions', 'Vercel'],
    links: [{ label: 'Source', href: 'https://github.com/sugianand/portfolio' }],
    tone: 'ink',
    role: 'Solo',
    status: 'Live and continuously deployed',
    problem: 'A portfolio has seconds to prove its owner can build.',
    overview: 'A GLSL shader draws the background, the name is a particle simulation, and the assistant runs BM25 retrieval over this site\'s own data. Every push deploys through CI.',
    why: 'If I claim I build polished, fast software, the site saying it should prove it.',
    built: [
      'GLSL terrain shader with pointer interaction',
      'Fixed-timestep particle name',
      'BM25 assistant with citations and tests',
      'Code-split, accessible, reduced-motion aware',
    ],
    metrics: [
      { value: '0', label: 'runtime deps besides React' },
      { value: '0', label: 'axe accessibility violations' },
      { value: '<100 KB', label: 'initial JavaScript (gzip)' },
    ],
    architecture: {
      nodes: [
        { id: 'data', label: 'data.ts', tech: 'single source of truth', tier: 0, detail: 'Projects, roles, skills, and facts. The UI, the recruiter view, and the assistant all read from it.' },
        { id: 'react', label: 'React UI', tech: 'React 19 + TS', tier: 1, detail: 'Sections, case studies, and overlays. Heavy parts (case studies, previews, the assistant) load as separate chunks on demand.' },
        { id: 'gl', label: 'Render layer', tech: 'WebGL + Canvas 2D', tier: 1, detail: 'A GLSL terrain shader and a particle system, both driven by requestAnimationFrame and paused when not visible.' },
        { id: 'rag', label: 'Assistant', tech: 'BM25 in the browser', tier: 2, detail: 'Chunks the site data into passages, builds an inverted index, ranks passages with BM25 plus an intent-aware rerank, and quotes the best sentences with citations. No server, no API key, and it refuses questions the data cannot answer.' },
        { id: 'ci', label: 'CI/CD', tech: 'GitHub Actions + Vercel', tier: 2, detail: 'Every push to main is linted, tested, and built in GitHub Actions, and Vercel deploys it. The build injects the commit hash and count shown in the footer.' },
      ],
      edges: [['data', 'react'], ['data', 'rag', 'indexed'], ['react', 'gl'], ['react', 'ci', 'push']],
    },
    hardest: 'Doing a lot while staying fast: a half-resolution shader that pauses when hidden, fixed-timestep physics, and code-splitting for everything below the fold.',
    features: [
      'WebGL terrain that bends around the pointer and follows the theme color',
      'Particle-text name that scatters and reforms',
      'Retrieval assistant, recruiter view, ⌘K palette, and side quests',
      'Case studies with interactive architecture diagrams',
    ],
    challenges: [
      'Frame-rate-independent animation so slow devices see the same experience.',
      'Two layers: a 60-second path for recruiters, and depth for engineers.',
    ],
  },
  {
    id: '11planner',
    title: '11Planner',
    year: '2026',
    kind: 'Team Build / Scheduling',
    categories: ['Full Stack', 'AI'],
    tagline: 'Stop scrambling at 11:59.',
    body: 'A team-built study planner that turns deadlines into a weekly schedule.',
    stack: ['Next.js', 'React', 'FastAPI', 'Python', 'Supabase', 'OpenAI API'],
    links: [
      { label: 'Live', href: 'https://my11planner.vercel.app' },
      { label: 'Source', href: 'https://github.com/sugianand/11planner' },
    ],
    tone: 'green',
    role: 'Team project (three contributors)',
    status: 'Live at my11planner.vercel.app',
    problem: 'Students know what\'s due but not when to work on it.',
    overview: 'Courses and tasks go in, or a syllabus PDF; a FastAPI backend estimates hours, ranks by urgency, and schedules study blocks around classes.',
    why: 'We were tired of doing everything the night before, so we built something that plans for you.',
    architecture: {
      nodes: [
        { id: 'next', label: 'Next.js app', tech: 'React + TS', tier: 0, detail: 'Dashboard, tasks, courses, and four calendar views, plus a focus mode with a Pomodoro timer.' },
        { id: 'ext', label: 'Canvas extension', tech: 'Chrome MV3', tier: 0, detail: 'Reads assignments from Canvas and imports them as tasks.' },
        { id: 'api', label: 'FastAPI', tech: 'Python', tier: 1, detail: 'Hosts the schedule generator, the syllabus parser, and the task estimator.' },
        { id: 'est', label: 'Task estimator', tech: 'OpenAI + heuristic', tier: 2, detail: 'Asks an LLM for an hour estimate, caches it by task signature, and falls back to a deterministic heuristic when the model is unavailable.' },
        { id: 'sched', label: 'Schedule generator', tech: 'urgency scoring', tier: 2, detail: 'Ranks tasks by deadline versus effort and fills the week with blocks around classes and daily limits. Covered by unit tests.' },
        { id: 'db', label: 'Supabase', tech: 'PostgreSQL + auth', tier: 3, detail: 'Users, courses, tasks, preferences, and generated blocks.' },
      ],
      edges: [['next', 'api'], ['ext', 'api', 'assignments'], ['api', 'est'], ['api', 'sched'], ['sched', 'db'], ['next', 'db']],
    },
    features: [
      'Schedule generator that ranks tasks by urgency, meaning deadline versus effort',
      'Syllabus PDF upload that auto-fills course details',
      'LLM time estimates with caching and a heuristic fallback',
      'Day, Week, Month, and Year calendar views',
      'Chrome extension that imports Canvas assignments',
    ],
    challenges: [
      'Turning fuzzy preferences (steady vs. crunch, morning vs. night) into scheduling constraints.',
      'Keeping LLM estimates stable and the app usable when the model is unavailable.',
    ],
  },
  {
    id: 'home-cleaning',
    title: 'Home Cleaning Platform',
    year: '2025',
    kind: 'Full Stack / CSC 4710',
    categories: ['Full Stack', 'Backend'],
    tagline: 'A real backend behind a real service.',
    body: 'A split frontend and Express + MySQL backend, deployed independently.',
    stack: ['JavaScript', 'Express 5', 'MySQL', 'Multer', 'Vercel'],
    links: [
      { label: 'Live', href: 'https://csc4710-home-cleaning.vercel.app' },
      { label: 'Backend', href: 'https://github.com/sugianand/csc4710-homeCleaning-backend' },
    ],
    tone: 'blue',
    role: 'Course project (CSC 4710)',
    status: 'Complete and deployed',
    problem: 'Course database projects usually stop at queries in a terminal.',
    overview: 'A service platform with an Express 5 REST API, MySQL, and file uploads, with frontend and backend deployed separately on Vercel.',
    why: 'I wanted the course project to behave like a real product, CORS and uploads included.',
    architecture: {
      nodes: [
        { id: 'fe', label: 'Frontend', tech: 'JavaScript · Vercel', tier: 0, detail: 'The customer-facing site, deployed on its own.' },
        { id: 'api', label: 'REST API', tech: 'Express 5 · Vercel', tier: 1, detail: 'Routes for the service\'s data, CORS configured for the separate frontend origin, and env-based config.' },
        { id: 'up', label: 'Uploads', tech: 'Multer', tier: 2, detail: 'Handles multipart file uploads on the API.' },
        { id: 'db', label: 'Database', tech: 'MySQL', tier: 2, detail: 'A relational schema designed around the service\'s workflows.' },
      ],
      edges: [['fe', 'api', 'HTTPS + CORS'], ['api', 'up'], ['api', 'db', 'mysql2']],
    },
    features: ['REST API on Express 5 with a MySQL data layer', 'File uploads through Multer', 'Separate frontend and backend deployments'],
    challenges: ['A split deployment: CORS, environment variables, and a database reachable from serverless functions.'],
  },
  {
    id: 'spin-the-plate',
    title: 'Spin the Plate',
    year: '2026',
    kind: 'Game / Web',
    categories: ['Games'],
    tagline: "Can't pick dinner? Spin it.",
    body: 'A dinner-picking game with 169 dishes, rarity pulls, daily quests, and synthesized sound.',
    stack: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Web Audio', 'Canvas'],
    links: [{ label: 'Live', href: 'https://spin-the-plate.vercel.app' }],
    tone: 'orange',
    role: 'Solo, built with v0',
    status: 'Live at spin-the-plate.vercel.app',
    problem: 'Picking dinner takes longer than eating it.',
    overview: 'Spin a plate of dishes, and the game rolls a twist, a side, and a drink to go with whatever lands. Levels unlock new platters and plate skins, and everything saves in the browser.',
    why: 'I wanted a small idea to feel great to play: the spin, the sound, and one more reason to come back tomorrow.',
    features: [
      '169 dishes across 9 platters, with a veg-only filter',
      'Weighted rarity from Common to Legendary, plus golden wedges',
      'Every sound synthesized with Web Audio, with no audio files',
      'Daily quests, streaks, levels, and unlockable plate skins',
    ],
    challenges: [
      'Giving everyone the same daily quests without a server, by seeding a small random generator with the date.',
      'Saves that survive a blocked or corrupt browser store, so a bad save never stops the game.',
    ],
  },
]

export type Role = {
  hash: string
  date: string
  type: string
  title: string
  org: string
  place: string
  refs?: string
  diff: string[]
}

export const roles: Role[] = [
  {
    hash: 'a1f09e3',
    date: 'now',
    type: 'feat(ai)',
    title: "M.S. Artificial Intelligence",
    org: 'Wayne State University',
    place: 'Detroit, MI',
    refs: 'HEAD -> main',
    diff: ['B.S. Computer Science with a minor in Mathematics, graduated May 2026', '3.97 GPA', 'Now pursuing a master\'s in Artificial Intelligence, expected May 2027'],
  },
  {
    hash: 'b5e2c71',
    date: 'Jul 2026 - now',
    type: 'feat(lead)',
    title: 'Full-Time Supervisor',
    org: 'TravisMathew',
    place: 'Troy, MI',
    diff: ['Lead, train, and schedule 6-8 associates across inventory, merchandising, and customer operations', 'Analyze $75K-$125K+ in monthly sales and 250+ weekly transactions, tracking KPIs to inform staffing', 'Reconcile 1,000+ SKUs across POS and inventory systems to find discrepancies'],
  },
  {
    hash: '7c3d2b8',
    date: 'May - Aug 2025',
    type: 'feat(qa)',
    title: 'QA Test Engineer Intern',
    org: 'Accurate Technologies Inc.',
    place: 'Novi, MI',
    diff: ['Reproduced, documented, and verified fixes for 50+ software defects with regression testing and root-cause analysis, tracked in TFS', 'Wrote and ran automated and manual tests for ATI VISION, VDA, and VDA VE in embedded automotive ECU test environments', 'Validated ECU communication, diagnostic behavior, and performance across test configurations'],
  },
  {
    hash: '4e8b1d0',
    date: 'Jan 2025 - now',
    type: 'feat(mentor)',
    title: 'Peer Technical Mentor',
    org: 'Wayne State University',
    place: 'Detroit, MI',
    refs: 'origin/mentor',
    diff: ['One-on-one help for undergraduates on programming assignments and debugging', 'Coursework support in data structures, algorithms, and web development', 'Helped students write more readable, better-organized code'],
  },
  {
    hash: '9b2f6a4',
    date: 'Aug - Dec 2024',
    type: 'feat(infra)',
    title: 'Student Assistant Intern, C&IT Helpdesk',
    org: 'Wayne State University',
    place: 'Detroit, MI',
    refs: 'origin/cit',
    diff: ['Built a C# and Blazor self-service portal that automates recurring IT support workflows for students and staff', 'Imaged and deployed 500+ Windows endpoints and resolved hardware, OS, and networking issues', 'Completed 7 rotations across Endpoint Engineering, Networking, Help Desk, Logistics, and the High-Performance Computing team'],
  },
  {
    hash: '2d7e5c1',
    date: 'Jun - Aug 2024',
    type: 'feat(teach)',
    title: 'Summer Technology Coach',
    org: 'Rocket Companies',
    place: 'Detroit, MI',
    diff: ['Coached teams of 2-3 high school students through designing, building, and deploying an HTML, CSS, and JavaScript game in an 8-week, 140-hour program', 'Mentored students on movement, collision detection, scoring, animation, and responsive gameplay', 'Taught debugging while fixing cross-browser and cross-device issues'],
  },
  {
    hash: '6f1a8e9',
    date: 'May - Aug 2024',
    type: 'feat(backend)',
    title: 'Backend Software Developer Intern',
    org: 'NeverEnding',
    place: 'Remote',
    diff: ['Built and tested 15+ REST API endpoints for financial applications with Python, Django, and DRF', 'Integrated React interfaces with the backend for client-server data exchange', 'Contributed to an 8+ feature website revamp over 12 weeks, fixing frontend-backend integration issues and coordinating in GitHub and Jira'],
  },
  {
    hash: '0c4b7f2',
    date: 'Aug 2023 - Mar 2024',
    type: 'init',
    title: 'Math Tutor',
    org: 'Mathnasium',
    place: 'Rochester Hills, MI',
    diff: ['One-on-one instruction in algebra, calculus, and geometry', 'Built custom exam-prep plans that raised student performance'],
  },
]

/** Where a skill shows up. Keys are project ids or the role keys below. */
export const evidenceLabels: Record<string, string> = {
  neverending: 'NeverEnding (internship)',
  ati: 'Accurate Technologies (internship)',
  cit: 'WSU C&IT portal',
  rocket: 'Rocket Companies (teaching)',
}

export type SkillGroup = { key: string; label: string; items: { name: string; evidence?: string[] }[] }

// Evidence lists only places the skill is verifiably used: project repos on
// this site or roles on the resume. Skills without public evidence carry none.
export const skillGroups: SkillGroup[] = [
  { key: 'languages', label: 'Languages', items: [
    { name: 'Python', evidence: ['whereabout', 'cinedna', '11planner', 'neverending'] },
    { name: 'TypeScript', evidence: ['whereabout', 'three-clues', 'portfolio', 'spin-the-plate'] },
    { name: 'JavaScript', evidence: ['home-cleaning', 'rocket'] },
    { name: 'Java' },
    { name: 'C#', evidence: ['cit'] },
    { name: 'C++' },
    { name: 'C' },
    { name: 'SQL', evidence: ['home-cleaning', 'three-clues', '11planner'] },
    { name: 'R' },
    { name: 'Swift' },
    { name: 'Bash' },
  ] },
  { key: 'ai_ml', label: 'AI / ML', items: [
    { name: 'Computer vision (CLIP)', evidence: ['whereabout'] },
    { name: 'Embeddings', evidence: ['whereabout'] },
    { name: 'Recommendation & ranking', evidence: ['cinedna'] },
    { name: 'Rule-based NLU', evidence: ['cinedna'] },
    { name: 'Information retrieval (BM25)', evidence: ['portfolio'] },
    { name: 'LLM APIs', evidence: ['cinedna', '11planner'] },
    { name: 'PyTorch', evidence: ['whereabout'] },
    { name: 'TensorFlow' },
    { name: 'NumPy' },
    { name: 'MATLAB' },
  ] },
  { key: 'backend', label: 'Backend', items: [
    { name: 'FastAPI', evidence: ['whereabout', 'cinedna', '11planner'] },
    { name: 'Django / DRF', evidence: ['neverending'] },
    { name: 'Node.js', evidence: ['home-cleaning'] },
    { name: 'Express', evidence: ['home-cleaning'] },
    { name: 'Cloudflare Workers', evidence: ['three-clues'] },
    { name: 'REST API design', evidence: ['cinedna', 'home-cleaning', 'neverending'] },
  ] },
  { key: 'frontend', label: 'Frontend', items: [
    { name: 'React', evidence: ['cinedna', 'three-clues', 'portfolio', 'neverending'] },
    { name: 'Next.js', evidence: ['whereabout', 'three-clues', '11planner', 'spin-the-plate'] },
    { name: 'Blazor', evidence: ['cit'] },
    { name: 'WebGL / GLSL', evidence: ['portfolio'] },
    { name: 'Canvas', evidence: ['portfolio', 'spin-the-plate'] },
  ] },
  { key: 'data', label: 'Databases', items: [
    { name: 'PostgreSQL (Supabase)', evidence: ['11planner'] },
    { name: 'MySQL', evidence: ['home-cleaning'] },
    { name: 'SQLite (D1)', evidence: ['three-clues'] },
    { name: 'MongoDB' },
    { name: 'Firebase' },
  ] },
  { key: 'infra', label: 'Infra & tools', items: [
    { name: 'Docker', evidence: ['cinedna'] },
    { name: 'GitHub Actions', evidence: ['cinedna', 'portfolio'] },
    { name: 'Vercel', evidence: ['three-clues', 'cinedna', 'portfolio', 'home-cleaning', '11planner'] },
    { name: 'Render', evidence: ['cinedna'] },
    { name: 'Git' },
    { name: 'Linux' },
    { name: 'Jira', evidence: ['neverending'] },
    { name: 'TFS', evidence: ['ati'] },
  ] },
  { key: 'testing', label: 'Testing & QA', items: [
    { name: 'Regression & root-cause analysis', evidence: ['ati'] },
    { name: 'Unit & integration tests', evidence: ['whereabout', 'three-clues', 'cinedna', 'portfolio'] },
    { name: 'Miniflare', evidence: ['three-clues'] },
  ] },
]

/** Flat view of skill names by group. */
export const skills: Record<string, string[]> = Object.fromEntries(skillGroups.map((g) => [g.key, g.items.map((i) => i.name)]))

// Project results first: each number is also stated in its project's case study above.
export const stats = [
  { value: 14, suffix: '', label: 'Ranking dimensions in CineDNA' },
  { value: 79, suffix: '', label: 'Countries Whereabout is tested on' },
  { value: 800, suffix: ' ms', label: 'Room sync in Three Clues' },
  { value: 3.97, suffix: '', label: 'GPA', decimals: 2 },
]

// Off-Screen: life outside work. The section renders these, and the assistant answers from them.
// Each hobby carries its own favorites, so the page shows them on the same row.
// `top` marks a favorite hobby.
export type Hobby = { name: string; text: string; top?: boolean; favorites?: [string, string][] }
export const hobbies: Hobby[] = [
  { name: 'Travel', top: true, text: 'Road trips with the bois: ATV trails in the mountains, weekends in Chicago.' },
  { name: 'Cinema', text: 'Watching everything from the big releases to the deep cuts, then arguing about them.', favorites: [['All-time movie', 'Avengers: Infinity War'], ['TV show', 'Stranger Things']] },
  { name: 'Sports', text: 'Pickup games whenever I can get them. Basketball first, everything else after.', favorites: [['Sport', 'Basketball']] },
  { name: 'Food', text: 'Always trying somewhere new, and I review every spot I go to.', favorites: [['Go-to food', 'Chipotle']] },
]

export const favorites: [string, string][] = hobbies.flatMap((h) => h.favorites ?? [])
