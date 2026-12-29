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

  const box = document.querySelector('.query')
  if (!box) return
  const input = box.querySelector('input')
  const items = [...document.querySelectorAll('.row')]
  const empty = document.getElementById('no-results')
  const normalize = s => s.normalize('NFKC').toLowerCase().trim()
  const entries = items.map(item => normalize(item.textContent + ' ' + item.dataset.keywords))
  const select = document.querySelector('.choose select')
  const groups = [...document.querySelectorAll('.course-group')]
  select.parentElement.hidden = box.hidden = false
  function filter() {
    const words = normalize(input.value).split(/\s+/)
    let visible = 0
    items.forEach((item, i) => {
      const row = item.closest('.listing')
      const group = row.closest('.course-group')
      row.hidden = (select.value && group.dataset.course !== select.value) || !words.every(word => entries[i].includes(word))
      if (!row.hidden) row.style.setProperty('--order', Math.min(visible++, 5))
    })
    for (const group of groups) {
      const count = group.querySelectorAll('.listing:not([hidden])').length
      group.hidden = !count
      group.querySelector('header span').textContent = count + ' 篇'
    }
    box.closest('.index-line').querySelector('h2 span').textContent = String(visible).padStart(2, '0')
    box.closest('.index').classList.toggle('filtered', Boolean(input.value))
    empty.hidden = visible > 0
  }
  input.addEventListener('input', filter)
  function restore() {
    select.value = new URLSearchParams(location.search).get('course') || ''
    if (select.selectedIndex < 0) select.value = ''
    filter()
  }
  select.addEventListener('change', () => {
    const url = new URL(location.href)
    if (select.value) url.searchParams.set('course', select.value)
    else url.searchParams.delete('course')
    history.pushState(null, '', url)
    filter()
  })
  window.addEventListener('pageshow', restore)
  window.addEventListener('popstate', restore)
  restore()
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    if (event.key === '/' && document.activeElement !== input) {
      event.preventDefault()
      input.focus()
    } else if (event.key === 'Escape' && document.activeElement === input) {
      input.value = ''
      filter()
      input.blur()
    }
  })
})()
