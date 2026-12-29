(() => {
  const archive = document.querySelector('#articles')
  const input = archive.querySelector('input[type=search]')
  const total = archive.querySelector('[data-count]')
  const empty = archive.querySelector('#no-results')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const header = document.querySelector('.masthead')
  const picker = archive.querySelector('.choose')
  const trigger = picker.querySelector('summary')
  const menu = picker.querySelector('.options')
  const normalize = text => text.normalize('NFKC').toLowerCase().trim()
  const counts = new Map()
  const items = [...archive.querySelectorAll('.listing')].map(row => {
    const category = row.dataset.category
    counts.set(category, (counts.get(category) || 0) + 1)
    const link = row.querySelector('.row')
    const text = normalize([category, category.replace(/[.\s]/g, ''), link.textContent, link.dataset.keywords].join(' '))
    return {row, category, text}
  })
  if (!items.length) return
  for (const [category, count] of counts) {
    const button = document.createElement('button')
    const label = document.createElement('span')
    label.textContent = count + ' 篇'
    button.type = 'button'
    button.value = category
    button.append(category, label)
    menu.append(button)
  }
  const options = [...menu.querySelectorAll('button')]
  const series = [...archive.querySelectorAll('.series')]
  let selected = options[0]
  archive.querySelector('.tools').hidden = false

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
    const i = options.indexOf(event.target)
    let next
    if (event.key === 'ArrowDown') next = i < 0 ? selected : options[i + 1]
    else if (event.key === 'ArrowUp') next = i < 0 ? selected : options[i - 1]
    else if (picker.open && event.key === 'Home') next = options[0]
    else if (picker.open && event.key === 'End') next = options[options.length - 1]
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
    for (const {row, category, text} of items) {
      const wasHidden = row.hidden
      row.hidden = Boolean(selected.value && category !== selected.value) || !words.every(word => text.includes(word))
      if (row.hidden) continue
      if ((animate || wasHidden) && visible < 5 && !reduced.matches) {
        reveals.push(row.animate([{opacity:.35,transform:'translateX(-8px)'},{opacity:1,transform:'none'}],
          {duration:280, delay:visible * 45, fill:'backwards', easing:'cubic-bezier(.22,1,.36,1)'}))
      }
      visible++
    }
    for (const section of series) section.hidden = !section.querySelector('.listing:not([hidden])')
    total.textContent = String(visible).padStart(2, '0')
    empty.hidden = visible > 0
  }
  input.addEventListener('input', () => filter())
  function restore() {
    const params = new URLSearchParams(location.search)
    // Old links used ?course=…#courses, including a label for loose posts.
    const legacy = params.get('course')
    const category = params.get('category') ?? (legacy === '独立笔记' ? '独立文章' : legacy)
    const previous = selected
    selected = options.find(button => button.value === category) || options[0]
    picker.open = false
    trigger.querySelector('[data-selection]').textContent = selected.value || '全部分类'
    for (const button of options) button.setAttribute('aria-pressed', String(button === selected))
    filter(previous !== selected)
  }
  menu.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    closeMenu()
    if (button === selected) return
    const url = new URL(location.href)
    url.searchParams.delete('course')
    if (button.value) url.searchParams.set('category', button.value)
    else url.searchParams.delete('category')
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
