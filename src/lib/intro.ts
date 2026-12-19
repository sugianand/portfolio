// The title card plays once per visit, on the plain home page only. A deep link (a case
// study, the quick summary, a section) goes straight to what was linked, reduced motion
// skips it, and so do automated browsers (audits, crawlers). ?intro forces it for testing.
const KEY = 'sa-intro-seen'

function decide(): boolean {
  try {
    const query = new URLSearchParams(window.location.search)
    if (query.has('intro')) return true
    if (query.has('nointro') || sessionStorage.getItem(KEY)) return false
    if (window.location.hash && window.location.hash !== '#top') return false
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    return !navigator.webdriver
  } catch {
    return false
  }
}

export const introWillPlay = typeof window !== 'undefined' && decide()

export const markIntroSeen = () => {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* private mode: it just plays again next visit */
  }
}
