'use client'

import { useEffect, useRef } from 'react'

type P = { x: number; y: number; z: number; hot: number; phase: number }

/**
 * Rotating wireframe "network orb" with glowing yellow nodes and sparks
 * travelling along edges. Plain canvas 2D, no dependencies.
 * Pauses off-screen and respects prefers-reduced-motion.
 */
export function NetworkSphere({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // ---- build geometry once
    const N = 250
    const pts: P[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    // a few "hot" cluster centres -> fiery patches like the reference orb
    const centres = [
      [0.6, 0.5, 0.6],
      [-0.7, -0.4, 0.5],
      [0.1, -0.8, -0.5],
    ]
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const t = golden * i
      const jitter = 0.78 + rand() * 0.4 // organic, not a perfect ball
      const x = Math.cos(t) * r * jitter
      const z = Math.sin(t) * r * jitter
      const yy = y * jitter
      const near = Math.min(...centres.map(([a, b, c]) => (x - a) ** 2 + (yy - b) ** 2 + (z - c) ** 2))
      const hot = near < 0.28 && rand() < 0.75 ? 0.4 + rand() * 0.6 : rand() < 0.03 ? 0.3 : 0
      pts.push({ x, y: yy, z, hot, phase: rand() * Math.PI * 2 })
    }
    const edges: [number, number][] = []
    const seen = new Set<string>()
    for (let i = 0; i < N; i++) {
      const d = pts
        .map((p, j) => ({ j, d: (p.x - pts[i].x) ** 2 + (p.y - pts[i].y) ** 2 + (p.z - pts[i].z) ** 2 }))
        .filter((o) => o.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 4)
      for (const { j } of d) {
        const k = i < j ? `${i}-${j}` : `${j}-${i}`
        if (!seen.has(k)) {
          seen.add(k)
          edges.push([i, j])
        }
      }
    }
    const sparks = Array.from({ length: 26 }, () => ({ e: Math.floor(rand() * edges.length), t: rand(), v: 0.004 + rand() * 0.01 }))

    // ---- sizing
    let w = 0
    let h = 0
    let dpr = 1
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    // ---- interaction
    let targetTilt = 0.35
    let targetSpin = 0.0022
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width - 0.5
      const ny = (e.clientY - rect.top) / rect.height - 0.5
      targetSpin = 0.0022 + nx * 0.01
      targetTilt = 0.35 + ny * 0.6
    }
    window.addEventListener('pointermove', onMove)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let visible = true
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting))
    io.observe(canvas)

    let rotY = 0.6
    let tilt = 0.35
    let spin = 0.0022
    let raf = 0
    let time = 0

    const draw = () => {
      raf = requestAnimationFrame(draw)
      if (!visible) return
      time += 1
      spin += (targetSpin - spin) * 0.04
      tilt += (targetTilt - tilt) * 0.04
      if (!reduce) rotY += spin

      // theme-aware line colour: black on light, soft white on dark
      const LINE = document.documentElement.classList.contains('dark') ? '234,236,239' : '11,14,17'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const cx = w / 2
      const cy = h / 2
      const R = Math.min(w, h) * 0.36

      // rings
      ctx.lineWidth = 1
      for (const [k, a] of [[1.25, 0.1], [1.6, 0.07], [2.05, 0.05]] as const) {
        ctx.strokeStyle = `rgba(${LINE},${a})`
        ctx.beginPath()
        ctx.arc(cx, cy, R * k, 0, Math.PI * 2)
        ctx.stroke()
      }

      // core glow
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.1)
      g.addColorStop(0, 'rgba(252,213,53,0.35)')
      g.addColorStop(0.35, 'rgba(240,185,11,0.12)')
      g.addColorStop(1, 'rgba(240,185,11,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.1, 0, Math.PI * 2)
      ctx.fill()

      // project
      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const cosX = Math.cos(tilt)
      const sinX = Math.sin(tilt)
      const breathe = 1 + Math.sin(time * 0.012) * 0.025
      const proj = pts.map((p) => {
        const x1 = p.x * cosY - p.z * sinY
        const z1 = p.x * sinY + p.z * cosY
        const y2 = p.y * cosX - z1 * sinX
        const z2 = p.y * sinX + z1 * cosX
        const s = 2.6 / (2.6 + z2)
        return { sx: cx + x1 * R * s * breathe, sy: cy + y2 * R * s * breathe, z: z2, s }
      })

      // edges (back to front by depth alpha)
      for (const [a, b] of edges) {
        const pa = proj[a]
        const pb = proj[b]
        const depth = (2 - (pa.z + pb.z) / 2) / 3 // 0.33..1
        ctx.strokeStyle = `rgba(${LINE},${0.06 + depth * 0.36})`
        ctx.lineWidth = 0.6 + depth * 0.5
        ctx.beginPath()
        ctx.moveTo(pa.sx, pa.sy)
        ctx.lineTo(pb.sx, pb.sy)
        ctx.stroke()
      }

      // nodes
      ctx.globalCompositeOperation = 'source-over'
      pts.forEach((p, i) => {
        const q = proj[i]
        const depth = (2 - q.z) / 3
        ctx.fillStyle = `rgba(${LINE},${0.25 + depth * 0.6})`
        ctx.beginPath()
        ctx.arc(q.sx, q.sy, 1 + depth * 1.2, 0, Math.PI * 2)
        ctx.fill()
      })

      // hot nodes + sparks (additive glow)
      ctx.globalCompositeOperation = 'lighter'
      pts.forEach((p, i) => {
        if (!p.hot) return
        const q = proj[i]
        const pulse = 0.6 + 0.4 * Math.sin(time * 0.05 + p.phase)
        const rad = (8 + p.hot * 14) * q.s * pulse
        const gg = ctx.createRadialGradient(q.sx, q.sy, 0, q.sx, q.sy, rad)
        gg.addColorStop(0, 'rgba(255,236,150,0.95)')
        gg.addColorStop(0.3, 'rgba(245,160,20,0.65)')
        gg.addColorStop(1, 'rgba(240,185,11,0)')
        ctx.fillStyle = gg
        ctx.beginPath()
        ctx.arc(q.sx, q.sy, rad, 0, Math.PI * 2)
        ctx.fill()
      })
      for (const sp of sparks) {
        if (!reduce) sp.t += sp.v
        if (sp.t > 1) {
          sp.t = 0
          sp.e = Math.floor(rand() * edges.length)
        }
        const [a, b] = edges[sp.e]
        const x = proj[a].sx + (proj[b].sx - proj[a].sx) * sp.t
        const y = proj[a].sy + (proj[b].sy - proj[a].sy) * sp.t
        const gg = ctx.createRadialGradient(x, y, 0, x, y, 7)
        gg.addColorStop(0, 'rgba(255,240,180,1)')
        gg.addColorStop(1, 'rgba(240,185,11,0)')
        ctx.fillStyle = gg
        ctx.beginPath()
        ctx.arc(x, y, 7, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return <canvas ref={ref} className={`block ${className}`} style={{ width: '100%', height: '100%' }} aria-hidden />
}
