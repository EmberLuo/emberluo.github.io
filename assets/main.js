(() => {
  const KEY = 'ember-theme'
  const theme = document.querySelector('[data-theme-switch]')
  const root = document.documentElement
  const media = matchMedia('(prefers-color-scheme: dark)')
  const read = () => {
    try {
      const value = localStorage.getItem(KEY)
      return value === 'dark' || value === 'light' ? value : null
    } catch { return null }
  }
  const system = () => media.matches ? 'dark' : 'light'
  const apply = (value = read() || system()) => {
    root.dataset.theme = value
    if (!theme) return
    const dark = value === 'dark'
    theme.setAttribute('aria-pressed', String(dark))
    theme.setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式')
  }
  apply()
  theme?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    apply(next)
    // Returning to the system's current color clears the manual override.
    try {
      if (next === system()) localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch {}
  })
  const onSystem = () => { if (!read()) apply(system()) }
  if (media.addEventListener) media.addEventListener('change', onSystem)
  else media.addListener?.(onSystem)
  addEventListener('storage', e => {
    if (e.key === KEY || e.key === null) apply()
  })
  addEventListener('pageshow', e => { if (e.persisted) apply() })

  // Fetch only likely same-site navigations, leaving data-saver visits alone.
  const connection = navigator.connection
  if (!connection?.saveData && !/2g/.test(connection?.effectiveType || '')) {
    const seen = new Set()
    let hover
    function prefetch(a) {
      if (!a || a.hasAttribute('download') || a.origin !== location.origin ||
          !a.pathname.endsWith('/') || a.pathname === location.pathname || seen.size >= 12) return
      const href = a.origin + a.pathname + a.search
      if (seen.has(href)) return
      seen.add(href)
      const link = document.createElement('link')
      Object.assign(link, {rel:'prefetch', as:'document', href})
      document.head.append(link)
    }
    document.addEventListener('pointerover', e => {
      const a = e.target.closest('a[href]')
      if (a && e.pointerType === 'mouse') hover = setTimeout(() => prefetch(a), 65)
    })
    document.addEventListener('pointerout', () => clearTimeout(hover))
    for (const type of ['focusin', 'touchstart']) {
      document.addEventListener(type, e => prefetch(e.target.closest('a[href]')), {passive:true})
    }
  }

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
