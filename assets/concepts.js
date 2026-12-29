---
layout: null
---
(() => {
  const {terms, node, link, fragment, decode, current, references} = blogIndex
  const glossary = {{ site.data.concepts | jsonify }}
  const definition = name => Object.hasOwn(glossary, name) ? glossary[name] : {}
  function connect(a, b) {
    if (a === b || !terms.has(b)) return
    terms.get(a).related.add(b)
    terms.get(b).related.add(a)
  }
  for (const {name} of terms.values()) {
    for (const other of definition(name).links || []) connect(name, other)
  }
  // A newly written concept is navigable immediately, even without a definition.
  for (const {name, refs} of terms.values()) {
    if (!definition(name).text) {
      for (const ref of refs) for (const other of ref.note.tags) connect(name, other)
    }
  }

  const catalog = document.querySelector('.catalog')
  if (!catalog || !terms.size) return
  const picker = catalog.querySelector('.picker')
  const list = document.getElementById('terms')
  const focus = catalog.querySelector('.focus')
  const search = picker.querySelector('input')
  const compact = matchMedia('(max-width: 760px)')
  const fallback = document.querySelector('.fallback')
  const entries = [...terms.values()].sort((a, b) => b.refs.length - a.refs.length ||
    a.name.localeCompare(b.name, 'zh-CN'))
  const featured = catalog.dataset.featured
  const first = terms.has(featured) ? featured : entries[0].name
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s–-]+/g, '')
  const buttons = entries.map(({name, refs}) => {
    const a = link(fragment(name), name)
    a.append(node('span', String(refs.length)))
    a.dataset.search = normalize(name + ' ' + (definition(name).en || ''))
    list.append(a)
    return a
  })
  picker.querySelector('[data-total]').textContent = terms.size

  // Each arm points to an actual related concept. Additional links are listed
  // underneath so the diagram never has overlapping text on a small screen.
  function graph(name, related) {
    const area = focus.querySelector('.connections')
    area.hidden = !related.size
    const diagram = area.querySelector('.diagram')
    const extra = area.querySelector('.extra')
    const names = [...related]
    const max = Math.min(6, names.length)
    const left = Math.ceil(max / 2)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 100 100')
    svg.setAttribute('preserveAspectRatio', 'none')
    svg.setAttribute('aria-hidden', 'true')
    const center = node('strong', name)
    diagram.replaceChildren(svg, center)
    extra.replaceChildren()
    // With non-scaling strokes, dash lengths are measured in screen pixels.
    const width = diagram.clientWidth, height = diagram.clientHeight
    for (let i = 0; i < names.length; i++) {
      const a = link(fragment(names[i]), names[i])
      if (i >= max) { extra.append(a); continue }
      const before = i < left
      const x = before ? 17 : 83
      const rows = before ? left : max - left
      const y = 50 + ((before ? i : i - left) - (rows - 1) / 2) * (rows === 3 ? 32 : 42)
      const line = document.createElementNS(svg.namespaceURI, 'path')
      const bend = before ? 33.5 : 66.5
      line.setAttribute('d', 'M50 50 H' + bend + ' V' + y + ' H' + x)
      const length = (width * Math.abs(x - 50) + height * Math.abs(y - 50)) / 100
      line.style.setProperty('--length', Math.ceil(length) + 'px')
      // Draw opposite branches together, then bring in the terms at their ends.
      const delay = (before ? i : i - left) * 45 + 'ms'
      line.style.setProperty('--delay', delay)
      a.style.setProperty('--delay', delay)
      const trace = () => line.classList.toggle('traced', a.matches(':hover,:focus-visible'))
      for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) a.addEventListener(event, trace)
      svg.append(line)
      a.style.left = x + '%'
      a.style.top = y + '%'
      diagram.append(a)
    }
  }

  function filter() {
    const query = normalize(search.value)
    for (const a of buttons) a.hidden = !a.dataset.search.includes(query)
    picker.querySelector('p').hidden = buttons.some(a => !a.hidden)
  }
  function display() {
    const name = terms.has(current()) ? current() : first
    const row = terms.get(name)
    const def = definition(name)
    for (const a of buttons) a.removeAttribute('aria-current')
    const selected = buttons.find(a => decode(a.hash.slice(1)) === name)
    selected.setAttribute('aria-current', 'true')
    if (selected.hidden) {
      search.value = ''
      filter()
    }
    if (compact.matches) picker.open = false
    if (picker.open) {
      const at = selected.offsetTop
      if (at < list.scrollTop || at + selected.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = at - list.clientHeight / 2
      }
    }
    focus.querySelector('.definition h2').textContent = name
    focus.querySelector('[lang=en]').textContent = def.en || ''
    focus.querySelector('.meaning').textContent = def.text || ''
    document.title = name + ' · 知识点 · ' + {{ site.author | jsonify }}
    graph(name, row.related)
    references(focus, row.refs)
  }
  function pick() {
    display()
    if (catalog.getBoundingClientRect().top < 0) catalog.scrollIntoView({block:'start'})
    focus.focus({preventScroll:true})
  }
  focus.tabIndex = -1
  fallback.remove()
  catalog.hidden = false
  display()
  catalog.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]')
    if (a && a.hash === location.hash) pick()
  })
  window.addEventListener('hashchange', () => { if (current() !== 'main') pick() })
  compact.addEventListener('change', () => { picker.open = !compact.matches })
  search.addEventListener('input', filter)
  window.addEventListener('pageshow', filter)
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
    if (e.key === '/' && document.activeElement !== search) {
      e.preventDefault()
      picker.open = true
      search.focus()
    } else if (document.activeElement === search) {
      if (e.key === 'Escape') {
        e.preventDefault()
        search.value = ''
        filter()
        search.blur()
        if (compact.matches) picker.open = false
      } else if (e.key === 'Enter') buttons.find(a => !a.hidden)?.click()
    }
  })
})()
