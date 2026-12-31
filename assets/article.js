(() => {
  const {article:note, base, node, link, current, fragment, references, wikify, scanMath} = blogIndex

  async function renderMath(body) {
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
    const jobs = []
    while (walker.nextNode()) {
      const text = walker.currentNode
      if (text.parentElement.closest('pre,code,kbd,samp,script,style,textarea,.katex,.math')) continue
      const formulas = scanMath(text.data)
      if (formulas.length) jobs.push({text, formulas})
    }
    if (!jobs.length) return

    const baseURL = 'https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.'
    function load(tag, attrs) {
      return new Promise((resolve, reject) => {
        const el = node(tag)
        Object.assign(el, {crossOrigin:'anonymous', onload:resolve, onerror:reject}, attrs)
        document.head.append(el)
      })
    }
    try {
      await Promise.all([
        load('link', {rel:'stylesheet', href:baseURL + 'css'}),
        load('script', {src:baseURL + 'js'})
      ])
    } catch {
      return // Keep the original TeX readable if the CDN is unavailable.
    }
    for (const {text, formulas} of jobs) {
      const parts = document.createDocumentFragment()
      let offset = 0
      for (const {start, end, tex, displayMode} of formulas) {
        const span = node('span')
        katex.render(tex, span, {displayMode, throwOnError:false, errorColor:'currentColor'})
        parts.append(text.data.slice(offset, start), span)
        offset = end
      }
      parts.append(text.data.slice(offset))
      text.replaceWith(parts)
    }
    await document.fonts.ready
  }

  function renderArticle() {
    const article = document.querySelector('.paper')
    if (!article || !note) return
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
    const mathReady = article.querySelector('[data-math]') ? renderMath(body) : Promise.resolve()
    buildOutline(article, body, note.refs.length > 0, mathReady)
  }

  function buildOutline(article, body, hasRefs, mathReady) {
    const rail = article.querySelector('.rail')
    const headings = [...body.querySelectorAll('h2[id]')]
    const toc = headings.map(heading => {
      const li = node('li')
      const a = link(fragment(heading.id), heading.textContent)
      li.append(a)
      rail.querySelector('ol').append(li)
      return a
    })
    rail.hidden = !toc.length && !hasRefs
    if (!toc.length) {
      rail.querySelector('h2').hidden = true
      return
    }
    if (typeof HTMLDialogElement !== 'undefined') {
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
    let threshold
    function measure() {
      // Match the browser's anchor position, including the space above each heading.
      const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const margin = parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0
      threshold = top + margin + 1
      track()
    }
    function track() {
      const i = headings.findLastIndex(h => h.getBoundingClientRect().top <= threshold)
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
    window.addEventListener('resize', measure)
    window.addEventListener('load', () => {
      // Typesetting changes heading positions after the browser's first jump.
      const hash = location.hash
      mathReady.then(() => {
        if (hash && location.hash === hash) locate()
        measure()
      })
    })
    measure()
  }

  renderArticle()
})()
