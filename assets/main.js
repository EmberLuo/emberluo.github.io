(() => {
  const theme = document.querySelector('[data-theme-switch]')
  const root = document.documentElement
  const sync = () => theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'))
  theme.hidden = false
  sync()
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
    sync()
    try { localStorage.setItem('ember-theme', root.dataset.theme) } catch {}
  })

  const header = document.querySelector('.masthead')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // Ignore overscroll at either end on iOS.
  const position = () => Math.max(0, Math.min(scrollY, root.scrollHeight - root.clientHeight))
  let lastY = position()
  let offset = 0
  let timer
  function moveHeader(distance, settle = false) {
    offset = distance
    header.classList.toggle('settling', settle)
    header.style.setProperty('--header-top', -offset + 'px')
  }
  function resetHeader() {
    clearTimeout(timer)
    lastY = position()
    moveHeader(0)
  }
  reduced.addEventListener('change', resetHeader)
  header.addEventListener('focusin', resetHeader)
  new ResizeObserver(resetHeader).observe(header)
  addEventListener('scroll', () => {
    const y = position()
    const delta = y - lastY
    lastY = y
    if (!delta || reduced.matches) return
    clearTimeout(timer)
    const height = header.offsetHeight
    if (header.classList.contains('settling')) offset = -header.getBoundingClientRect().top
    const next = Math.max(0, Math.min(height, y, offset + delta))
    if (next === offset && !header.classList.contains('settling')) return
    moveHeader(next, Math.abs(delta) >= height)
    if (next > 0 && next < height) {
      timer = setTimeout(() => moveHeader(y >= height && delta > 0 ? height : 0, true), 150)
    }
  }, { passive: true })
})()
