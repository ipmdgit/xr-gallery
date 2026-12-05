import * as THREE from 'three'
import { NEUTRAL_MOTION, easeMotion, type MoodMotion } from './mood.ts'
import { GALLERY, type GalleryItem } from './artwork.ts'
import { getSoftSprite } from './sprite.ts'
import { OLD_PARTICLES } from './perfFlags.ts'

// ?undo=particles: the sizes and opacities from before #23, for the Week 9 frame-rate check.
const DUST_OPACITY = OLD_PARTICLES ? 0.22 : 0.35
const RIBBON_OPACITY = OLD_PARTICLES ? 0.3 : 0.34

const WARM = 0xffe6c4

export interface Beacon {
  anchor: THREE.Vector3
  pool: THREE.Mesh
  setAccent: (hex: string) => void
}

export interface Ribbon {
  points: THREE.Points
  path: THREE.CatmullRomCurve3
  positions: Float32Array
  phases: Float32Array
  count: number
  progress: number
}

export interface JourneyField {
  group: THREE.Group
  dust: THREE.Points
  dustPositions: Float32Array
  dustPhases: Float32Array
  ribbons: Ribbon[]
  beacons: Beacon[]
  revealLight: THREE.DirectionalLight
  update: (delta: number, elapsed: number) => void
  reveal: (t: number) => void
  setAccent: (hex: string) => void
  /** The mood's pace for the floor pools' breathing and the light trails. Eases in unless `now`. */
  setMotion: (motion: MoodMotion, now?: boolean) => void
  dispose: () => void
}

function anchorFor(item: GalleryItem): THREE.Vector3 {
  const { W, D } = GALLERY
  if (item.type !== 'artwork') return new THREE.Vector3(0, 1.85, -D / 2 + 0.06)
  switch (item.wall ?? 'back') {
    case 'left':
      return new THREE.Vector3(-W / 2 + 0.06, 1.85, item.z ?? 0)
    case 'right':
      return new THREE.Vector3(W / 2 - 0.06, 1.85, item.z ?? 0)
    default:
      return new THREE.Vector3(item.x ?? 0, 1.85, -D / 2 + 0.06)
  }
}

/** The spot on the floor in front of a work where a visitor would stand. */
function standingSpot(anchor: THREE.Vector3): THREE.Vector3 {
  const { W } = GALLERY
  const out = anchor.clone().setY(0)
  if (Math.abs(anchor.x) > W / 2 - 0.5) out.x -= Math.sign(anchor.x) * 1.5
  else out.z += 1.5
  return out
}

function createDust(count: number) {
  const { W, H, D } = GALLERY
  const positions = new Float32Array(count * 3)
  const phases = new Float32Array(count)
  const bases = new Float32Array(count * 3)

  for (let i = 0; i < count; i++) {
    const x = (Math.random() * 2 - 1) * (W / 2 - 0.6)
    const y = 0.2 + Math.random() * (H - 0.7)
    const z = -D / 2 + 0.6 + Math.random() * (D - 1.2)
    bases[i * 3] = x
    bases[i * 3 + 1] = y
    bases[i * 3 + 2] = z
    positions[i * 3] = x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = z
    phases[i] = Math.random() * Math.PI * 2
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  const material = new THREE.PointsMaterial({
    color: WARM,
    map: OLD_PARTICLES ? null : getSoftSprite(),
    size: OLD_PARTICLES ? 0.035 : 0.075,
    sizeAttenuation: true,
    transparent: true,
    opacity: DUST_OPACITY,
    alphaTest: OLD_PARTICLES ? 0 : 0.02,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  return { points, positions, phases, bases, material, geometry }
}

function createRibbon(anchor: THREE.Vector3, accent: string, count: number): Ribbon {
  const end = standingSpot(anchor).setY(0.04)
  const start = new THREE.Vector3(0, 0.04, D_FRONT)
  const path = new THREE.CatmullRomCurve3([
    start,
    new THREE.Vector3(end.x * 0.3, 0.04, THREE.MathUtils.lerp(start.z, end.z, 0.4)),
    new THREE.Vector3(end.x * 0.8, 0.04, THREE.MathUtils.lerp(start.z, end.z, 0.8)),
    end.clone(),
  ])

  const positions = new Float32Array(count * 3)
  const phases = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const p = path.getPoint(i / count)
    positions[i * 3] = p.x
    positions[i * 3 + 1] = p.y
    positions[i * 3 + 2] = p.z
    phases[i] = Math.random() * Math.PI * 2
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const material = new THREE.PointsMaterial({
    color: new THREE.Color(accent).lerp(new THREE.Color(WARM), 0.35),
    map: OLD_PARTICLES ? null : getSoftSprite(),
    size: OLD_PARTICLES ? 0.04 : 0.06,
    sizeAttenuation: true,
    transparent: true,
    opacity: RIBBON_OPACITY,
    alphaTest: OLD_PARTICLES ? 0 : 0.02,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false

  return { points, path, positions, phases, count, progress: Math.random() }
}

const D_FRONT = 5.2

function createBeacon(anchor: THREE.Vector3, accent: string): Beacon {
  const spot = standingSpot(anchor)
  // Square, to echo the rectangular works and their picture lights; 1.24 m a side is about the
  // area of the 0.7 m disc it replaces. The room is axis-aligned, so its edges run with the walls.
  const poolGeo = new THREE.PlaneGeometry(1.24, 1.24)
  const poolMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.09,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const pool = new THREE.Mesh(poolGeo, poolMat)
  pool.rotation.x = -Math.PI / 2
  pool.position.set(spot.x, 0.02, spot.z)

  // No light column: additive columns summed into a white wall on the entry axis and hid the art.
  // No real light either: a point light per beacon cost about 5x the frame time on a mid-range phone.
  return {
    anchor,
    pool,
    setAccent(hex: string) {
      poolMat.color.set(hex)
    },
  }
}

export function createJourneyField(scene: THREE.Scene, items: GalleryItem[], accent: string): JourneyField {
  const group = new THREE.Group()
  group.name = 'journey-field'
  scene.add(group)

  const dustData = createDust(600)
  group.add(dustData.points)

  const ribbons: Ribbon[] = []
  const beacons: Beacon[] = []

  for (const item of items) {
    if (item.type !== 'artwork') continue
    const anchor = anchorFor(item)
    const ribbon = createRibbon(anchor, accent, 90)
    group.add(ribbon.points)
    ribbons.push(ribbon)

    const beacon = createBeacon(anchor, accent)
    group.add(beacon.pool)
    beacons.push(beacon)
  }

  const revealLight = new THREE.DirectionalLight(WARM, 0)
  revealLight.position.set(3, 8, 9)
  group.add(revealLight)

  let revealT = 1
  let pulse = 0
  // Breathing advances by its own phase, so a change of rate never jumps the pulse.
  let breath = 0
  const motion: MoodMotion = { ...NEUTRAL_MOTION }
  let motionGoal: MoodMotion = NEUTRAL_MOTION

  function update(delta: number, elapsed: number) {
    const { positions, phases, bases, geometry, material } = dustData
    for (let i = 0; i < phases.length; i++) {
      const ph = phases[i]
      positions[i * 3] = bases[i * 3] + Math.sin(elapsed * 0.12 + ph) * 0.22
      positions[i * 3 + 1] = bases[i * 3 + 1] + Math.sin(elapsed * 0.09 + ph * 1.7) * 0.18
      positions[i * 3 + 2] = bases[i * 3 + 2] + Math.cos(elapsed * 0.1 + ph * 0.6) * 0.22
    }
    geometry.attributes.position.needsUpdate = true
    material.opacity = DUST_OPACITY * revealT

    pulse += delta
    easeMotion(motion, motionGoal, Math.min(delta * 1.5, 1))
    breath += delta * motion.breathRate
    for (const ribbon of ribbons) {
      ribbon.progress = (ribbon.progress + delta * 0.035 * motion.drift) % 1
      const arr = ribbon.points.geometry.attributes.position.array as Float32Array
      for (let i = 0; i < ribbon.count; i++) {
        const t = (i / ribbon.count + ribbon.progress) % 1
        const p = ribbon.path.getPoint(t)
        arr[i * 3] = p.x
        arr[i * 3 + 1] = p.y + Math.sin(elapsed * 1.4 + ribbon.phases[i]) * 0.012
        arr[i * 3 + 2] = p.z
      }
      ribbon.points.geometry.attributes.position.needsUpdate = true
      ;(ribbon.points.material as THREE.PointsMaterial).opacity = RIBBON_OPACITY * revealT
    }

    for (const beacon of beacons) {
      const breathe = motion.breathBase + Math.sin(breath + beacon.anchor.x) * motion.breathDepth
      ;(beacon.pool.material as THREE.MeshBasicMaterial).opacity = 0.09 * breathe * revealT
    }

    revealLight.intensity = 1.1 * revealT
  }

  function reveal(t: number) {
    revealT = Math.max(0, Math.min(1, t))
  }

  function setAccent(hex: string) {
    ;(dustData.material as THREE.PointsMaterial).color
      .set(WARM)
      .lerp(new THREE.Color(hex), 0.25)
    for (const ribbon of ribbons) {
      ;(ribbon.points.material as THREE.PointsMaterial).color
        .set(hex)
        .lerp(new THREE.Color(WARM), 0.35)
    }
    for (const beacon of beacons) beacon.setAccent(hex)
  }

  function setMotion(m: MoodMotion, now = false) {
    motionGoal = m
    if (now) Object.assign(motion, m)
  }

  function dispose() {
    scene.remove(group)
    group.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      // The dust sprite is shared by every mote and ribbon in the room, so it outlives them.
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
      else mat?.dispose()
    })
  }

  return {
    group,
    dust: dustData.points,
    dustPositions: dustData.positions,
    dustPhases: dustData.phases,
    ribbons,
    beacons,
    revealLight,
    update,
    reveal,
    setAccent,
    setMotion,
    dispose,
  }
}
