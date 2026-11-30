/**
 * Loading screen controller. The markup lives in index.html (so it paints before any script) and the
 * saved theme/logo are applied by theme-boot.js. Here we only report progress and hand over to the app.
 * First visit in a session shows the full intro (about 1.8 s); later loads leave quickly.
 */
const SEEN = 'nova.booted'

function seenBefore(): boolean {
  try {
    const s = sessionStorage.getItem(SEEN) === '1'
    sessionStorage.setItem(SEEN, '1')
    return s
  } catch {
    return false
  }
}

export function finishBoot(): void {
  const boot = typeof document === 'undefined' ? null : document.getElementById('boot')
  if (!boot) return
  const quick = seenBefore() || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  const done = () => {
    boot.style.setProperty('--pn', '1')
    boot.classList.add('done')
    window.setTimeout(() => boot.remove(), 1100)
  }
  boot.style.setProperty('--pn', '0.6')
  window.setTimeout(done, quick ? 150 : 1800)
}
