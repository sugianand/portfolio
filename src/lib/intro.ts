// The opening film plays on every load of the home page, reloads included. A deep link (a
// case study, the quick summary, a section) goes straight to what was linked, reduced motion
// skips it, and so do automated browsers (audits, crawlers). ?intro forces it for testing.
const SECTIONS = /^#(about|projects|log|github|personal|contact)$/

// Reloading on a section link is starting over, not following it, so the film plays then too.
const reloaded = () => performance.getEntriesByType('navigation').some((n) => (n as PerformanceNavigationTiming).type === 'reload')

function decide(): boolean {
  try {
    const query = new URLSearchParams(window.location.search)
    const { hash } = window.location
    if (query.has('intro')) return true
    if (query.has('nointro')) return false
    if (hash && hash !== '#top' && !(SECTIONS.test(hash) && reloaded())) return false
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    return !navigator.webdriver
  } catch {
    return false
  }
}

export const introWillPlay = typeof window !== 'undefined' && decide()

// It ends on the hero name, so the page has to be at the top, not where a reload left off.
if (introWillPlay) {
  history.scrollRestoration = 'manual'
  if (window.location.hash) history.replaceState(history.state, '', window.location.pathname + window.location.search)
  window.scrollTo(0, 0)
}

/** Data saver and slow connections get the short drawn title instead of the film. */
export const filmFits = () => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  return !connection?.saveData && !/2g|3g/.test(connection?.effectiveType ?? '')
}
