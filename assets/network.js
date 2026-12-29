---
layout: null
---
// Jekyll renders pages after the posts. Keep only headings and lines with links.
// A single index covers ordinary Markdown and [[wikilinks]] on GitHub Pages.
(() => {
  const glossary = {{ site.data.concepts | jsonify }}
  const base = {{ '/concepts/' | relative_url | jsonify }}
  const notes = [
    {% for item in site.posts %}
      {%- assign lines = item.content | newline_to_br | split: '<br />' -%}
      {%- capture outline -%}
        {%- assign table = false -%}
        {%- for line in lines -%}
          {%- if line contains '<table' -%}{%- assign table = true -%}{%- endif -%}
          {%- if table or line contains '<h2 ' or line contains '<h3 ' or line contains 'href=' or line contains '[[' or line contains '#' or line contains '<pre' or line contains '</pre>' or line contains '\[' or line contains '\]' -%}
            {{- line }}
          {%- endif -%}
          {%- if line contains '</table>' -%}{%- assign table = false -%}{%- endif -%}
        {%- endfor -%}
      {%- endcapture -%}
      {
        url: {{ item.url | relative_url | jsonify }},
        title: {{ item.title | jsonify }},
        slug: {{ item.slug | jsonify }},
        file: {{ item.path | remove_first: '_posts/' | jsonify }},
        aliases: {{ item.aliases | jsonify }},
        label: {% if item.lecture %}"第 {{ item.number }} 讲"{% else %}"{{ item.date | date: '%Y.%m.%d' }}"{% endif %},
        tags: {{ item.tags | jsonify }},
        outline: {{ outline | jsonify }}
      },
    {% endfor %}
  ]
  const node = (tag, text = '', cls = '') => {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    if (text) el.textContent = text
    return el
  }
  function link(href, text, cls) {
    const a = node('a', text, cls)
    a.href = href
    return a
  }
  function decode(value) {
    try { return decodeURIComponent(value) } catch { return value }
  }
  const fragment = value => '#' + encodeURIComponent(value)
  const current = () => decode(location.hash.slice(1))
  const path = value => decode(value).replace(/\/index\.html$/, '/')
  const byPath = new Map()
  const byName = new Map()
  const terms = new Map()
  const definition = name => Object.hasOwn(glossary, name) ? glossary[name] : {}
  function term(name) {
    if (!terms.has(name)) terms.set(name, {name, refs: [], related: new Set()})
    return terms.get(name)
  }
  // Keep multiple sections of the same note, but never duplicate a reference.
  function addRef(list, note, section) {
    if (!list.some(r => r.note === note && r.section === section)) list.push({note, section})
  }
  notes.sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
  for (const note of notes) {
    const tpl = node('template')
    tpl.innerHTML = note.outline
    note.source = tpl.content
    note.refs = []
    note.sections = [...note.source.querySelectorAll('h2[id],h3[id]')]
    note.tags = new Set(note.tags)
    byPath.set(path(note.url), note)
    const file = note.file.replace(/\.md$/i, '')
    note.folder = file.split('/').slice(0,-1).join('/')
    const aliases = [note.title, note.slug, file, file.split('/').pop(), ...[].concat(note.aliases || [])]
    for (const key of new Set(aliases)) {
      if (!byName.has(key)) byName.set(key, [])
      byName.get(key).push(note)
    }
  }

  // Kramdown also recognises a headerless table in a single line containing
  // pipes. Rejoin a row only if its cell boundaries are inside wiki aliases.
  function restoreAliases(root) {
    for (const table of root.querySelectorAll('table')) {
      if (table.tHead || !table.textContent.includes('[[')) continue
      const rows = [...table.rows].map(row => [...row.cells])
      const isAlias = (cell, i) => i === 0 || /^[^\[\]|]+\]\]/.test(cell.textContent)
      const endsName = cell => /\[\[[^\[\]|]+$/.test(cell.textContent)
      if (!rows.length || !rows.every(cells => cells.length > 1 && cells.every(isAlias) &&
          cells.slice(0, -1).every(endsName))) continue
      const p = node('p')
      rows.forEach((cells, j) => {
        if (j) p.append('\n')
        cells.forEach((cell, i) => {
          if (i) p.append('|')
          p.append(...cell.childNodes)
        })
      })
      p.normalize()
      table.replaceWith(p)
    }
  }

  // Do not change literal code, existing links or TeX. Resolve a title or a
  // filename before treating an unrecognised name as a new concept.
  function resolve(name, source) {
    const key = name.replace(/^_posts\//, '').replace(/\.md$/i, '')
    const matches = byName.get(key) || []
    if (matches.length < 2) return matches[0]
    const sameFolder = matches.filter(n => n.folder === source.folder)
    if (sameFolder.length === 1) return sameFolder[0]
    const course = source.folder.split('/')[0]
    const local = matches.filter(n => n.folder.split('/')[0] === course)
    return local.length === 1 ? local[0] : null
  }
  function wikify(root, source) {
    restoreAliases(root)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const nodes = []
    while (walker.nextNode()) {
      const text = walker.currentNode
      if (/[#=]|\[\[/.test(text.data) && !text.parentElement?.closest('pre,code,kbd,samp,a,script,style,textarea,mjx-container,.math')) nodes.push(text)
    }
    for (const text of nodes) {
      const parts = document.createDocumentFragment()
      const tokens = /\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$[^$\n]+\$|(!?)\[\[([^\[\]\n|]+?)(?:\|([^\[\]\n]+))?\]\]|==([^=\n]+)==|(?:^|\s)#([\p{L}\p{N}_/-]+)/gu
      let end = 0
      for (const match of text.data.matchAll(tokens)) {
        const [, embed, target, alias, highlight, tag] = match
        let element, start = match.index
        if (tag) {
          if (!/[\p{L}_]/u.test(tag)) continue
          start += match[0].indexOf('#')
          element = link(base + fragment(tag), '#' + tag)
        } else if (highlight) {
          element = node('mark', highlight)
        } else if (embed) {
          const file = target.trim().replace(/^\/?assets\/images\//, '')
          if (!/\.(png|webp|jpe?g|gif|svg|avif)$/i.test(file) || file.includes('..')) continue
          element = node('img')
          element.src = {{ '/assets/images/' | relative_url | jsonify }} + file.split('/').map(encodeURIComponent).join('/')
          const width = /^\d{1,4}$/.test(alias || '')
          if (width) element.width = Number(alias)
          element.alt = width || !alias ? file.split('/').pop() : alias
          element.loading = 'lazy'
        } else if (target) {
          const [name, heading] = target.split('#').map(x => x.trim())
          const dest = name ? resolve(name,source) : source
          if (dest === null) continue // ambiguous filename, require the path
          const section = dest?.sections.find(s => s.id === heading || s.textContent.trim() === heading)
          const href = dest ? dest.url + (section ? fragment(section.id) : '') : base + fragment(name)
          element = link(href, alias?.trim() || (heading && dest ? heading : name))
        } else continue
        parts.append(text.data.slice(end, start), element)
        end = match.index + match[0].length
      }
      if (end) {
        parts.append(text.data.slice(end))
        text.replaceWith(parts)
      }
    }
  }
  for (const note of notes) {
    wikify(note.source, note)
    let section = null
    for (const item of note.source.querySelectorAll('h2[id],h3[id],a[href]')) {
      if (item.tagName !== 'A') { section = item; continue }
      if (item.closest('pre,code')) continue
      let url
      try { url = new URL(item.getAttribute('href'), location.origin + note.url) } catch { continue }
      if (url.origin !== location.origin) continue
      if (url.pathname === base && url.hash) {
        const name = decode(url.hash.slice(1))
        note.tags.add(name)
        addRef(term(name).refs, note, section)
      }
      const target = byPath.get(path(url.pathname))
      if (target && target !== note) addRef(target.refs, note, section)
    }
    for (const name of note.tags) {
      const refs = term(name).refs
      if (!refs.some(r => r.note === note)) addRef(refs, note, null)
    }
  }
  function connect(a, b) {
    if (a === b || !terms.has(b)) return
    term(a).related.add(b)
    term(b).related.add(a)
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

  function references(container, refs) {
    const rows = container.querySelector('.ref-list')
    container.querySelector('.index-line h2 span').textContent = refs.length
    rows.replaceChildren()
    for (const {note, section} of refs) {
      const a = link(note.url + (section ? fragment(section.id) : ''), '', 'ref')
      const label = node('div')
      label.append(node('strong', section ? section.textContent.trim() : note.title))
      if (section) label.append(node('small', note.title))
      const arrow = node('span', '', 'arrow')
      arrow.innerHTML = `{% include arrow.html %}`
      a.append(node('span', note.label, 'lecture-id'), label, arrow)
      rows.append(a)
    }
  }
  const article = document.querySelector('.paper')
  const note = byPath.get(path(location.pathname))
  if (article && note) {
    const body = article.querySelector('.prose')
    wikify(body, note)
    for (const quote of body.querySelectorAll('blockquote')) {
      const first = quote.querySelector('p')?.firstChild
      if (first?.nodeType !== Node.TEXT_NODE) continue
      const marker = first.data.match(/^\[!([\w-]+)\][+-]?[ \t]*([^\n]*)\n?/)
      if (!marker) continue
      quote.classList.add('callout')
      first.before(node('strong', marker[2].trim() || marker[1].toUpperCase()))
      first.deleteData(0, marker[0].length)
    }
    const tags = article.querySelector('[data-tags]')
    tags.replaceChildren(...[...note.tags].map(name => link(base + fragment(name), '#' + name)))
    for (const a of body.querySelectorAll('a[href]')) {
      if (a.pathname === base && a.origin === location.origin) a.classList.add('term-link')
    }
    const backlinks = article.querySelector('#backlinks')
    const jump = article.querySelector('.jump-references')
    if (note.refs.length) {
      references(backlinks, note.refs)
      jump.querySelector('span').textContent = note.refs.length
      jump.hidden = backlinks.hidden = false
    }
    const rail = document.querySelector('.rail')
    const headings = [...body.querySelectorAll('h2[id]')]
    const toc = headings.map(heading => {
      const li = node('li')
      const a = link(fragment(heading.id), heading.textContent)
      li.append(a)
      rail.querySelector('ol').append(li)
      return a
    })
    if (toc.length || note.refs.length) rail.hidden = false
    else article.classList.add('single')
    if (toc.length && typeof HTMLDialogElement !== 'undefined') {
      const sheet = node('dialog', '', 'toc-sheet')
      sheet.setAttribute('aria-label', '本篇目录')
      const bar = node('div')
      const close = node('button', '×', 'close-toc')
      close.setAttribute('aria-label', '关闭目录')
      bar.append(node('strong', '本篇目录'), close)
      sheet.append(bar, rail.querySelector('ol').cloneNode(true))
      document.body.append(sheet)
      const menu = node('button', '目录', 'open-toc')
      menu.setAttribute('aria-haspopup', 'dialog')
      document.querySelector('.tabs').append(menu)
      menu.addEventListener('click', () => {
        sheet.querySelectorAll('li a').forEach((a,i) => {
          if (i === selected) a.setAttribute('aria-current','location')
          else a.removeAttribute('aria-current')
        })
        sheet.showModal()
      })
      sheet.addEventListener('click', event => {
        if (event.target.closest('a,button') || (event.target === sheet &&
            event.clientY < sheet.getBoundingClientRect().top)) sheet.close()
      })
      matchMedia('(max-width:900px)').addEventListener('change', event => {
        if (!event.matches && sheet.open) sheet.close()
      })
    }
    let selected
    function track() {
      if (!headings.length) return
      // Match the browser's anchor position, including the space above each heading.
      const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const margin = parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0
      const i = headings.filter(h => h.getBoundingClientRect().top <= top + margin + 1).length - 1
      if (selected === i) return
      toc[selected]?.removeAttribute('aria-current')
      toc[i]?.setAttribute('aria-current', 'location')
      selected = i
    }
    function locate() {
      const target = document.getElementById(current())
      if (!target) return
      const details = target.closest('details')
      if (details) details.open = true
      target.scrollIntoView()
    }
    window.addEventListener('scroll', track, {passive:true})
    window.addEventListener('resize', track)
    window.addEventListener('load', () => {
      // Typesetting changes heading positions after the browser's first jump.
      const hash = location.hash
      if (hash) Promise.resolve(window.MathJax?.startup?.promise).then(() => {
        if (location.hash === hash) locate()
      })
      track()
    })
    track()
  }

  const catalog = document.querySelector('.catalog')
  if (!catalog || !terms.size) return
  const picker = catalog.querySelector('.picker')
  const list = document.getElementById('terms')
  const focus = catalog.querySelector('.focus')
  const search = picker.querySelector('input')
  const compact = matchMedia('(max-width: 760px)')
  const fallback = document.querySelector('.fallback')
  const first = terms.has('雅可比矩阵') ? '雅可比矩阵' : terms.keys().next().value
  const entries = [...terms.values()].sort((a, b) => b.refs.length - a.refs.length ||
    a.name.localeCompare(b.name, 'zh-CN'))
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
    const row = term(name)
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
