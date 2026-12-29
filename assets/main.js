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
    items.forEach((item,i) => { item.closest('.listing').hidden = !words.every(word => entries[i].includes(word)) })
    empty.hidden = items.some(item => !item.closest('.listing').hidden)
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
