(() => {
  const book = document.querySelector('.book')
  if (book && navigator.pdfViewerEnabled && window.matchMedia('(min-width: 720px)').matches) {
    book.hidden = false
    book.addEventListener('toggle', () => {
      if (!book.open || book.querySelector('iframe')) return
      const frame = document.createElement('iframe')
      frame.title = 'MIT 18.S096 合订本'
      frame.referrerPolicy = 'no-referrer'
      frame.src = book.querySelector('a').href
      book.append(frame)
    })
  }

  const demo = document.querySelector('.demo')
  if (!demo) return
  const direction = demo.querySelector('select')
  const step = demo.querySelector('input')
  const [time, linear, exact, remainder] = demo.querySelectorAll('output')
  function update() {
    const t = Number(step.value) / 100
    const [a, b] = direction.value.split(',').map(Number)
    const df = 2 * t * (a + 2 * b)
    const error = t * t * (a * a + b * b)
    time.value = t.toFixed(2)
    linear.value = df.toFixed(4)
    exact.value = (df + error).toFixed(4)
    remainder.value = error.toFixed(4)
  }
  demo.hidden = false
  direction.addEventListener('change', update)
  step.addEventListener('input', update)
  update()
})()
