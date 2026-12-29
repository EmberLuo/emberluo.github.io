(() => {
  const canvas = document.querySelector('.plot canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || !window.ResizeObserver || !window.IntersectionObserver) return
  const poster = document.querySelector('.plot img')
  const button = document.querySelector('.motion')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = reduced.matches, visible = false, frame, last, elapsed = 0

  // Match the static SVG projection at t = 0. Keep the camera fixed as heights change.
  const n = 32
  const rows = Array.from({length:n+1}, (_, j) => Array.from({length:n+1}, (_, i) => {
    const u = i/n, v = j/n
    const peak = (x,y,w,h) => Math.exp(-(((u-x)/w)**2 + ((v-y)/h)**2))
    const a = peak(.43,.54,.23,.24), b = peak(.80,.18,.19,.18)
    const c = peak(.08,.88,.18,.22), d = peak(.78,.75,.23,.21)
    const base = 85*u + 102*v + 6*Math.sin(6*u+4*v) - 167*a - 85*b - 46*c + 37*d
    return {x:217+254*u-208*v, base, slow:10*a-14*b, fast:9*c+8*d-5*b}
  }))
  const heights = rows.flat().map(p => p.base)
  const offset = 150 - (Math.min(...heights)+Math.max(...heights))/2
  function draw() {
    const phase = elapsed * Math.PI / 9000
    const slow = Math.sin(phase), fast = Math.sin(2*phase)
    ctx.clearRect(0,0,480,300)
    for (const row of rows) for (const p of row) {
      p.y = offset + p.base + slow*p.slow + fast*p.fast
    }
    // Opaque strips hide the far side of each peak.
    for (let j=0; j<n; j++) {
      const back = rows[j], front = rows[j+1]
      ctx.beginPath()
      for (const p of back) ctx.lineTo(p.x,p.y)
      for (let i=n; i>=0; i--) ctx.lineTo(front[i].x,front[i].y)
      ctx.closePath()
      ctx.fill()
      for (let i=1; i<n; i++) {
        ctx.moveTo(back[i].x,back[i].y)
        ctx.lineTo(front[i].x,front[i].y)
      }
      ctx.stroke()
    }
  }
  function tick(now) {
    if (now-last >= 32) {
      elapsed += Math.min(now-last,100)
      last = now
      draw()
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    button.dataset.paused = String(paused)
    button.title = paused ? '播放曲面动画' : '暂停曲面动画'
    button.setAttribute('aria-label',button.title)
    if (visible && !paused && !document.hidden) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width
    if (!width) return
    canvas.width = Math.round(width*Math.min(devicePixelRatio,2))
    canvas.height = Math.round(canvas.width*300/480)
    ctx.scale(canvas.width/480,canvas.height/300)
    ctx.strokeStyle = '#e0e0e0'
    ctx.lineJoin = ctx.lineCap = 'round'
    draw()
    poster.style.visibility = 'hidden'
    canvas.hidden = button.hidden = false
  }).observe(poster)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(poster)
  button.onclick = () => { paused = !paused; sync() }
  reduced.addEventListener('change', () => { paused = reduced.matches; sync() })
  document.addEventListener('visibilitychange',sync)
  sync()
})()
