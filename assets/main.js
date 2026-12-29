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
  const picker = document.querySelector('.choose')
  const trigger = picker.querySelector('summary')
  const menu = picker.querySelector('.options')
  const courses = [...menu.querySelectorAll('button')]
  const groups = [...document.querySelectorAll('.course-group')]
  let selected = courses[0]
  picker.hidden = box.hidden = false

  // The fixed tabs on small screens take up part of the space below the menu.
  function placeMenu() {
    if (!picker.open) return
    const rect = trigger.getBoundingClientRect()
    const tabs = header.querySelector('.tabs')
    const bottom = getComputedStyle(tabs).position === 'fixed' ? tabs.getBoundingClientRect().top : innerHeight
    const above = rect.top - Math.max(0, header.getBoundingClientRect().bottom) - 16
    const below = bottom - rect.bottom - 24
    const up = below < Math.min(menu.scrollHeight + 2, 360) && above > below
    picker.classList.toggle('above', up)
    menu.style.maxHeight = Math.max(96, Math.min(up ? above : below, 360)) + 'px'
  }
  picker.addEventListener('toggle', () => {
    if (!picker.open) return
    placeMenu()
    const current = menu.querySelector(':focus') || selected
    menu.scrollTop = current.offsetTop - (menu.clientHeight - current.offsetHeight) / 2
  })
  window.addEventListener('resize', placeMenu)
  function closeOutside(event) {
    if (picker.open && !picker.contains(event.target)) picker.open = false
  }
  document.addEventListener('click', closeOutside)
  document.addEventListener('focusin', closeOutside)
  function closeMenu() {
    picker.open = false
    trigger.focus({preventScroll:true})
  }
  picker.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    const i = courses.indexOf(event.target)
    let next
    if (event.key === 'ArrowDown') next = i < 0 ? selected : courses[i + 1]
    else if (event.key === 'ArrowUp') next = i < 0 ? selected : courses[i - 1]
    else if (picker.open && event.key === 'Home') next = courses[0]
    else if (picker.open && event.key === 'End') next = courses[courses.length - 1]
    else return
    event.preventDefault()
    picker.open = true
    next?.focus()
  })

  const reveals = []
  function stopReveals() {
    for (const animation of reveals) animation.cancel()
    reveals.length = 0
  }
  reduced.addEventListener('change', stopReveals)
  function filter(animate = false) {
    stopReveals()
    const words = normalize(input.value).split(/\s+/)
    let visible = 0
    items.forEach((item, i) => {
      const row = item.closest('.listing')
      const group = row.closest('.course-group')
      const wasHidden = row.hidden
      row.hidden = (selected.value && group.dataset.course !== selected.value) || !words.every(word => entries[i].includes(word))
      if (row.hidden) return
      if ((animate || wasHidden) && visible < 5 && !reduced.matches) {
        reveals.push(row.animate([{opacity:.35,transform:'translateX(-8px)'},{opacity:1,transform:'none'}],
          {duration:280, delay:visible * 45, fill:'backwards', easing:'cubic-bezier(.22,1,.36,1)'}))
      }
      visible++
    })
    for (const group of groups) {
      const count = group.querySelectorAll('.listing:not([hidden])').length
      group.hidden = !count
      group.querySelector('header span').textContent = count + ' 篇'
    }
    box.closest('.index-line').querySelector('h2 span').textContent = String(visible).padStart(2, '0')
    empty.hidden = visible > 0
  }
  input.addEventListener('input', () => filter())
  function restore() {
    const course = new URLSearchParams(location.search).get('course')
    const previous = selected
    selected = courses.find(button => button.value === course) || courses[0]
    picker.open = false
    trigger.querySelector('[data-selection]').textContent = selected.value || '全部课程'
    for (const button of courses) button.setAttribute('aria-pressed', String(button === selected))
    filter(previous !== selected)
  }
  menu.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    closeMenu()
    if (button === selected) return
    const url = new URL(location.href)
    if (button.value) url.searchParams.set('course', button.value)
    else url.searchParams.delete('course')
    history.pushState(null, '', url)
    restore()
  })
  window.addEventListener('pageshow', restore)
  window.addEventListener('popstate', restore)
  restore()
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    if (event.key === '/' && document.activeElement !== input) {
      event.preventDefault()
      input.focus()
    } else if (event.key === 'Escape' && picker.open) {
      event.preventDefault()
      closeMenu()
    } else if (event.key === 'Escape' && document.activeElement === input) {
      input.value = ''
      filter()
      input.blur()
    }
  })
})()
