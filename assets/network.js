---
layout: null
---
// Jekyll renders pages after the posts. Keep only headings and lines with links.
// A single index covers ordinary Markdown and [[wikilinks]] on GitHub Pages.
const blogIndex = (() => {
  const base = {{ '/concepts/' | relative_url | jsonify }}
  const notes = {% include post-index.js %}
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
  const path = value => decode(value).replace(/\/index\.html$/, '/').replace(/\/$/, '')
  const byPath = new Map()
  const byFile = new Map()
  const byName = new Map()
  const terms = new Map()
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
    delete note.outline
    note.source = tpl.content
    note.refs = []
    note.sections = [...note.source.querySelectorAll('h2[id],h3[id]')].map(h => ({
      id: h.id, title: h.textContent.trim()
    }))
    note.tags = new Set(note.tags)
    byPath.set(path(note.url), note)
    const file = note.file.replace(/\.(md|markdown)$/i, '')
    byFile.set(file, note)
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
    const key = name.replace(/^_posts\//, '').replace(/\.(md|markdown)$/i, '')
    if (/^\.\.?\//.test(key)) {
      const parts = source.folder ? source.folder.split('/') : []
      for (const part of key.split('/')) {
        if (part === '..') {
          if (!parts.length) return null
          parts.pop()
        } else if (part !== '.') parts.push(part)
      }
      return byFile.get(parts.join('/')) || null
    }
    if (byFile.has(key)) return byFile.get(key)
    if (name.startsWith('_posts/')) return null
    const matches = byName.get(key) || []
    if (matches.length < 2) return matches[0]
    const sameFolder = matches.filter(n => n.folder === source.folder)
    if (sameFolder.length === 1) return sameFolder[0]
    const category = source.folder.split('/')[0]
    const local = matches.filter(n => n.folder.split('/')[0] === category)
    return local.length === 1 ? local[0] : null
  }
  // The index and the reader must agree about which delimiters protect wiki syntax.
  function scanMath(text) {
    const formulas = []
    const starts = /\\\(|\\\[|\$\$?/g
    const ends = {'\\(': '\\)', '\\[': '\\]', '$$': '$$'}
    let match
    while ((match = starts.exec(text))) {
      const open = match[0], start = match.index, from = starts.lastIndex
      const close = ends[open] || '$'
      if (text[start - 1] === '\\') continue
      let end = text.indexOf(close, from)
      if (end < 0) continue
      if (open === '$') {
        if (/[A-Za-z0-9_]/.test(text[start - 1] || '') || /\s/.test(text[from])) continue
        while (end >= 0 && text[end - 1] === '\\') end = text.indexOf('$', end + 1)
        if (end < 0) continue
        const body = text.slice(from, end), after = text[end + 1] || ''
        // An invalid closing dollar can still open the next formula after a price.
        if (/\n|\s$/.test(body) || /[A-Za-z0-9_$\\]/.test(after)) continue
        if (/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/.test(body) && !/[\\^_=<>+*/|{}()-]/.test(body)) continue
      }
      starts.lastIndex = end + close.length
      const tex = text.slice(from, end).trim()
      if (tex) formulas.push({start, end: starts.lastIndex, tex, displayMode: open === '$$' || open === '\\['})
    }
    return formulas
  }

  function wikify(root, source, indexing = false) {
    restoreAliases(root)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const nodes = []
    while (walker.nextNode()) {
      const text = walker.currentNode
      if (/[#=]|\[\[/.test(text.data) && !text.parentElement?.closest('pre,code,kbd,samp,a,script,style,textarea,.katex,.math')) nodes.push(text)
    }
    for (const text of nodes) {
      const parts = document.createDocumentFragment()
      const formulas = scanMath(text.data)
      const tokens = /(!?)\[\[([^\[\]\n|]+?)(?:\|([^\[\]\n]+))?\]\]|==([^=\n]+)==|(?:^|\s)#([\p{L}\p{N}_/-]+)/gu
      let end = 0
      for (const match of text.data.matchAll(tokens)) {
        if (formulas.some(f => match.index < f.end && match.index + match[0].length > f.start)) continue
        const [, embed, target, alias, highlight, tag] = match
        let element, start = match.index
        if (tag) {
          if (!/[\p{L}_]/u.test(tag)) continue
          start += match[0].indexOf('#')
          element = link(base + fragment(tag), '#' + tag)
        } else if (highlight) {
          if (indexing) continue
          element = node('mark', highlight)
        } else if (embed) {
          if (indexing) continue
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
          if (dest === null) continue // ambiguous or missing file
          const section = dest?.sections.find(s => s.id === heading || s.title === heading)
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
    wikify(note.source, note, true)
    let section = null, heading = 0
    for (const item of note.source.querySelectorAll('h2[id],h3[id],a[href]')) {
      if (item.tagName !== 'A') { section = note.sections[heading++]; continue }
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
    delete note.source
    for (const name of note.tags) {
      const refs = term(name).refs
      if (!refs.some(r => r.note === note)) addRef(refs, note, null)
    }
  }
  function references(container, refs) {
    const rows = container.querySelector('.ref-list')
    container.querySelector('.index-line h2 span').textContent = refs.length
    rows.replaceChildren()
    for (const {note, section} of refs) {
      const a = link(note.url + (section ? fragment(section.id) : ''), '', 'ref')
      const label = node('div')
      label.append(node('strong', section ? section.title : note.title))
      if (section) label.append(node('small', note.title))
      const arrow = node('span', '', 'arrow')
      arrow.innerHTML = `{% include arrow.html %}`
      a.append(node('span', note.label, 'lecture-id'), label, arrow)
      rows.append(a)
    }
  }

  return {base, node, link, current, fragment, decode, references, wikify, scanMath, terms,
    article: byPath.get(path(location.pathname))}
})()
