import { useEffect, useRef, useState } from "react"
import * as THREE from "three"

// A glowing 3D scales of justice. Every case is a case file on a pan:
//   left pan  = open cases (Pending + Ongoing)
//   right pan = closed cases
// The beam tilts toward the heavier side, so the workload is visible at a glance.
const STATUS_COLORS = {
  Pending: 0xfbbf24,
  Ongoing: 0x38c8ff,
  Closed: 0x34d399,
}
const FRAME = 0xd6f1ff
const GLOW = 0x38c8ff
const MAX_FILES_PER_PAN = 56
const BEAM_HALF = 2.6
const CHAIN_LEN = 2.0
const PAN_RADIUS = 0.95
const PIVOT_Y = 1.7

function makeGlowTexture() {
  const size = 128
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.25, "rgba(255,255,255,0.45)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

/**
 * @param nodes     [{ id, status, label }]
 * @param onSelect  (id) => void   called when a case file is clicked
 * @param interactive  enable hover tooltip + click
 * @param ambient   add floating documents and stardust around the scales (decorative)
 * @param offset    [x, y] shift of the whole scene (world units)
 */
export default function CaseScales3D({
  nodes,
  onSelect,
  interactive = false,
  ambient = false,
  offset = [0, 0],
  distance = 12,
  className = "relative", // caller may pass "absolute inset-0" instead
}) {
  const mountRef = useRef(null)
  const nodesRef = useRef(nodes)
  const onSelectRef = useRef(onSelect)
  const [tip, setTip] = useState(null)

  nodesRef.current = nodes
  onSelectRef.current = onSelect
  const nodesKey = nodes.map((n) => `${n.id}:${n.status}`).join("|")

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return undefined // no WebGL: the gradient behind still looks fine
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.display = "block"

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    camera.position.set(0, 0.4, distance)
    camera.lookAt(0, 0.2, 0)

    scene.add(new THREE.AmbientLight(0xbfe6ff, 0.9))
    const key = new THREE.DirectionalLight(0xffffff, 1.8)
    key.position.set(4, 7, 6)
    scene.add(key)
    const rim = new THREE.PointLight(GLOW, 60, 30)
    rim.position.set(-6, 2, 3)
    scene.add(rim)
    const warm = new THREE.PointLight(0xfbbf24, 25, 24)
    warm.position.set(6, -1, 4)
    scene.add(warm)

    const root = new THREE.Group()
    root.position.set(offset[0], offset[1], 0)
    scene.add(root)
    const stage = new THREE.Group()
    root.add(stage)

    const disposables = []
    const track = (item) => {
      disposables.push(item)
      return item
    }
    const glowTex = track(makeGlowTexture())
    const frame = track(
      new THREE.MeshStandardMaterial({ color: FRAME, metalness: 0.9, roughness: 0.2, emissive: 0x0b5a80, emissiveIntensity: 0.55 }),
    )
    const lightMat = (color, opacity = 1) =>
      track(new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }))
    const glowSprite = (color, scale, opacity) => {
      const sprite = new THREE.Sprite(
        track(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })),
      )
      sprite.scale.setScalar(scale)
      return sprite
    }

    // Ground glow + stand
    const ground = new THREE.Mesh(
      track(new THREE.PlaneGeometry(9, 9)),
      track(new THREE.MeshBasicMaterial({ map: glowTex, color: GLOW, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -2.72
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.45, 0.22, 48)), frame)
    base.position.y = -2.6
    const baseRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.42, 0.025, 8, 80)), lightMat(GLOW))
    baseRing.rotation.x = Math.PI / 2
    baseRing.position.y = -2.49
    const step = new THREE.Mesh(track(new THREE.CylinderGeometry(0.8, 1.0, 0.18, 48)), frame)
    step.position.y = -2.4
    const column = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.16, 4.3, 24)), frame)
    column.position.y = -0.45
    const crown = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 24, 24)), lightMat(0xffffff))
    crown.position.y = PIVOT_Y + 0.3
    const crownGlow = glowSprite(GLOW, 1.6, 0.9)
    crownGlow.position.copy(crown.position)
    stage.add(ground, base, baseRing, step, column, crown, crownGlow)

    // Beam + end caps
    const beam = new THREE.Group()
    beam.position.y = PIVOT_Y
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(BEAM_HALF * 2, 0.09, 0.14)), frame)
    const hinge = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 20, 20)), frame)
    const hingeRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.2, 0.02, 8, 40)), lightMat(GLOW))
    beam.add(bar, hinge, hingeRing)
    ;[-1, 1].forEach((side) => {
      const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.1, 16, 16)), lightMat(0xffffff))
      cap.position.x = side * BEAM_HALF
      beam.add(cap)
      const capGlow = glowSprite(GLOW, 0.9, 0.8)
      capGlow.position.x = side * BEAM_HALF
      beam.add(capGlow)
    })
    stage.add(beam)

    // Pans (level at all times) and chains (updated every frame)
    const panGeo = track(new THREE.CylinderGeometry(PAN_RADIUS, PAN_RADIUS * 0.72, 0.1, 48))
    const rimGeo = track(new THREE.TorusGeometry(PAN_RADIUS, 0.028, 8, 64))
    const makePan = (color) => {
      const g = new THREE.Group()
      g.add(new THREE.Mesh(panGeo, frame))
      const rimMesh = new THREE.Mesh(rimGeo, lightMat(color))
      rimMesh.rotation.x = Math.PI / 2
      rimMesh.position.y = 0.05
      g.add(rimMesh)
      const halo = glowSprite(color, 3.4, 0.4)
      halo.position.y = -0.1
      g.add(halo)
      stage.add(g)
      return g
    }
    const leftPan = makePan(STATUS_COLORS.Ongoing)
    const rightPan = makePan(STATUS_COLORS.Closed)

    const chainMat = track(new THREE.LineBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.7 }))
    const makeChain = () => {
      const geo = track(new THREE.BufferGeometry())
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3))
      const line = new THREE.LineSegments(geo, chainMat)
      line.frustumCulled = false
      stage.add(line)
      return geo
    }
    const leftChain = makeChain()
    const rightChain = makeChain()

    // Case files on the pans
    const docGeo = track(new THREE.BoxGeometry(0.36, 0.05, 0.46))
    const docs = []
    const counts = { open: 0, closed: 0 }
    const placed = { open: 0, closed: 0 }
    nodesRef.current.forEach((node) => {
      const isClosed = node.status === "Closed"
      const side = isClosed ? "closed" : "open"
      counts[side] += 1
      const i = placed[side]
      if (i >= MAX_FILES_PER_PAN) return
      placed[side] += 1

      const layer = Math.floor(i / 7)
      const j = i % 7
      const radius = j === 0 ? 0 : 0.52
      const angle = ((j - 1) / 6) * Math.PI * 2 + layer * 0.55
      const color = STATUS_COLORS[node.status] ?? 0x7dd4f7
      const mat = track(
        new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1, emissive: color, emissiveIntensity: 0.6 }),
      )
      const doc = new THREE.Mesh(docGeo, mat)
      const baseY = 0.1 + layer * 0.058
      doc.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius)
      doc.rotation.y = i * 0.93
      doc.userData = { node, baseY }
      ;(isClosed ? rightPan : leftPan).add(doc)
      docs.push(doc)
    })

    // Decorative: orbiting loose documents + stardust
    const drifters = []
    let dust = null
    if (ambient) {
      const mat = track(
        new THREE.MeshStandardMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0.45, emissive: 0x38c8ff, emissiveIntensity: 0.6 }),
      )
      for (let i = 0; i < 22; i += 1) {
        const m = new THREE.Mesh(docGeo, mat)
        const a = (i / 22) * Math.PI * 2
        const r = 4.8 + (i % 4) * 0.8
        m.userData = { a, r, y: -1.8 + (i % 7) * 0.75, speed: 0.1 + (i % 5) * 0.03, phase: i }
        m.scale.setScalar(0.8 + (i % 3) * 0.3)
        stage.add(m)
        drifters.push(m)
      }
      const N = 260
      const pos = new Float32Array(N * 3)
      for (let i = 0; i < N; i += 1) {
        const r = 4 + Math.random() * 7
        const th = Math.random() * Math.PI * 2
        const ph = Math.acos(2 * Math.random() - 1)
        pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.8, r * Math.sin(ph) * Math.sin(th)], i * 3)
      }
      const dustGeo = track(new THREE.BufferGeometry())
      dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
      dust = new THREE.Points(
        dustGeo,
        track(new THREE.PointsMaterial({ map: glowTex, color: 0xbfe9ff, size: 0.16, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })),
      )
      stage.add(dust)
    }

    const resize = () => {
      const w = mount.clientWidth || 1
      const h = mount.clientHeight || 1
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = "100%"
      renderer.domElement.style.height = "100%"
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)

    // Pointer: gentle parallax, hover tooltip, click to open
    const pointer = new THREE.Vector2(2, 2)
    const target = { x: 0, y: 0 }
    const raycaster = new THREE.Raycaster()
    let hovered = null

    const onMove = (event) => {
      const rect = mount.getBoundingClientRect()
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
      pointer.set(nx, ny)
      target.x = ny * 0.12
      target.y = nx * 0.3
      if (interactive) {
        raycaster.setFromCamera(pointer, camera)
        const hit = raycaster.intersectObjects(docs, false)[0]
        const next = hit ? hit.object : null
        if (next !== hovered) {
          hovered = next
          mount.style.cursor = next ? "pointer" : "default"
        }
        setTip(next ? { label: next.userData.node.label, x: event.clientX - rect.left, y: event.clientY - rect.top } : null)
      }
    }
    const onLeave = () => {
      target.x = 0
      target.y = 0
      hovered = null
      setTip(null)
    }
    const onClick = () => {
      if (interactive && hovered) onSelectRef.current?.(hovered.userData.node.id)
    }
    // Listen on the window so the scene still reacts when other layers sit above it.
    const trackWindow = ambient && !interactive
    const moveTarget = trackWindow ? window : mount
    moveTarget.addEventListener("pointermove", onMove)
    mount.addEventListener("pointerleave", onLeave)
    mount.addEventListener("click", onClick)

    // Beam angle: positive = left (open cases) side is heavier and drops
    const total = Math.max(counts.open + counts.closed, 1)
    const targetAngle = ((counts.open - counts.closed) / total) * 0.36
    let angle = 0

    const setChain = (geo, endX, endY, pan) => {
      const arr = geo.attributes.position.array
      for (let k = 0; k < 3; k += 1) {
        const a = Math.PI / 2 + (k * Math.PI * 2) / 3
        arr.set([endX, endY, 0, pan.x + Math.cos(a) * PAN_RADIUS * 0.96, pan.y + 0.05, Math.sin(a) * PAN_RADIUS * 0.96], k * 6)
      }
      geo.attributes.position.needsUpdate = true
    }

    const clock = new THREE.Clock()
    let raf = 0
    const tick = () => {
      const t = clock.getElapsedTime()
      const sway = reduceMotion ? 0 : Math.sin(t * 0.9) * 0.025
      angle += (targetAngle - angle) * (reduceMotion ? 1 : 0.035)
      beam.rotation.z = angle + sway

      const a = beam.rotation.z
      const lx = -BEAM_HALF * Math.cos(a)
      const ly = PIVOT_Y - BEAM_HALF * Math.sin(a)
      const rx = BEAM_HALF * Math.cos(a)
      const ry = PIVOT_Y + BEAM_HALF * Math.sin(a)
      leftPan.position.set(lx, ly - CHAIN_LEN, 0)
      rightPan.position.set(rx, ry - CHAIN_LEN, 0)
      setChain(leftChain, lx, ly, leftPan.position)
      setChain(rightChain, rx, ry, rightPan.position)

      stage.rotation.y = reduceMotion ? 0 : Math.sin(t * 0.25) * 0.45
      root.rotation.x += (target.x - root.rotation.x) * 0.05
      root.rotation.y += (target.y - root.rotation.y) * 0.05
      crownGlow.scale.setScalar(1.6 + (reduceMotion ? 0 : Math.sin(t * 2) * 0.2))

      docs.forEach((doc) => {
        const lift = doc === hovered ? 0.18 : 0
        doc.position.y += (doc.userData.baseY + lift - doc.position.y) * 0.2
        doc.scale.setScalar(doc === hovered ? 1.25 : 1)
      })
      drifters.forEach((m) => {
        const { r, y, speed, phase } = m.userData
        const ang = m.userData.a + (reduceMotion ? 0 : t * speed)
        m.position.set(Math.cos(ang) * r, y + (reduceMotion ? 0 : Math.sin(t * 0.8 + phase) * 0.25), Math.sin(ang) * r)
        m.rotation.set(reduceMotion ? phase : t * 0.3 + phase, ang, 0)
      })
      if (dust && !reduceMotion) dust.rotation.y = t * 0.02

      renderer.render(scene, camera)
      raf = requestAnimationFrame(tick)
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      moveTarget.removeEventListener("pointermove", onMove)
      mount.removeEventListener("pointerleave", onLeave)
      mount.removeEventListener("click", onClick)
      disposables.forEach((item) => item.dispose?.())
      renderer.dispose()
      renderer.domElement.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodesKey, interactive, ambient, distance, offset[0], offset[1]])

  return (
    <div ref={mountRef} className={className} aria-hidden="true">
      {tip?.label ? (
        <div
          className="pointer-events-none absolute z-10 max-w-[220px] -translate-x-1/2 -translate-y-[130%] truncate rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-lg"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.label}
        </div>
      ) : null}
    </div>
  )
}
