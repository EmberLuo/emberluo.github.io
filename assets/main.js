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

  const box = document.querySelector('.query')
  if (!box) return
  const input = box.querySelector('input')
  const items = [...document.querySelectorAll('.row')]
  const empty = document.getElementById('no-results')
  const normalize = s => s.normalize('NFKC').toLowerCase().trim()
  const entries = items.map(item => normalize(item.textContent + ' ' + item.dataset.keywords))
  box.hidden = false
  function filter() {
    const words = normalize(input.value).split(/\s+/)
    let visible = 0
    items.forEach((item, i) => {
      const row = item.closest('.listing')
      row.hidden = !words.every(word => entries[i].includes(word))
      if (!row.hidden) row.style.setProperty('--order', Math.min(visible++, 5))
    })
    box.closest('.index-line').querySelector('h2 span').textContent = String(visible).padStart(2, '0')
    box.closest('.index').classList.toggle('filtered', Boolean(input.value))
    empty.hidden = visible > 0
  }
  input.addEventListener('input', filter)
  window.addEventListener('pageshow', filter)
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
