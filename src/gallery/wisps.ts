import * as THREE from 'three'
import { getSoftSprite } from './sprite.ts'
import { OLD_PARTICLES } from './perfFlags.ts'
import { NEUTRAL_MOTION, easeMotion, type MoodMotion } from './mood.ts'

const COUNT = 240
// The box the motes live in (they are seeded inside it); a mote drifting out comes back opposite.
const BOX_MIN = [-6.5, 0.35, -3.5]
const BOX_MAX = [6.5, 4.25, 3.5]
const wrap = (v: number, lo: number, hi: number) => lo + ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo))

export interface Wisps {
  points: THREE.Points
  material: THREE.PointsMaterial
  update: (time: number) => void
  /** The mood's pace and direction: speed, how in-step the motes are, how low they hang, and which way they drift. Eases in. */
  setMotion: (motion: MoodMotion) => void
}

export function createWisps(): Wisps {
  const positions = new Float32Array(COUNT * 3)
  const bases = new Float32Array(COUNT * 3)
  const phases = new Float32Array(COUNT)
  const speeds = new Float32Array(COUNT)
  // Each mote's own direction for `scatter`, and how far it has drifted so far.
  const dirs = new Float32Array(COUNT * 3)
  const offsets = new Float32Array(COUNT * 3)

  for (let i = 0; i < COUNT; i++) {
    const x = (Math.random() * 2 - 1) * 6.5
    const y = 0.35 + Math.random() * 3.9
    const z = (Math.random() * 2 - 1) * 3.5
    bases[i * 3] = x
    bases[i * 3 + 1] = y
    bases[i * 3 + 2] = z
    phases[i] = Math.random() * Math.PI * 2
    speeds[i] = 0.15 + Math.random() * 0.4
    const dir = new THREE.Vector3().randomDirection()
    dirs[i * 3] = dir.x
    dirs[i * 3 + 1] = dir.y
    dirs[i * 3 + 2] = dir.z
    positions[i * 3] = x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = z
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  const material = new THREE.PointsMaterial({
    color: 0xa5b4ff,
    // Soft round motes, not hard squares: these drift in front of the pictures.
    // ?undo=particles: the pre-#23 hard squares, for the Week 9 frame-rate check.
    map: OLD_PARTICLES ? null : getSoftSprite(),
    size: OLD_PARTICLES ? 0.07 : 0.09,
    sizeAttenuation: true,
    transparent: true,
    opacity: OLD_PARTICLES ? 0.4 : 0.3,
    alphaTest: OLD_PARTICLES ? 0 : 0.02,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false

  // Each mote advances its own phase, so a change of pace never makes it jump.
  const phase = new Float32Array(phases)
  const motion: MoodMotion = { ...NEUTRAL_MOTION }
  let motionGoal: MoodMotion = NEUTRAL_MOTION

  return {
    points,
    material,
    update(passed: number) {
      easeMotion(motion, motionGoal, Math.min(passed * 1.2, 1))
      // In step (`order`): speeds drawn toward one shared pace, loops drawn tighter.
      const spread = 1 - 0.35 * motion.order
      for (let i = 0; i < COUNT; i++) {
        phase[i] += passed * motion.drift * (speeds[i] + (0.35 - speeds[i]) * motion.order)
        const s = phase[i]
        offsets[i * 3] += passed * dirs[i * 3] * motion.scatter
        offsets[i * 3 + 1] += passed * (dirs[i * 3 + 1] * motion.scatter + motion.rise)
        offsets[i * 3 + 2] += passed * dirs[i * 3 + 2] * motion.scatter
        const x = wrap(bases[i * 3] + offsets[i * 3], BOX_MIN[0], BOX_MAX[0])
        const y = wrap(bases[i * 3 + 1] + offsets[i * 3 + 1], BOX_MIN[1], BOX_MAX[1])
        const z = wrap(bases[i * 3 + 2] + offsets[i * 3 + 2], BOX_MIN[2], BOX_MAX[2])
        positions[i * 3] = x + Math.sin(s * 0.5) * 0.5 * spread
        positions[i * 3 + 1] = Math.max(0.15, y + motion.sag + Math.sin(s) * 0.45 * spread)
        positions[i * 3 + 2] = z + Math.cos(s * 0.7) * 0.5 * spread
      }
      geometry.attributes.position.needsUpdate = true
    },
    setMotion(m: MoodMotion) {
      motionGoal = m
    },
  }
}