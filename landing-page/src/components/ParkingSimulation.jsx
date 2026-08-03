import { useRef, useEffect, useCallback, useState } from 'react'

// ---- ISOMETRIC MATH ----
const TILE_W = 64
const TILE_H = 32
const toIso = (x, y) => ({
  sx: (x - y) * (TILE_W / 2),
  sy: (x + y) * (TILE_H / 2),
})
const fromIso = (sx, sy, offsetX, offsetY) => {
  const ax = sx - offsetX
  const ay = sy - offsetY
  const x = (ax / (TILE_W / 2) + ay / (TILE_H / 2)) / 2
  const y = (ay / (TILE_H / 2) - ax / (TILE_W / 2)) / 2
  return { x: Math.floor(x), y: Math.floor(y) }
}

// ---- MAP LAYOUT ----
// 0=road, 1=building, 2=empty slot, 3=occupied slot, 4=entry, 5=exit, 6=grass
const MAP_W = 20
const MAP_H = 16

function createInitialMap() {
  const m = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(0))

  // Grass borders
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (y === 0 || y === MAP_H - 1 || x === 0 || x === MAP_W - 1) m[y][x] = 6
    }
  }

  // Entry/exit
  m[0][5] = 4  // entry top
  m[MAP_H - 1][14] = 5  // exit bottom

  // Buildings (obstacles)
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) m[y][x] = 1
  for (let y = 1; y <= 2; y++) for (let x = 16; x <= 18; x++) m[y][x] = 1
  for (let y = 12; y <= 14; y++) for (let x = 1; x <= 3; x++) m[y][x] = 1

  // Parking zones - Left block
  for (let y = 5; y <= 10; y++) {
    m[y][2] = 2; m[y][3] = 2; m[y][4] = 2
  }

  // Parking zones - Center block
  for (let y = 4; y <= 7; y++) {
    m[y][8] = 2; m[y][9] = 2; m[y][10] = 2; m[y][11] = 2
  }

  // Parking zones - Right block
  for (let y = 5; y <= 10; y++) {
    m[y][15] = 2; m[y][16] = 2; m[y][17] = 2
  }

  // Parking zones - Bottom center
  for (let y = 10; y <= 13; y++) {
    m[y][8] = 2; m[y][9] = 2; m[y][10] = 2; m[y][11] = 2
  }

  // Pre-occupy some
  const occupyList = [
    [5,2],[6,3],[7,4],[5,15],[6,16],[8,17],
    [4,8],[5,9],[6,10],[7,11],
    [10,8],[11,9],[12,10],[10,16],[11,15],
    [9,3],[10,4],
  ]
  occupyList.forEach(([y, x]) => {
    if (m[y] && m[y][x] === 2) m[y][x] = 3
  })

  return m
}

// ---- A* PATHFINDING ----
function findPath(map, startX, startY, endX, endY) {
  const w = MAP_W, h = MAP_H
  const isWalkable = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false
    const t = map[y][x]
    return t === 0 || t === 4 || t === 5 || t === 2
  }

  if (!isWalkable(endX, endY)) return null

  const openSet = [{ x: startX, y: startY, g: 0, h: 0, f: 0, parent: null }]
  const closed = new Set()
  const key = (x, y) => `${x},${y}`

  while (openSet.length > 0) {
    openSet.sort((a, b) => a.f - b.f)
    const current = openSet.shift()

    if (current.x === endX && current.y === endY) {
      const path = []
      let node = current
      while (node) {
        path.unshift({ x: node.x, y: node.y })
        node = node.parent
      }
      return path
    }

    closed.add(key(current.x, current.y))

    const neighbors = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ]

    for (const n of neighbors) {
      if (closed.has(key(n.x, n.y))) continue
      if (!isWalkable(n.x, n.y)) continue

      const g = current.g + 1
      const h = Math.abs(n.x - endX) + Math.abs(n.y - endY)
      const existing = openSet.find(o => o.x === n.x && o.y === n.y)

      if (!existing) {
        openSet.push({ ...n, g, h, f: g + h, parent: current })
      } else if (g < existing.g) {
        existing.g = g
        existing.f = g + existing.h
        existing.parent = current
      }
    }
  }
  return null
}

// ---- CAR COLORS ----
const CAR_COLORS = [
  '#2563EB', '#DC2626', '#059669', '#7C3AED',
  '#EA580C', '#0891B2', '#4F46E5', '#BE185D',
  '#15803D', '#B45309', '#6D28D9', '#0D9488',
]

// ---- CAR CLASS ----
class Car {
  constructor(x, y, color) {
    this.x = x
    this.y = y
    this.tx = x
    this.ty = y
    this.color = color || CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]
    this.path = []
    this.pathIndex = 0
    this.speed = 0.025 + Math.random() * 0.015
    this.progress = 0
    this.angle = 0
    this.targetSlot = null
    this.state = 'idle' // idle, driving, parking, parked, leaving
    this.parkTime = 0
    this.stayDuration = 8000 + Math.random() * 20000
    this.opacity = 0
    this.scale = 0
    this.headlightBlink = 0
    this.id = Math.random().toString(36).substr(2, 6)
  }

  setPath(path) {
    this.path = path
    this.pathIndex = 0
    this.progress = 0
    this.state = 'driving'
  }

  update(dt, map) {
    // Fade in
    this.opacity = Math.min(1, this.opacity + dt * 3)
    this.scale = Math.min(1, this.scale + dt * 4)
    this.headlightBlink += dt

    if (this.state === 'driving' && this.path.length > 1) {
      this.progress += this.speed
      if (this.progress >= 1) {
        this.progress = 0
        this.pathIndex++

        if (this.pathIndex >= this.path.length - 1) {
          // Reached destination
          const lastPt = this.path[this.path.length - 1]
          this.x = lastPt.x
          this.y = lastPt.y
          this.tx = lastPt.x
          this.ty = lastPt.y

          if (this.targetSlot) {
            this.state = 'parking'
            this.parkTime = Date.now()
          } else {
            this.state = 'leaving'
            this.opacity = 0
          }
          return
        }
      }

      const from = this.path[this.pathIndex]
      const to = this.path[this.pathIndex + 1]
      if (from && to) {
        this.x = from.x + (to.x - from.x) * this.progress
        this.y = from.y + (to.y - from.y) * this.progress

        // Calculate angle
        const dx = to.x - from.x
        const dy = to.y - from.y
        if (dx !== 0 || dy !== 0) {
          this.angle = Math.atan2(dy, dx)
        }
      }
    }

    if (this.state === 'parking') {
      this.state = 'parked'
    }

    if (this.state === 'parked') {
      if (Date.now() - this.parkTime > this.stayDuration) {
        return 'want_leave'
      }
    }
  }
}

// ---- MAIN COMPONENT ----
export default function ParkingSimulation({ theme, scene, onStatsUpdate }) {
  const canvasRef = useRef(null)
  const stateRef = useRef({
    map: createInitialMap(),
    cars: [],
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, targetX: 0, targetY: 0 },
    hoveredTile: null,
    selectedTile: null,
    particles: [],
    time: 0,
    lastSpawn: 0,
    spawnInterval: 3000,
    stats: { occupied: 0, total: 0, revenue: 0, carsServed: 0 },
    pulse: 0,
    dataLines: [],
    sceneFade: 0,
  })

  const mouseRef = useRef({ x: 0, y: 0, clicked: false })

  // Count stats
  const countStats = useCallback(() => {
    const map = stateRef.current.map
    let total = 0, occupied = 0
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (map[y][x] === 2 || map[y][x] === 3) total++
        if (map[y][x] === 3) occupied++
      }
    }
    stateRef.current.stats.total = total
    stateRef.current.stats.occupied = occupied
    if (onStatsUpdate) {
      onStatsUpdate({ ...stateRef.current.stats })
    }
  }, [onStatsUpdate])

  // Find a random empty slot
  const findEmptySlot = useCallback(() => {
    const map = stateRef.current.map
    const empties = []
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (map[y][x] === 2) empties.push({ x, y })
      }
    }
    if (empties.length === 0) return null
    return empties[Math.floor(Math.random() * empties.length)]
  }, [])

  // Spawn new car
  const spawnCar = useCallback(() => {
    const state = stateRef.current
    const slot = findEmptySlot()
    if (!slot) return

    const entryX = 5, entryY = 0
    const car = new Car(entryX, entryY, undefined)
    car.targetSlot = slot

    // Find path from entry to adjacent road tile near slot
    // First find nearest road tile to the slot
    let bestRoad = null
    let bestDist = Infinity
    const roadNeighbors = [
      { x: slot.x - 1, y: slot.y },
      { x: slot.x + 1, y: slot.y },
      { x: slot.x, y: slot.y - 1 },
      { x: slot.x, y: slot.y + 1 },
    ]
    for (const rn of roadNeighbors) {
      if (rn.x >= 0 && rn.y >= 0 && rn.x < MAP_W && rn.y < MAP_H) {
        const t = state.map[rn.y][rn.x]
        if (t === 0 || t === 4 || t === 5) {
          const dist = Math.abs(rn.x - entryX) + Math.abs(rn.y - entryY)
          if (dist < bestDist) {
            bestDist = dist
            bestRoad = rn
          }
        }
      }
    }

    if (!bestRoad) return

    const path = findPath(state.map, entryX, entryY, bestRoad.x, bestRoad.y)
    if (!path) return

    // Add final step into the slot
    path.push({ x: slot.x, y: slot.y })

    // Mark slot as occupied
    state.map[slot.y][slot.x] = 3
    car.setPath(path)
    state.cars.push(car)
    state.stats.carsServed++
    countStats()
  }, [findEmptySlot, countStats])

  // Handle car leaving
  const carLeave = useCallback((car) => {
    const state = stateRef.current
    if (car.targetSlot) {
      state.map[car.targetSlot.y][car.targetSlot.x] = 2
    }

    const exitX = 14, exitY = MAP_H - 1

    // Find nearest road
    let startRoad = null
    const rn = [
      { x: Math.floor(car.x) - 1, y: Math.floor(car.y) },
      { x: Math.floor(car.x) + 1, y: Math.floor(car.y) },
      { x: Math.floor(car.x), y: Math.floor(car.y) - 1 },
      { x: Math.floor(car.x), y: Math.floor(car.y) + 1 },
    ]
    for (const r of rn) {
      if (r.x >= 0 && r.y >= 0 && r.x < MAP_W && r.y < MAP_H) {
        const t = state.map[r.y][r.x]
        if (t === 0 || t === 4 || t === 5) {
          startRoad = r
          break
        }
      }
    }

    if (!startRoad) {
      // Force remove
      state.cars = state.cars.filter(c => c.id !== car.id)
      countStats()
      return
    }

    const path = findPath(state.map, startRoad.x, startRoad.y, exitX, exitY)
    if (path) {
      path.unshift({ x: Math.floor(car.x), y: Math.floor(car.y) })
      car.targetSlot = null
      car.setPath(path)
      car.state = 'driving'
    } else {
      state.cars = state.cars.filter(c => c.id !== car.id)
    }

    state.stats.revenue += 50 + Math.floor(Math.random() * 100)
    countStats()
  }, [countStats])

  // Click to manually toggle a slot
  const handleClick = useCallback((tileX, tileY) => {
    const state = stateRef.current
    if (tileX < 0 || tileY < 0 || tileX >= MAP_W || tileY >= MAP_H) return
    const t = state.map[tileY][tileX]

    if (t === 2) {
      // Empty slot — spawn a car to park here
      const entryX = 5, entryY = 0
      const car = new Car(entryX, entryY, undefined)
      car.targetSlot = { x: tileX, y: tileY }

      let bestRoad = null
      let bestDist = Infinity
      const neighbors = [
        { x: tileX - 1, y: tileY },
        { x: tileX + 1, y: tileY },
        { x: tileX, y: tileY - 1 },
        { x: tileX, y: tileY + 1 },
      ]
      for (const rn of neighbors) {
        if (rn.x >= 0 && rn.y >= 0 && rn.x < MAP_W && rn.y < MAP_H) {
          const tp = state.map[rn.y][rn.x]
          if (tp === 0 || tp === 4 || tp === 5) {
            const dist = Math.abs(rn.x - entryX) + Math.abs(rn.y - entryY)
            if (dist < bestDist) { bestDist = dist; bestRoad = rn }
          }
        }
      }

      if (!bestRoad) return
      const path = findPath(state.map, entryX, entryY, bestRoad.x, bestRoad.y)
      if (!path) return
      path.push({ x: tileX, y: tileY })
      state.map[tileY][tileX] = 3
      car.setPath(path)
      state.cars.push(car)
      state.stats.carsServed++

      // Spawn particle burst
      const iso = toIso(tileX, tileY)
      for (let i = 0; i < 8; i++) {
        state.particles.push({
          x: iso.sx, y: iso.sy,
          vx: (Math.random() - 0.5) * 3,
          vy: (Math.random() - 0.5) * 3 - 2,
          life: 1,
          color: '#00FF88',
        })
      }
      countStats()

    } else if (t === 3) {
      // Occupied — remove car
      const car = state.cars.find(c =>
        c.targetSlot && c.targetSlot.x === tileX && c.targetSlot.y === tileY && c.state === 'parked'
      )
      if (car) {
        carLeave(car)
      } else {
        state.map[tileY][tileX] = 2
        countStats()
      }

      const iso = toIso(tileX, tileY)
      for (let i = 0; i < 8; i++) {
        state.particles.push({
          x: iso.sx, y: iso.sy,
          vx: (Math.random() - 0.5) * 3,
          vy: (Math.random() - 0.5) * 3 - 2,
          life: 1,
          color: '#FFB800',
        })
      }
    }
  }, [carLeave, countStats])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let lastTime = performance.now()

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      // Center camera
      const state = stateRef.current
      state.camera.targetX = canvas.width / 2
      state.camera.targetY = canvas.height / 4
      state.camera.x = state.camera.targetX
      state.camera.y = state.camera.targetY
    }
    resize()
    window.addEventListener('resize', resize)

    const handleMouseMove = (e) => {
      mouseRef.current.x = e.clientX
      mouseRef.current.y = e.clientY

      const state = stateRef.current
      const cam = state.camera
      const tile = fromIso(e.clientX, e.clientY, cam.x, cam.y - 20)
      if (tile.x >= 0 && tile.y >= 0 && tile.x < MAP_W && tile.y < MAP_H) {
        state.hoveredTile = { x: tile.x, y: tile.y }
      } else {
        state.hoveredTile = null
      }
    }

    const handleMouseClick = (e) => {
      const state = stateRef.current
      const cam = state.camera
      const tile = fromIso(e.clientX, e.clientY, cam.x, cam.y - 20)
      handleClick(tile.x, tile.y)
    }

    canvas.addEventListener('mousemove', handleMouseMove)
    canvas.addEventListener('click', handleMouseClick)

    countStats()

    // ---- MAIN RENDER LOOP ----
    const animate = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      const state = stateRef.current
      state.time += dt
      state.pulse += dt

      const isDark = theme === 'dark'

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Camera smoothing
      const cam = state.camera
      cam.x += (cam.targetX - cam.x) * 0.05
      cam.y += (cam.targetY - cam.y) * 0.05
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.05

      ctx.save()
      ctx.translate(cam.x, cam.y)
      ctx.scale(cam.zoom, cam.zoom)

      // ---- Draw grid ----
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const iso = toIso(x, y)
          const tile = state.map[y][x]
          const isHovered = state.hoveredTile &&
            state.hoveredTile.x === x && state.hoveredTile.y === y

          drawIsometricTile(ctx, iso.sx, iso.sy, tile, isHovered, isDark, state.pulse, x, y)
        }
      }

      // ---- Draw data flow lines ----
      drawDataFlowLines(ctx, state, isDark)

      // ---- Draw cars ----
      // Sort by y-position for proper depth
      const sortedCars = [...state.cars].sort((a, b) => (a.x + a.y) - (b.x + b.y))
      for (const car of sortedCars) {
        const result = car.update(dt, state.map)
        if (result === 'want_leave') {
          carLeave(car)
          continue
        }
        if (car.state === 'leaving' && car.opacity <= 0) {
          state.cars = state.cars.filter(c => c.id !== car.id)
          continue
        }
        drawCar(ctx, car, isDark)
      }

      // ---- Update & draw particles ----
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i]
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.1
        p.life -= dt * 2

        if (p.life <= 0) {
          state.particles.splice(i, 1)
          continue
        }

        const iso2 = { sx: p.x, sy: p.y }
        ctx.beginPath()
        ctx.arc(iso2.sx, iso2.sy, 2 * p.life, 0, Math.PI * 2)
        ctx.fillStyle = p.color + Math.floor(p.life * 255).toString(16).padStart(2, '0')
        ctx.fill()
      }

      ctx.restore()

      // ---- Auto-spawn cars ----
      if (now - state.lastSpawn > state.spawnInterval) {
        state.lastSpawn = now
        spawnCar()
      }

      animId = requestAnimationFrame(animate)
    }

    animId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('mousemove', handleMouseMove)
      canvas.removeEventListener('click', handleMouseClick)
    }
  }, [theme, handleClick, spawnCar, carLeave, countStats])

  // Scene camera adjustments
  useEffect(() => {
    const state = stateRef.current
    const canvas = canvasRef.current
    if (!canvas) return

    switch (scene) {
      case 'overview':
        state.camera.targetZoom = 1
        state.camera.targetX = canvas.width / 2
        state.camera.targetY = canvas.height / 4
        break
      case 'problem':
        state.camera.targetZoom = 0.7
        state.camera.targetX = canvas.width / 2 + 100
        state.camera.targetY = canvas.height / 4 + 50
        state.spawnInterval = 800 // Faster spawning = congestion
        break
      case 'solution':
        state.camera.targetZoom = 1.1
        state.camera.targetX = canvas.width / 2
        state.camera.targetY = canvas.height / 4
        state.spawnInterval = 3000
        break
      case 'control':
        state.camera.targetZoom = 1.2
        state.camera.targetX = canvas.width / 2
        state.camera.targetY = canvas.height / 5
        state.spawnInterval = 4000
        break
      case 'dashboard':
        state.camera.targetZoom = 0.85
        state.camera.targetX = canvas.width / 2 - 150
        state.camera.targetY = canvas.height / 4 + 30
        state.spawnInterval = 3000
        break
      default:
        state.camera.targetZoom = 1
        state.camera.targetX = canvas.width / 2
        state.camera.targetY = canvas.height / 4
        state.spawnInterval = 3000
    }
  }, [scene])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 'var(--z-canvas)',
      }}
    />
  )
}

// ---- DRAW ISOMETRIC TILE ----
function drawIsometricTile(ctx, sx, sy, tile, isHovered, isDark, pulse, gx, gy) {
  const hw = TILE_W / 2
  const hh = TILE_H / 2

  ctx.save()
  ctx.translate(sx, sy)

  // Diamond shape path
  const drawDiamond = () => {
    ctx.beginPath()
    ctx.moveTo(0, -hh)
    ctx.lineTo(hw, 0)
    ctx.lineTo(0, hh)
    ctx.lineTo(-hw, 0)
    ctx.closePath()
  }

  switch (tile) {
    case 0: // Road
      drawDiamond()
      ctx.fillStyle = isDark ? '#0A120C' : '#C8D4C8'
      ctx.fill()
      ctx.strokeStyle = isDark ? 'rgba(0,255,136,0.04)' : 'rgba(0,150,80,0.06)'
      ctx.lineWidth = 0.5
      ctx.stroke()
      break

    case 1: // Building
      drawDiamond()
      ctx.fillStyle = isDark ? '#0A1A0D' : '#B8C8B8'
      ctx.fill()

      // Building 3D extrusion
      const buildH = 25
      ctx.beginPath()
      ctx.moveTo(0, -hh)
      ctx.lineTo(0, -hh - buildH)
      ctx.lineTo(hw, -buildH)
      ctx.lineTo(hw, 0)
      ctx.closePath()
      ctx.fillStyle = isDark ? '#0F2A14' : '#A0B8A0'
      ctx.fill()
      ctx.strokeStyle = isDark ? 'rgba(0,255,136,0.1)' : 'rgba(0,150,80,0.1)'
      ctx.lineWidth = 0.5
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(0, -hh - buildH)
      ctx.lineTo(-hw, -buildH)
      ctx.lineTo(-hw, 0)
      ctx.lineTo(0, -hh)
      ctx.closePath()
      ctx.fillStyle = isDark ? '#081A0A' : '#90A890'
      ctx.fill()
      ctx.strokeStyle = isDark ? 'rgba(0,255,136,0.06)' : 'rgba(0,150,80,0.06)'
      ctx.lineWidth = 0.5
      ctx.stroke()

      // Roof
      ctx.beginPath()
      ctx.moveTo(0, -hh - buildH)
      ctx.lineTo(hw, -buildH)
      ctx.lineTo(0, -buildH + hh)
      ctx.lineTo(-hw, -buildH)
      ctx.closePath()
      ctx.fillStyle = isDark ? '#122A16' : '#98B898'
      ctx.fill()

      // Window glow
      const winPulse = Math.sin(pulse * 2 + gx + gy) * 0.3 + 0.5
      ctx.fillStyle = isDark
        ? `rgba(0, 255, 136, ${winPulse * 0.15})`
        : `rgba(0, 150, 80, ${winPulse * 0.08})`
      ctx.fillRect(-8, -hh - buildH + 8, 4, 4)
      ctx.fillRect(4, -hh - buildH + 8, 4, 4)
      ctx.fillRect(-8, -hh - buildH + 16, 4, 4)
      break

    case 2: // Empty slot
      drawDiamond()
      if (isHovered) {
        ctx.fillStyle = isDark
          ? 'rgba(0, 255, 136, 0.2)'
          : 'rgba(0, 200, 110, 0.15)'
        ctx.fill()
        ctx.strokeStyle = isDark ? '#00FF88' : '#00C96E'
        ctx.lineWidth = 1.5
        ctx.stroke()

        // Glow effect
        ctx.shadowColor = isDark ? '#00FF88' : '#00C96E'
        ctx.shadowBlur = 15
        ctx.stroke()
        ctx.shadowBlur = 0
      } else {
        const breathe = Math.sin(pulse * 1.5 + gx * 0.5 + gy * 0.3) * 0.03 + 0.06
        ctx.fillStyle = isDark
          ? `rgba(0, 255, 136, ${breathe})`
          : `rgba(0, 200, 110, ${breathe})`
        ctx.fill()
        ctx.strokeStyle = isDark
          ? 'rgba(0, 255, 136, 0.15)'
          : 'rgba(0, 200, 110, 0.18)'
        ctx.lineWidth = 1
        ctx.setLineDash([4, 4])
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Slot label
      ctx.fillStyle = isDark ? 'rgba(0,255,136,0.3)' : 'rgba(0,150,80,0.3)'
      ctx.font = '7px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(`${String.fromCharCode(65 + gy % 26)}${gx}`, 0, 4)
      break

    case 3: // Occupied slot
      drawDiamond()
      if (isHovered) {
        ctx.fillStyle = isDark
          ? 'rgba(255, 136, 0, 0.2)'
          : 'rgba(220, 120, 0, 0.15)'
        ctx.fill()
        ctx.strokeStyle = isDark ? '#FFB800' : '#E6A000'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.shadowColor = '#FFB800'
        ctx.shadowBlur = 12
        ctx.stroke()
        ctx.shadowBlur = 0
      } else {
        ctx.fillStyle = isDark
          ? 'rgba(255, 136, 0, 0.06)'
          : 'rgba(220, 120, 0, 0.06)'
        ctx.fill()
        ctx.strokeStyle = isDark
          ? 'rgba(255, 136, 0, 0.18)'
          : 'rgba(220, 120, 0, 0.2)'
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
      break

    case 4: // Entry
      drawDiamond()
      const entryPulse = Math.sin(pulse * 3) * 0.2 + 0.3
      ctx.fillStyle = isDark
        ? `rgba(0, 212, 255, ${entryPulse})`
        : `rgba(0, 153, 204, ${entryPulse})`
      ctx.fill()
      ctx.strokeStyle = isDark ? '#00D4FF' : '#0099CC'
      ctx.lineWidth = 1.5
      ctx.stroke()

      // Arrow indicator
      ctx.fillStyle = isDark ? '#00D4FF' : '#0099CC'
      ctx.font = 'bold 10px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('▼', 0, 5)

      ctx.font = '6px "JetBrains Mono", monospace'
      ctx.fillText('ENTRY', 0, -5)
      break

    case 5: // Exit
      drawDiamond()
      const exitPulse = Math.sin(pulse * 3 + 1) * 0.2 + 0.3
      ctx.fillStyle = isDark
        ? `rgba(168, 85, 247, ${exitPulse})`
        : `rgba(147, 51, 234, ${exitPulse})`
      ctx.fill()
      ctx.strokeStyle = isDark ? '#A855F7' : '#9333EA'
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.fillStyle = isDark ? '#A855F7' : '#9333EA'
      ctx.font = 'bold 10px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('▼', 0, 5)

      ctx.font = '6px "JetBrains Mono", monospace'
      ctx.fillText('EXIT', 0, -5)
      break

    case 6: // Grass/border
      drawDiamond()
      ctx.fillStyle = isDark ? '#060D07' : '#D0DDD0'
      ctx.fill()
      // Subtle grass texture dots
      for (let i = 0; i < 3; i++) {
        const px = (Math.sin(gx * 7 + i * 3 + gy) * 10)
        const py = (Math.cos(gy * 5 + i * 2 + gx) * 6)
        ctx.fillStyle = isDark ? 'rgba(0,255,136,0.06)' : 'rgba(0,150,80,0.06)'
        ctx.fillRect(px, py, 1, 1)
      }
      break
  }

  ctx.restore()
}

// ---- DRAW CAR ----
function drawCar(ctx, car, isDark) {
  const iso = toIso(car.x, car.y)
  ctx.save()
  ctx.translate(iso.sx, iso.sy)
  ctx.globalAlpha = car.opacity
  ctx.scale(car.scale, car.scale)

  // Car shadow
  ctx.beginPath()
  ctx.ellipse(0, 6, 14, 5, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.fill()

  // Determine facing direction for isometric car
  const angle = car.angle
  const facingRight = Math.cos(angle) > 0
  const facingDown = Math.sin(angle) > 0

  // Car body (isometric box)
  const bw = 20, bh = 12, bd = 8

  // Top face
  ctx.beginPath()
  ctx.moveTo(0, -bd - bh / 2)
  ctx.lineTo(bw / 2, -bd)
  ctx.lineTo(0, -bd + bh / 2)
  ctx.lineTo(-bw / 2, -bd)
  ctx.closePath()

  // Darken or lighten based on color
  ctx.fillStyle = car.color
  ctx.fill()
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
  ctx.lineWidth = 0.5
  ctx.stroke()

  // Right face
  ctx.beginPath()
  ctx.moveTo(bw / 2, -bd)
  ctx.lineTo(bw / 2, -bd + 5)
  ctx.lineTo(0, -bd + bh / 2 + 5)
  ctx.lineTo(0, -bd + bh / 2)
  ctx.closePath()
  ctx.fillStyle = shadeColor(car.color, -30)
  ctx.fill()

  // Left face
  ctx.beginPath()
  ctx.moveTo(-bw / 2, -bd)
  ctx.lineTo(-bw / 2, -bd + 5)
  ctx.lineTo(0, -bd + bh / 2 + 5)
  ctx.lineTo(0, -bd + bh / 2)
  ctx.closePath()
  ctx.fillStyle = shadeColor(car.color, -50)
  ctx.fill()

  // Windshield (cabin)
  ctx.beginPath()
  ctx.moveTo(0, -bd - bh / 2 + 2)
  ctx.lineTo(6, -bd + 2)
  ctx.lineTo(0, -bd + bh / 2 - 2)
  ctx.lineTo(-6, -bd + 2)
  ctx.closePath()
  ctx.fillStyle = isDark ? 'rgba(0,180,255,0.3)' : 'rgba(0,120,200,0.25)'
  ctx.fill()

  // Headlights
  if (car.state === 'driving') {
    const hlBright = Math.sin(car.headlightBlink * 10) > 0.7 ? 1 : 0.7
    ctx.fillStyle = `rgba(255, 230, 100, ${hlBright})`
    ctx.shadowColor = '#FFE066'
    ctx.shadowBlur = 6
    ctx.beginPath()
    ctx.arc(facingRight ? 8 : -8, -bd + 1, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  }

  // Taillights for parked cars
  if (car.state === 'parked') {
    ctx.fillStyle = 'rgba(255, 50, 50, 0.6)'
    ctx.beginPath()
    ctx.arc(-8, -bd + 1, 1.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(8, -bd + 1, 1.5, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1
  ctx.restore()
}

function shadeColor(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16)
  const r = Math.min(255, Math.max(0, (num >> 16) + percent))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + percent))
  const b = Math.min(255, Math.max(0, (num & 0x0000FF) + percent))
  return `rgb(${r},${g},${b})`
}

// ---- DATA FLOW LINES ----
function drawDataFlowLines(ctx, state, isDark) {
  const time = state.time

  // Draw animated dashed lines between occupied slots and entry/exit
  const entryIso = toIso(5, 0)
  const exitIso = toIso(14, MAP_H - 1)

  // Occasional data pulse from entry to random occupied slot
  if (Math.sin(time * 2) > 0.95) {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (state.map[y][x] === 3 && Math.random() < 0.05) {
          const slotIso = toIso(x, y)
          state.dataLines.push({
            fromX: entryIso.sx, fromY: entryIso.sy,
            toX: slotIso.sx, toY: slotIso.sy,
            progress: 0,
            color: isDark ? '#00D4FF' : '#0099CC',
          })
        }
      }
    }
  }

  // Update and draw data lines
  for (let i = state.dataLines.length - 1; i >= 0; i--) {
    const dl = state.dataLines[i]
    dl.progress += 0.02

    if (dl.progress >= 1) {
      state.dataLines.splice(i, 1)
      continue
    }

    const cx = dl.fromX + (dl.toX - dl.fromX) * dl.progress
    const cy = dl.fromY + (dl.toY - dl.fromY) * dl.progress

    ctx.beginPath()
    ctx.arc(cx, cy, 2, 0, Math.PI * 2)
    ctx.fillStyle = dl.color
    ctx.shadowColor = dl.color
    ctx.shadowBlur = 8
    ctx.fill()
    ctx.shadowBlur = 0

    // Trail
    ctx.beginPath()
    ctx.arc(cx, cy, 4, 0, Math.PI * 2)
    ctx.fillStyle = dl.color + '22'
    ctx.fill()
  }

  // Limit
  if (state.dataLines.length > 30) state.dataLines.splice(0, 10)
}
