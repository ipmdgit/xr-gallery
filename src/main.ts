import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import {
  createArtwork,
  GALLERY,
  setArtBrightness,
  disposeObject,
  wallNormalOf,
  type ArtworkConfig,
  type GalleryItem,
} from './gallery/artwork.ts'
import {
  ROOMS,
  WORK_COUNT,
  EXHIBITION,
  layoutRoom,
  roomLabel,
  createRoomSign,
  tintRoomSign,
  createWash,
  prefetchRoom,
  HERO_WORK_ID,
  roomIndexOfWork,
} from './gallery/hall.ts'
import { createPlaque } from './gallery/plaque.ts'
import { createInfoCard } from './gallery/infocard.ts'
import { loadTheme, createSettingsUI } from './gallery/settings.ts'
import { updateGlows } from './gallery/glow.ts'
import { createTools, type ToolUI } from './gallery/tools.ts'
import type { ThemeTargets } from './gallery/themes.ts'
import { createSoundscape } from './gallery/sound.ts'
import { installTextureCache, textureIsFull } from './gallery/textureCache.ts'
import { createMoodModal, moodById, MOOD_MOTION, NEUTRAL_MOTION, type Mood, type MoodMotion } from './gallery/mood.ts'
import { createWisps } from './gallery/wisps.ts'
import { undo } from './gallery/perfFlags.ts'
import { createJourneyField } from './gallery/journey.ts'
import { createAdaptiveRes } from './gallery/adaptiveRes.ts'
import { createWallBake } from './gallery/wallBake.ts'

const MOOD_KEY = 'echosphere:mood'
const VISITED_KEY = 'echosphere:visited'
// The mood that paces a room change (see WALK_PACE). Declared up here: a saved mood sets it on load.
let walkMood: string | null = null

// Every work in the hall, in walking order. Each room is laid out once up front; only the
// current room is ever built in the scene.
const roomLayouts: ArtworkConfig[][] = ROOMS.map(layoutRoom)
const items: ArtworkConfig[] = roomLayouts.flat()
const itemById = new Map(items.map((it) => [it.id, it]))
const indexById = new Map(items.map((it, i) => [it.id, i]))

const FATAL = `
  <div class="fatal">
    <h1>WebGL could not start</h1>
    <p>This gallery renders in real time with WebGL, and your browser refused to create a
    3D context. On Chrome and Edge this is almost always a GPU that has been disabled.</p>
    <ol>
      <li>Fully quit the browser (<b>Cmd+Q</b>) and reopen it &mdash; closing the tab is not enough.</li>
      <li>Check <b>Settings &rarr; System &rarr; Use graphics acceleration when available</b>.</li>
      <li>If that is already on, try <b>chrome://gpu</b> and look for
      <i>&ldquo;WebGL: Disabled&rdquo;</i> or <i>&ldquo;Problems Detected&rdquo;</i>.</li>
      <li>Safari: <b>Safari &rarr; Settings &rarr; Advanced &rarr; Enable WebGL</b> must be ticked.</li>
    </ol>
  </div>`

function createRenderer(): THREE.WebGLRenderer {
  const attempts: THREE.WebGLRendererParameters[] = [
    { antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' },
    { antialias: false, preserveDrawingBuffer: true, powerPreference: 'default' },
    { antialias: false, preserveDrawingBuffer: false, powerPreference: 'default' },
  ]
  for (const params of attempts) {
    try {
      const r = new THREE.WebGLRenderer(params)
      if (r.getContext()) return r
    } catch {
      /* try the next, lighter configuration */
    }
  }
  document.body.innerHTML = FATAL
  throw new Error('WebGL unavailable')
}

const renderer = createRenderer()

// Retina displays quadruple the pixel count; combined with additive particles that
// is enough overdraw to crash a GPU process, so cap it. Below the cap, adaptiveRes trims it further
// on a phone that cannot hold the frame rate.
const pixelRatioCap = () => Math.min(window.devicePixelRatio, 1.75)
renderer.setPixelRatio(pixelRatioCap())
const adaptiveRes = createAdaptiveRes((r) => renderer.setPixelRatio(r), pixelRatioCap)
renderer.setSize(window.innerWidth, window.innerHeight)
// Shadows are off: the three shadow casters cost about a quarter of the frame on a mid-range phone, and the room is static.
renderer.shadowMap.enabled = false
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.2
renderer.xr.enabled = true
document.body.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x101014)

const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.6

// A longer lens on wide screens keeps the room from feeling cavernous; a phone needs the width.
const lensFor = (aspect: number) => (aspect < 1 ? 75 : 60)
const camera = new THREE.PerspectiveCamera(
  lensFor(window.innerWidth / window.innerHeight),
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
)
// Stand just inside the opening, not in front of it: from outside, the room reads as a box
// with cut-away wall edges instead of a space you are standing in.
camera.position.set(0, 1.75, 5.2)
installTextureCache(renderer, scene, camera)

const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.target.set(0, 1.9, 0)
controls.maxPolarAngle = Math.PI / 2 + 0.09
controls.minDistance = 0.8
// The room is 18 x 12 m; past about 12 m from the centre the view would be outside it anyway.
controls.maxDistance = 12
// On a phone one finger walks the wall (see walkWall): a swipe glides to the next work. Turning the
// view with one finger left the art small and the visitor lost; two fingers still zoom and pan.
const WALK_THE_WALL = window.matchMedia('(pointer: coarse)').matches
if (WALK_THE_WALL) controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN }

const { W, H, D } = GALLERY

// The visitor stays inside the room. Orbiting, zooming or panning could carry the camera through
// a wall or out of the open front, where the room reads as a box with cut-away edges. The orbit
// target is kept in the room, and when the orbit would take the camera past a wall, the camera
// is drawn in along its line of sight to the wall instead, so the turn carries on at the same
// angle with a little zoom in. Once the wall is no longer in the way the camera returns to the
// visitor's own zoom (orbit.radius). ROOM_MARGIN keeps the near plane off the wall surface.
const ROOM_MARGIN = 0.35
const roomMin = new THREE.Vector3(-W / 2 + ROOM_MARGIN, ROOM_MARGIN, -D / 2 + ROOM_MARGIN)
const roomMax = new THREE.Vector3(W / 2 - ROOM_MARGIN, H - ROOM_MARGIN, D / 2 - ROOM_MARGIN)
function clampToRoom(v: THREE.Vector3): THREE.Vector3 {
  return v.clamp(roomMin, roomMax)
}
/** How far from `origin` (inside the room) along unit `dir` before leaving it. */
function roomExitDistance(origin: THREE.Vector3, dir: THREE.Vector3): number {
  let t = Infinity
  for (const axis of ['x', 'y', 'z'] as const) {
    const d = dir[axis]
    if (d > 1e-6) t = Math.min(t, (roomMax[axis] - origin[axis]) / d)
    else if (d < -1e-6) t = Math.min(t, (roomMin[axis] - origin[axis]) / d)
  }
  return t
}
// The wall is a soft limit: within SOFT_WALL_M of it the camera starts easing in, so the view
// never jumps closer at the moment the wall is reached; `shown` is the distance actually used,
// eased over time so the change is gradual both ways. It never exceeds the room.
const SOFT_WALL_M = 1.0
const orbit = { radius: 0, shown: 0, pulledIn: false }
const orbitDir = new THREE.Vector3()

// Gallery lighting: dim enough that the wall reads as near-black and the pictures carry the
// light. Lit evenly at full strength the room turns milky grey and the art stops glowing.
const hemi = new THREE.HemisphereLight(0xffeedd, 0x223344, 0.45)
scene.add(hemi)
const ambient = new THREE.AmbientLight(0xffffff, 0.25)
scene.add(ambient)

// Main gallery spotlight - warm gallery lighting
const sun = new THREE.DirectionalLight(0xfff5e6, 1.05)
sun.position.set(8, 12, 6)
scene.add(sun)

// Warm fill light from opposite side
const fill = new THREE.DirectionalLight(0xffeecc, 0.38)
fill.position.set(-6, 10, -5)
fill.castShadow = false
scene.add(fill)

// Accent lights for artwork highlighting
const accent1 = new THREE.SpotLight(0xfff0e0, 0.45, 25, Math.PI / 6, 0.3, 1)
accent1.position.set(-6, 6, -2)
accent1.target.position.set(-4.8, 1.85, -6)
scene.add(accent1)
scene.add(accent1.target)

const accent2 = new THREE.SpotLight(0xfff0e0, 0.45, 25, Math.PI / 6, 0.3, 1)
accent2.position.set(6, 6, -2)
accent2.target.position.set(4.8, 1.85, -6)
scene.add(accent2)
scene.add(accent2.target)

// Subtle rim light from behind
const rim = new THREE.DirectionalLight(0xffccaa, 0.3)
rim.position.set(0, 5, 10)
scene.add(rim)

// Premium floor material - polished dark stone. A floor seen at a glancing angle reflects the
// environment map hard (Fresnel), so a moderately glossy floor still renders as a pale sheet
// that competes with the works. Rough and barely reflective keeps it dark stone.
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x1a1a20,
  roughness: 0.8,
  metalness: 0.05,
  // Near zero on purpose: at this glancing angle Fresnel sends the environment map straight
  // into the eye, and even 0.1 of it renders the floor as a pale sheet.
  envMapIntensity: 0.03,
})
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(W, D),
  floorMat,
)
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
floor.name = 'floor'
scene.add(floor)

// Premium wall material - textured gallery walls
const wallMat = new THREE.MeshStandardMaterial({
  color: 0x141418,
  roughness: 0.9,
  metalness: 0.05,
  envMapIntensity: 0.18,
})
function addWall(w: number, h: number, x: number, y: number, z: number, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat)
  m.position.set(x, y, z)
  m.rotation.y = ry
  m.receiveShadow = true
  scene.add(m)
  return m
}
const walls = [
  addWall(W, H, 0, H / 2, -D / 2),
  addWall(D, H, -W / 2, H / 2, 0, Math.PI / 2),
  addWall(D, H, W / 2, H / 2, 0, -Math.PI / 2),
]
// Drawn from a saved picture of their lighting, which is most of the frame's cost with a work open
// (Week 11). ?walls=lit keeps the live-lit walls, to measure the two against each other on one build.
const wallBake =
  new URLSearchParams(location.search).get('walls') === 'lit' ? null : createWallBake(renderer, scene, camera, walls, wallMat)

// Ceiling. Without it the top of the walls read as open, cut edges and a visitor looking up
// from the entrance sees the void above the room instead of a gallery.
// Unlit: as a lit MeshStandardMaterial it ran the full PBR and environment-map shading on a third
// of the screen and cost the Poco a frame step standing in a room (Week 9). applyTheme gives it
// the colour the lit version rendered at, so it looks the same (see ceilingColor in themes.ts).
// ?ceiling=lit draws the old lit ceiling, to measure the two against each other on one build.
const ceilingMat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial =
  new URLSearchParams(location.search).get('ceiling') === 'lit'
    ? new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.95, metalness: 0 })
    : new THREE.MeshBasicMaterial({ color: 0x0b0b10 })
const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat)
ceiling.rotation.x = Math.PI / 2
ceiling.position.y = H
ceiling.name = 'ceiling'
// ?undo=ceiling hides it, for the Week 9 frame-rate check.
ceiling.visible = !undo.has('ceiling')
scene.add(ceiling)

// Baseboard trim
const baseboardMat = new THREE.MeshStandardMaterial({
  color: 0x0d0d10,
  roughness: 0.5,
  metalness: 0.2,
})
function addBaseboard(w: number, x: number, z: number, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, 0.08), baseboardMat)
  m.position.set(x, 0.075, z)
  m.rotation.y = ry
  m.receiveShadow = true
  scene.add(m)
}
addBaseboard(W, 0, -D / 2 + 0.04)
addBaseboard(D, -W / 2 + 0.04, 0, Math.PI / 2)
addBaseboard(D, W / 2 - 0.04, 0, -Math.PI / 2)

const hangerMat = new THREE.MeshStandardMaterial({ color: 0x2a2a34, roughness: 0.4, metalness: 0.3 })

// Picture rail along the top of the three walls.
function addRail(w: number, x: number, z: number, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.05), hangerMat)
  m.position.set(x, H - 0.35, z)
  m.rotation.y = ry
  scene.add(m)
}
addRail(W, 0, -D / 2 + 0.03)
addRail(D, -W / 2 + 0.03, 0, Math.PI / 2)
addRail(D, W / 2 - 0.03, 0, -Math.PI / 2)

const initialTheme = loadTheme()
const artworkGroups = new Map<string, THREE.Group>()

const infoCard = createInfoCard()
infoCard.mesh.position.set(0, 1.2, 1.5)
scene.add(infoCard.mesh)

const plaque = createPlaque({
  onPrev: () => stepWork(-1),
  onNext: () => stepWork(1),
  onBack: () => backToRoom(),
})

const wisps = createWisps()
scene.add(wisps.points)

const sound = createSoundscape(false)

let journey = createJourneyField(scene, [], initialTheme.accent)
// Each mood sets the room's pace: how the floor pools breathe and how the motes drift.
let moodMotion: MoodMotion = NEUTRAL_MOTION
function setMoodMotion(mood: Mood) {
  moodMotion = MOOD_MOTION[mood.robotM]
  journey.setMotion(moodMotion)
  wisps.setMotion(moodMotion)
}

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const from = new THREE.Vector3()
const direction = new THREE.Vector3()
const laserLines: THREE.Line[] = []
const laserMats: THREE.LineBasicMaterial[] = []
const controllers: THREE.Group[] = []
const hovered = new Set<THREE.Group>()

// Robot M mood colours override whatever the theme's own accent is, so the
// gallery always speaks the same visual language as the hardware.
let moodAccent: string | null = null
let currentAccent = initialTheme.accent
let roomSign: THREE.Mesh | null = null

function pushAccent(themeAccent: string) {
  const accent = moodAccent ?? themeAccent
  currentAccent = accent
  infoCard.setAccent(accent)
  journey.setAccent(accent)
  plaque.setAccent(accent)
  if (roomSign) tintRoomSign(roomSign, accent, wallMat.color)
  // The picture rail along the top of the walls carries the mood as a fine line of colour, like
  // the title panel's hairlines. Only its glow changes; the rail itself is unchanged.
  hangerMat.emissive.set(accent)
  hangerMat.emissiveIntensity = 0.5
  const tint = new THREE.Color(accent)
  for (const laser of laserMats) laser.color.copy(tint)
}

const themeTargets: ThemeTargets = {
  wallMat,
  floorMat,
  ceilingMat,
  hangerMat,
  hemi,
  ambient,
  key: sun,
  fill,
  lasers: laserMats,
  wisps: wisps.material,
  cardAccent: (accent) => {
    pushAccent(accent)
    // Only applyTheme calls this, after it has changed the wall colour and the lights.
    wallBake?.invalidate()
  },
}

let pendingWork: string | null = null
const REVEAL_MS = 6500
const reveal = { t: 0, active: false, start: 0 }
const glide = { active: false, from: new THREE.Vector3(), to: new THREE.Vector3() }

function stepReveal(now: number) {
  if (!reveal.active) return
  const raw = Math.min((now - reveal.start) / REVEAL_MS, 1)
  reveal.t = raw < 1 ? 1 - Math.pow(1 - raw, 3) : 1
  journey.reveal(reveal.t)
  setArtBrightness(0.12 + 0.88 * reveal.t)
  renderer.toneMappingExposure = 0.1 + 1.05 * reveal.t
  const fog = scene.fog as THREE.Fog | null
  if (fog) {
    fog.near = 0.4 + 13.6 * reveal.t
    fog.far = 5 + 37 * reveal.t
  }
  if (glide.active) {
    camera.position.lerpVectors(glide.from, glide.to, reveal.t)
    controls.target.set(0, 1.75, 0)
  }
  if (raw >= 1) {
    reveal.active = false
    glide.active = false
    camera.position.copy(glide.to)
    controls.target.copy(homeLook)
    controls.update()
    if (pendingWork) {
      const it = itemById.get(pendingWork)
      pendingWork = null
      if (it) showWork(it, true)
    }
  }
}

function normalOf(hit: THREE.Intersection): THREE.Vector3 {
  const n = hit.face!.normal.clone()
  n.transformDirection(hit.object.matrixWorld)
  return n
}

function wallNormal(item: GalleryItem): THREE.Vector3 {
  return item.type === 'artwork' ? wallNormalOf(item) : new THREE.Vector3(0, 0, 1)
}

/** How far in front of the viewer the label hangs in VR, in metres. The card is sized
 *  to its text (at most 2.9 m wide, see infocard.ts), so at this distance its large lettering is
 *  readable in a phone viewer, where each eye gets half the screen, and in a headset. */
const VR_CARD_DISTANCE = 2.2
const xrViewer = new THREE.Vector3()

/** In VR the label on the wall beside the work was metres away and unreadable, so hang it between
 *  the viewer and the work instead, at eye height. A work closer than VR_CARD_DISTANCE gets the
 *  label 60% of the way to it, so the label never ends up behind the art. */
function readingSpot(work: THREE.Vector3): THREE.Vector3 {
  renderer.xr.getCamera().getWorldPosition(xrViewer)
  const toWork = work.clone().sub(xrViewer).setY(0)
  const distance = toWork.length()
  if (distance < 0.01) return work.clone().setY(xrViewer.y)
  return xrViewer.clone().addScaledVector(toWork.divideScalar(distance), Math.min(VR_CARD_DISTANCE, distance * 0.6))
}

function placeCard(cfg: GalleryItem, hit: THREE.Intersection) {
  const spot = isPresenting()
    ? readingSpot(hit.point)
    : hit.point.clone().addScaledVector(normalOf(hit), 0.5).setY(hit.point.y + 1.0)
  infoCard.show(cfg, spot)
  tools.setActiveItem(cfg.id)
}

function artworkGroupOf(object: THREE.Object3D): THREE.Group | null {
  let o: THREE.Object3D | null = object
  while (o && !o.userData.glowMat) o = o.parent
  return o as THREE.Group | null
}

function setHovered(group: THREE.Group | null) {
  hovered.clear()
  if (group) hovered.add(group)
  renderer.domElement.style.cursor = group ? 'pointer' : 'default'
}

renderer.domElement.addEventListener('pointermove', (e) => {
  // A drag that wanders off and comes back to where it started is still a drag, not a tap.
  if (tapStart && e.pointerId === tapStart.id && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > tapStart.slop) {
    tapStart = null
  }
  if ((renderer.xr as unknown as { isPresenting: boolean }).isPresenting) return
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster
    .intersectObjects([...artworkGroups.values()], true)
    .find((h) => h.object.userData.artwork)
  setHovered(hit ? artworkGroupOf(hit.object) : null)
})

// A tap or click selects; a drag looks around. Selecting on pointerdown meant every drag that
// started on a piece opened its card and every drag that started on bare wall closed it, and
// the second finger of a pinch closed it too.
// A fingertip wobbles more than a mouse, so a touch tap gets a wider allowance. No time limit:
// it would ignore slow, careful taps, which matters more here than catching very slow drags.
const TAP_SLOP_MOUSE_PX = 8
const TAP_SLOP_TOUCH_PX = 12
/** A horizontal finger move longer than this is a swipe: walk to the next or previous work. */
const SWIPE_PX = 40
let tapStart: { x: number; y: number; id: number; slop: number } | null = null

renderer.domElement.addEventListener('pointerdown', (e) => {
  if ((renderer.xr as unknown as { isPresenting: boolean }).isPresenting) return
  // Grabbing the view takes over from a glide to a piece; the tour keeps its own pacing.
  if (focus.active && !tour.active) {
    focus.active = false
    if (autoRotateSetting) controls.autoRotate = true
  }
  const slop = e.pointerType === 'touch' ? TAP_SLOP_TOUCH_PX : TAP_SLOP_MOUSE_PX
  tapStart = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, id: e.pointerId, slop } : null
  // A swipe has its own record: the tap's is dropped as soon as the finger moves.
  swipe.id = e.isPrimary ? e.pointerId : -1
  swipe.x = swipe.lastX = e.clientX
  swipe.y = swipe.lastY = e.clientY
})

renderer.domElement.addEventListener('pointercancel', () => {
  tapStart = null
})

// Where the finger is now: a swipe is measured from its path, not only the pointerup position.
const swipe = { id: -1, x: 0, y: 0, lastX: 0, lastY: 0 }
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerId === swipe.id) {
    swipe.lastX = e.clientX
    swipe.lastY = e.clientY
  }
})

renderer.domElement.addEventListener('pointerup', (e) => {
  if ((renderer.xr as unknown as { isPresenting: boolean }).isPresenting) return
  const start = tapStart
  tapStart = null
  if (WALK_THE_WALL && e.pointerType === 'touch' && e.pointerId === swipe.id) {
    swipe.id = -1
    const dx = swipe.lastX - swipe.x
    const dy = swipe.lastY - swipe.y
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 1.4 * Math.abs(dy)) {
      // Swipe left to walk on, right to walk back, like turning pages.
      walkWall(dx < 0 ? 1 : -1)
      return
    }
  }
  if (!start || e.pointerId !== start.id) return
  if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > start.slop) return
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster
    .intersectObjects(scene.children, true)
    .find((h) => h.object.userData.artwork)
  if (!hit) {
    // A tap on bare wall or floor closes the label where you stand; it does not move the view.
    // closeWork also resets the link and lets ← → walk rooms again, which hide() alone did not.
    if (activeWorkId) closeWork()
    else infoCard.hide()
    return
  }
  const item = hit.object.userData.config as GalleryItem
  if (item.type !== 'artwork') {
    placeCard(item, hit)
    return
  }
  // Same move as picking the work from LIST: fly in so it fills the view. During a tour the
  // tour owns the camera, so only the label changes.
  showWork(item, !tour.active)
})

function initControllers() {
  for (const handedness of [0, 1]) {
    const controller = renderer.xr.getController(handedness)
    controller.addEventListener('select', () => {
      controller.getWorldPosition(from)
      // The laser is drawn along the controller's -Z. getWorldDirection returns the controller's +Z,
      // so without negate() the trigger picked what was behind the visitor.
      controller.getWorldDirection(direction).negate()
      raycaster.set(from, direction)
      const hit = raycaster
        .intersectObjects(scene.children, true)
        .find((h) => h.object.userData.artwork)
      if (hit) {
        placeCard(hit.object.userData.config as GalleryItem, hit)
      } else {
        infoCard.hide()
      }
    })
    const laserMat = new THREE.LineBasicMaterial({
      color: 0x6ea8fe,
      transparent: true,
      opacity: 0.35,
    })
    const laser = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.02), new THREE.Vector3(0, 0, -3)]),
      laserMat,
    )
    laserLines.push(laser)
    laserMats.push(laserMat)
    controller.add(laser)
    scene.add(controller)
    controllers.push(controller)
  }
}
initControllers()

const timer = new THREE.Timer()
timer.connect(document)
const cameraGoal = new THREE.Vector3()
const lookGoal = new THREE.Vector3()
const focus = { active: false, pos: new THREE.Vector3(), look: new THREE.Vector3() }
const tour = { active: false, index: 0, waiting: false, timer: 0 }
const homePos = new THREE.Vector3(0, 1.75, 5.2)
const homeLook = new THREE.Vector3(0, 1.9, 0)
let homeCaptured = false
let autoRotateSetting = false
const settings = createSettingsUI({
  scene,
  targets: themeTargets,
  initialTheme,
  onAutoRotate: (on) => {
    autoRotateSetting = on
    if (!tour.active && !focus.active) controls.autoRotate = on
    controls.autoRotateSpeed = 0.5
  },
  onLasers: (on) => {
    for (const line of laserLines) line.visible = on
  },
  onSound: (on) => {
    sound.setMuted(!on)
  },
})

const title = document.createElement('div')
title.id = 'title'
title.className = 'ui'
title.textContent = EXHIBITION.toUpperCase()
document.body.appendChild(title)

const moodLine = document.createElement('div')
moodLine.id = 'mood-line'
moodLine.className = 'ui'
document.body.appendChild(moodLine)

const hint = document.createElement('div')
hint.id = 'hint'
hint.className = 'ui'
hint.textContent = window.matchMedia('(pointer: coarse)').matches
  ? 'Swipe to walk · tap a work · pinch to zoom'
  : 'Drag to look · scroll to zoom · click a work · ← → to walk'
document.body.appendChild(hint)

const footer = document.createElement('div')
footer.id = 'footer'
footer.className = 'ui'
footer.textContent = 'An EchoBloom Initiative by IPMD — art that heals, inspires & dignifies.'
document.body.appendChild(footer)

const moodModal = createMoodModal({
  fallbackFocus: () => tools?.feelBtn ?? null,
  onApply(mood) {
    moodAccent = mood.accent
    setMoodMotion(mood)
    walkMood = mood.robotM
    settings.setThemeId(mood.themeId)
    pushAccent(settings.currentTheme().accent)
    localStorage.setItem(MOOD_KEY, mood.id)
    moodLine.textContent = `“${mood.line}”`
    moodLine.style.color = mood.accent
    moodLine.classList.add('showing')
    moodModal.close()
  },
})

// ---------------------------------------------------------------------------------------------
// Entry. A visitor's first three seconds are the art itself. index.html already shows the cover
// work (`hero` in the data) as a plain image, before this script has loaded. Once the hall is
// built, the camera stands exactly where that image sits on screen, the image dissolves into the
// real room, holds a beat, and the room opens around it. No button and no question come first:
// sound starts on the first touch, and the mood question waits until the visitor has arrived.
// Any touch or key during the opening hands the camera to the visitor at once.
// A link to a room or a work skips the opening and goes there.

const poster = document.getElementById('poster')
const posterArt = poster?.querySelector<HTMLImageElement>('.poster-art') ?? null
/** How long the cover work is held, after it dissolves into the room, before the room opens (ms). */
const HERO_HOLD_MS = 700
/** The camera's walk back from the cover work to the room view (ms). */
const HERO_PULL_MS = 2600
/** Never keep a visitor waiting on the full-size texture longer than this after the room is built. */
const HERO_WAIT_MS = 2500

let entered = false
let enteredAt = 0
document.body.classList.add('entering')

/** The hall's steady light: what the old dark-to-light reveal ended on. */
function settleLight() {
  reveal.active = false
  reveal.t = 1
  journey.reveal(1)
  setArtBrightness(1)
  renderer.toneMappingExposure = 1.15
  const fog = scene.fog as THREE.Fog | null
  if (fog) {
    fog.near = 14
    fog.far = 42
  }
}

/** A timed walk from one view to another, stepped by the render loop (the room opening). */
const pull = {
  active: false,
  start: 0,
  ms: 1,
  fromPos: new THREE.Vector3(),
  toPos: new THREE.Vector3(),
  fromLook: new THREE.Vector3(),
  toLook: new THREE.Vector3(),
  done: () => {},
}

/** Walk the camera to a view on the clock, so it takes the same time at any frame rate. */
function glideTo(pos: THREE.Vector3, look: THREE.Vector3, ms: number, done: () => void = () => {}) {
  focus.active = false
  pull.fromPos.copy(camera.position)
  pull.fromLook.copy(controls.target)
  pull.toPos.copy(pos)
  pull.toLook.copy(look)
  pull.start = performance.now()
  pull.ms = ms
  pull.done = done
  pull.active = true
}

function stepPull(now: number) {
  if (!pull.active) return
  const t = Math.min((now - pull.start) / pull.ms, 1)
  const k = easeInOut(t)
  camera.position.lerpVectors(pull.fromPos, pull.toPos, k)
  controls.target.lerpVectors(pull.fromLook, pull.toLook, k)
  camera.lookAt(controls.target)
  if (t >= 1) {
    pull.active = false
    controls.update()
    pull.done()
  }
}

/**
 * Where the camera stands so the work's image covers `rect` on screen exactly: the distance sets
 * its size, and the look point is offset so its centre lands on the rect's centre.
 */
function viewForRect(group: THREE.Group, item: GalleryItem, rect: DOMRect): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const n = wallNormal(item)
  const h = item.type === 'artwork' ? (item.height ?? 1.5) : 1.5
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const vw = window.innerWidth
  const vh = window.innerHeight
  const d = (h * vh) / (Math.max(rect.height, 1) * 2 * t)
  const screenH = 2 * d * t
  const screenW = screenH * camera.aspect
  const up = new THREE.Vector3(0, 1, 0)
  const right = up.clone().cross(n)
  const above = ((vh / 2 - (rect.top + rect.height / 2)) / vh) * screenH
  const across = ((rect.left + rect.width / 2 - vw / 2) / vw) * screenW
  const look = group.position.clone().addScaledVector(up, -above).addScaledVector(right, -across)
  return { pos: look.clone().addScaledVector(n, d), look }
}

function heroTexture(group: THREE.Group): THREE.Texture | null {
  let map: THREE.Texture | null = null
  group.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!map && mesh.isMesh && !o.userData.frame) map = (mesh.material as THREE.MeshStandardMaterial).map ?? null
  })
  return map
}

/** Resolves after `frames` rendered frames, so a texture upload has reached the screen. */
function afterFrames(frames: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (--frames <= 0 ? resolve() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  })
}

function dissolvePoster() {
  if (!poster) return
  poster.classList.add('gone')
  setTimeout(() => poster.remove(), 900)
}

/** The visitor is in: show the hall's controls, and offer the mood question once, gently. */
function arrive() {
  if (entered) return
  entered = true
  enteredAt = performance.now()
  localStorage.setItem(VISITED_KEY, '1')
  document.body.classList.add('arriving')
  document.body.classList.remove('entering')
  setTimeout(() => document.body.classList.remove('arriving'), 1000)
  if (!localStorage.getItem(MOOD_KEY)) {
    setTimeout(() => {
      if (!moodModal.isOpen() && !localStorage.getItem(MOOD_KEY)) tools.feelBtn.classList.add('invite')
    }, 4000)
  }
}

/** Hand the camera to the visitor wherever it is: the opening ends at once, nothing snaps. */
function takeOver() {
  if (pull.active) {
    pull.active = false
    controls.update()
  }
  dissolvePoster()
  arrive()
}

async function openHall(start: { room: number; workId?: string }) {
  // With no link, the hall opens in the cover work's room, whichever room that is.
  if (!location.hash && HERO_WORK_ID) start = { room: Math.max(0, roomIndexOfWork(HERO_WORK_ID)) }
  settleLight()
  homeCaptured = true // the home view is the room view, not wherever the opening starts
  await buildRoom(start.room)
  const item = start.workId ? itemById.get(start.workId) : undefined
  if (item) {
    const group = artworkGroups.get(item.id)
    if (group) {
      const v = viewFor(group, item)
      camera.position.copy(clampToRoom(v.pos))
      controls.target.copy(v.look)
      controls.update()
      labelWork(item, group)
    }
    await afterFrames(2)
    takeOver()
    return
  }
  const heroGroup = HERO_WORK_ID && start.room === roomIndexOfWork(HERO_WORK_ID) ? artworkGroups.get(HERO_WORK_ID) : undefined
  const heroItem = heroGroup ? itemById.get(HERO_WORK_ID!) : undefined
  const rect = posterArt?.getBoundingClientRect()
  // A link to a room (#room-3) opens straight on that room.
  const linked = /^#room-\d+$/.test(location.hash)
  if (linked || !heroGroup || !heroItem || !rect || !rect.height || !poster || entered || prefersReducedMotion()) {
    camera.position.copy(homePos)
    controls.target.copy(homeLook)
    controls.update()
    await afterFrames(2)
    takeOver()
    return
  }
  // Stand where the poster's image is, wait for the full-size texture (the page preloaded it), then dissolve.
  const v = viewForRect(heroGroup, heroItem, rect)
  camera.position.copy(v.pos)
  controls.target.copy(v.look)
  camera.lookAt(v.look)
  const tex = heroTexture(heroGroup)
  const deadline = performance.now() + HERO_WAIT_MS
  while (tex && !textureIsFull(tex) && performance.now() < deadline && !entered) await afterFrames(1)
  await afterFrames(2)
  if (entered) return
  dissolvePoster()
  await wait(HERO_HOLD_MS + 500)
  if (entered) return
  glideTo(homePos, homeLook, HERO_PULL_MS, arrive)
}

// Sound may only start from a gesture; the first one also ends the opening.
for (const type of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(type, () => sound.start(), { once: true })
  window.addEventListener(type, () => {
    if (!entered) takeOver()
  }, { capture: true })
}

// A returning visitor's mood comes back with them.
{
  const saved = moodById(localStorage.getItem(MOOD_KEY))
  if (saved) {
    moodAccent = saved.accent
    setMoodMotion(saved)
    walkMood = saved.robotM
    pushAccent(settings.currentTheme().accent)
    moodLine.textContent = `“${saved.line}”`
    moodLine.style.color = saved.accent
    moodLine.classList.add('showing')
  }
}

document.title = `${EXHIBITION} — EchoBloom Exhibition Hall`

async function createVRButton(): Promise<HTMLButtonElement | null> {
  const xr = navigator.xr
  if (!xr) return null
  // Every current desktop Chrome exposes navigator.xr, but only a device with a headset or an
  // XR emulator can start an immersive session. Offering "ENTER VR" anywhere else is a control
  // that fails the moment it is clicked, so ask the browser first and add nothing if the answer
  // is no.
  try {
    if (!(await xr.isSessionSupported('immersive-vr'))) return null
  } catch {
    return null
  }
  const button = document.createElement('button')
  button.className = 'vr ui'
  button.textContent = 'ENTER VR'
  let session: XRSession | null = null
  button.addEventListener('click', async () => {
    if (session) {
      await session.end()
      return
    }
    try {
      session = await xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor'],
      })
      await renderer.xr.setSession(session)
      button.textContent = 'EXIT VR'
    } catch {
      button.textContent = 'VR UNAVAILABLE'
    }
  })
  // XRSystem never fires 'end'; the session does. three reports it as 'sessionend' for both the
  // EXIT VR button and the headset's own menu, so the button resets and VR can be entered again.
  renderer.xr.addEventListener('sessionend', () => {
    session = null
    button.textContent = 'ENTER VR'
  })
  return button
}

let vrButton: HTMLButtonElement | null = null
void createVRButton().then((button) => {
  vrButton = button
  if (button) document.body.appendChild(button)
})

// Left and Right step through the main controls in screen order, wrapping at the ends.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  // Skip controls that are hidden (photo mode hides every .ui element); they cannot take focus.
  const shown = (el: HTMLElement) =>
    getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length > 0
  const bar = [
    document.getElementById('settings-gear'),
    tools.photoBtn,
    tools.tourBtn,
    tools.listBtn,
    tools.feelBtn,
    vrButton,
  ].filter((el): el is HTMLElement => el !== null && shown(el))
  const at = bar.indexOf(document.activeElement as HTMLElement)
  if (at === -1) return
  e.preventDefault()
  const step = e.key === 'ArrowRight' ? 1 : -1
  bar[(at + step + bar.length) % bar.length].focus({ preventScroll: true })
})

let tools: ToolUI

const isPresenting = () => (renderer.xr as unknown as { isPresenting: boolean }).isPresenting

/** Where the camera stands to look at a work: square on, at the work's height, far enough back to frame it and leave room for its label. */
function viewFor(group: THREE.Group, item: GalleryItem, label = true): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const n = wallNormal(item)
  const w = item.type === 'artwork' ? (item.width ?? 1.2) : 1.2
  const h = item.type === 'artwork' ? (item.height ?? 1.5) : 1.5
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const narrow = window.innerWidth <= 640
  // Frame the work in the screen band left free by the UI: under the room bar, and on a phone
  // above the label sheet. `fillH` is the band's share of the height, `shift` how far its
  // centre sits below (+) or above (-) the screen centre, as a share of half the height.
  const vh = window.innerHeight
  const top = narrow ? 168 : 140
  const bottom = narrow ? (label ? Math.min(vh * 0.46, 330) + 16 : 112) : 96
  const band = Math.max(vh - top - bottom, vh * 0.35)
  const fillH = (band / vh) * 0.92
  const shift = (top + band / 2 - vh / 2) / (vh / 2)
  let fillW = narrow ? 0.88 : 0.56
  // On a wide screen the label sits bottom left. The work stays centred on screen, and is sized to
  // fit the band between the label and an equal margin on the right, so the two never overlap.
  // If that band would be too thin to show a work well, the usual width is kept.
  if (!narrow && !isPresenting()) {
    const vw = window.innerWidth
    const half = vw / 2 - (plaque.rightEdge() + 24)
    if (half > vw * 0.15) fillW = Math.min(fillW, ((2 * half) / vw) * 0.92)
  }
  // Fit the frame as well as the image.
  const fh = h + 0.3
  const fw = w + 0.3
  const distance = Math.max(fh / 2 / (t * fillH), fw / 2 / (t * camera.aspect * fillW), 1.4)
  // Moving the look point up puts the work lower on screen, and the reverse.
  const lookY = group.position.y + shift * t * distance
  const look = group.position.clone().setY(lookY)
  const pos = group.position.clone().addScaledVector(n, distance).setY(lookY)
  return { pos, look }
}

function startFocus(group: THREE.Group, item: GalleryItem, label = true) {
  pull.active = false // a newer move wins over a walk still under way
  const v = viewFor(group, item, label)
  // Clamped too: if a large work's ideal viewpoint were past a wall, the glide could never arrive.
  cameraGoal.copy(clampToRoom(v.pos))
  lookGoal.copy(v.look)
  focus.pos.copy(cameraGoal)
  focus.look.copy(lookGoal)
  focus.active = true
  controls.autoRotate = false
}

// ---------------------------------------------------------------------------------------------
// Rooms. One room is in the scene at a time; stepping to another fades through black, frees the
// old room's textures and builds the new one.

let currentRoom = -1
let roomContent: THREE.Group | null = null
let transitioning = false
let activeWorkId: string | null = null

const fadeEl = document.createElement('div')
fadeEl.id = 'room-fade'
document.body.appendChild(fadeEl)

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Changing rooms reads as walking through a doorway: drift forward as the screen dims, then
// arrive a step inside the new room and settle back to its home view as it brightens.
// The fade lengths are written to #room-fade's CSS variable, so the fade and the drift agree.
// The walk takes the visitor's mood's time: Sad lingers with a short, heavy step, Calm is unhurried,
// Warm (and no mood yet) is the middle pace, Dynamic is quick with a longer stride.
interface WalkPace {
  outMs: number
  inMs: number
  stepOut: number
  stepIn: number
}
const MIDDLE_PACE: WalkPace = { outMs: 1000, inMs: 1200, stepOut: 1.5, stepIn: 1.2 }
const WALK_PACE: Record<string, WalkPace> = {
  warm: MIDDLE_PACE,
  sad: { outMs: 1500, inMs: 1700, stepOut: 1.0, stepIn: 0.8 },
  calm: { outMs: 1300, inMs: 1500, stepOut: 1.3, stepIn: 1.0 },
  dynamic: { outMs: 650, inMs: 800, stepOut: 1.8, stepIn: 1.4 },
}
const walkPace = (): WalkPace => (walkMood && WALK_PACE[walkMood]) || MIDDLE_PACE
// Leaving starts gently and ends gently: a patient step, not a lurch.
const easeInOut = (t: number) => (1 - Math.cos(Math.PI * t)) / 2
const easeOut = (t: number) => 1 - (1 - t) ** 3
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// A timed camera move, stepped by the render loop. Unlike the focus lerp it runs on the clock,
// so the drift keeps pace with the CSS fade at any frame rate. The look point stays put.
const dolly = {
  active: false,
  start: 0,
  ms: 1,
  from: new THREE.Vector3(),
  to: new THREE.Vector3(),
  ease: easeInOut,
  done: () => {},
}

function runDolly(to: THREE.Vector3, ms: number, ease: (t: number) => number): Promise<void> {
  return new Promise((resolve) => {
    dolly.from.copy(camera.position)
    dolly.to.copy(to)
    dolly.start = performance.now()
    dolly.ms = ms
    dolly.ease = ease
    dolly.done = resolve
    dolly.active = true
    // The render loop normally ends the move. If frames stop (a hidden tab, a stalled GPU), end it
    // on the clock instead, so the room change, and anything waiting for it, always finishes.
    setTimeout(() => {
      if (!dolly.active || dolly.done !== resolve) return
      if (!isPresenting()) {
        camera.position.copy(dolly.to)
        camera.lookAt(controls.target)
      }
      dolly.active = false
      resolve()
    }, ms + 500)
  })
}

function stepDolly(now: number) {
  if (!dolly.active) return
  const t = Math.min((now - dolly.start) / dolly.ms, 1)
  // Entering VR mid-move hands the camera to the headset, so stop moving it.
  if (!isPresenting()) {
    camera.position.lerpVectors(dolly.from, dolly.to, dolly.ease(t))
    camera.lookAt(controls.target)
  }
  if (t >= 1 || isPresenting()) {
    dolly.active = false
    dolly.done()
  }
}

/** A point `metres` from `from` towards `look`, but never more than halfway, so it can't pass what it looks at. */
function stepToward(from: THREE.Vector3, look: THREE.Vector3, metres: number): THREE.Vector3 {
  const ahead = look.clone().sub(from)
  const step = Math.min(metres, ahead.length() / 2)
  return from.clone().addScaledVector(ahead.normalize(), step)
}

function setFade(on: boolean, ms: number) {
  fadeEl.style.setProperty('--room-fade-ms', `${ms}ms`)
  fadeEl.classList.toggle('on', on)
}

async function buildRoom(index: number): Promise<void> {
  const layout = roomLayouts[index]
  const groups = await Promise.all(layout.map((cfg) => createArtwork(cfg)))
  const content = new THREE.Group()
  content.name = `room-${ROOMS[index].number}`
  const frameColor = settings.currentTheme().frame
  groups.forEach((group, i) => {
    group.traverse((o) => {
      if (o.userData.frame) ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(frameColor)
      if (o.userData.glow) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(currentAccent)
    })
    content.add(createWash(layout[i]), group)
  })
  const sign = createRoomSign(ROOMS[index])
  content.add(sign)

  // Swap: drop the old room, then put the new one in.
  if (roomContent) {
    scene.remove(roomContent)
    disposeObject(roomContent)
  }
  artworkGroups.clear()
  groups.forEach((g, i) => artworkGroups.set(layout[i].id, g))
  hovered.clear()
  roomContent = content
  roomSign = sign
  scene.add(content)

  journey.dispose()
  journey = createJourneyField(scene, layout, currentAccent)
  journey.setMotion(moodMotion, true)
  journey.reveal(reveal.active ? reveal.t : 1)
  pushAccent(settings.currentTheme().accent)

  currentRoom = index
  walkAt = -1
  updateRoomBar()
  prefetchRoom(ROOMS[index + 1])
  prefetchRoom(ROOMS[index - 1])
}

// A room change owns the camera until it ends. A link, Back press or pick that arrives meanwhile
// waits here and runs when it ends; only the latest one is kept, so the hall ends where the
// visitor last asked (and the address bar matches what is on screen).
let afterTransition: (() => void) | null = null

/** Move to another room. With `workId`, arrive already looking at that work. */
async function goToRoom(index: number, workId?: string): Promise<void> {
  if (index < 0 || index >= ROOMS.length) return
  if (transitioning) {
    afterTransition = () => void goToRoom(index, workId)
    return
  }
  if (index === currentRoom) {
    if (workId) showWork(itemById.get(workId)!, true)
    return
  }
  transitioning = true
  infoCard.hide()
  plaque.hide()
  // A glide or walk still running would fight the drift.
  focus.active = false
  pull.active = false
  // In VR the headset is the camera, and reduced motion asks for none: both keep only the fade.
  const walk = !isPresenting() && !prefersReducedMotion()
  const pace = walkPace()
  setFade(true, pace.outMs)
  // Wait for the fade as well as the drift, so the swap is never seen even if frames stall.
  await Promise.all([
    wait(pace.outMs),
    walk ? runDolly(stepToward(camera.position, controls.target, pace.stepOut), pace.outMs, easeInOut) : null,
  ])
  await buildRoom(index)
  focus.active = false
  const item = workId ? itemById.get(workId) : undefined
  const group = item ? artworkGroups.get(item.id) : undefined
  if (item && group && !walk) {
    const v = viewFor(group, item)
    camera.position.copy(v.pos)
    controls.target.copy(v.look)
  } else {
    // Arrive a step inside the room; the drift below settles back to the home view.
    camera.position.copy(walk ? stepToward(homePos, homeLook, pace.stepIn) : homePos)
    controls.target.copy(homeLook)
  }
  if (item && group) {
    labelWork(item, group)
  } else {
    activeWorkId = null
    tools.setActiveItem(null)
    setHash(`room-${ROOMS[index].number}`)
  }
  controls.update()
  setFade(false, pace.inMs)
  if (walk) {
    await runDolly(homePos, pace.inMs, easeOut)
    // Settled in the room, now fly to the work. The label and hash were set on arrival.
    if (item && group) startFocus(group, item)
  }
  transitioning = false
  const next = afterTransition
  afterTransition = null
  next?.()
}

/** One room on (or back) from where the visitor is, or will be once a room change ends. */
function stepRoom(step: number) {
  if (transitioning) {
    afterTransition = () => stepRoom(step)
    return
  }
  void goToRoom(currentRoom + step)
}

/** Show a work's label and, with `fly`, glide the camera to it. Crosses rooms if it has to. */
function showWork(item: ArtworkConfig, fly = true) {
  // Mid-transition the camera belongs to the room change, so the pick waits for it to end.
  if (transitioning) {
    afterTransition = () => showWork(item, fly)
    return
  }
  const room = ROOMS.findIndex((r) => r.number === item.room)
  if (room !== currentRoom) {
    void goToRoom(room, item.id)
    return
  }
  const group = artworkGroups.get(item.id)
  if (!group) return
  if (fly) startFocus(group, item)
  labelWork(item, group)
}

/** Show a work's label and mark it as the current one, without moving the camera. */
function labelWork(item: ArtworkConfig, group: THREE.Group) {
  if (isPresenting()) {
    infoCard.show(item, readingSpot(group.position))
  } else {
    plaque.show(item, { index: indexById.get(item.id) ?? 0, total: items.length })
  }
  activeWorkId = item.id
  tools.setActiveItem(item.id)
  setHash(`work-${item.no}`)
}

function stepWork(step: number) {
  if (tour.active) endTour()
  const at = activeWorkId ? (indexById.get(activeWorkId) ?? -1) : -1
  const next = items[(at + step + items.length) % items.length]
  showWork(next, true)
}

/**
 * Walking the wall on a phone: each swipe glides to the next work in the room's walking order
 * (left wall, back wall, right wall), framed large with no label in the way. Tapping it opens the
 * label. Past the last work the walk carries on through the doorway into the next room; back past
 * the first, it steps back to the whole room, then into the previous room.
 */
let walkAt = -1
function walkWall(step: number) {
  if (transitioning) {
    afterTransition = () => walkWall(step)
    return
  }
  if (tour.active) endTour()
  const layout = roomLayouts[currentRoom]
  const at = activeWorkId ? layout.findIndex((w) => w.id === activeWorkId) : walkAt
  const next = at === -1 && step < 0 ? -2 : at + step
  if (next >= layout.length) {
    if (currentRoom < ROOMS.length - 1) void goToRoom(currentRoom + 1)
    return
  }
  if (next === -2) {
    if (currentRoom > 0) void goToRoom(currentRoom - 1)
    return
  }
  if (next < 0) {
    walkAt = -1
    if (activeWorkId) closeWork()
    glideTo(homePos, homeLook, WALK_MS)
    return
  }
  walkAt = next
  const item = layout[next]
  const group = artworkGroups.get(item.id)
  if (!group) return
  // With a label open, keep reading one work on; otherwise just the art, framed large.
  const label = activeWorkId !== null
  const v = viewFor(group, item, label)
  glideTo(clampToRoom(v.pos), v.look, WALK_MS)
  if (label) labelWork(item, group)
}
/** One step along the wall: long enough to read as walking, short enough to swipe on at once (ms). */
const WALK_MS = 950

function closeWork() {
  plaque.hide()
  infoCard.hide()
  activeWorkId = null
  tools.setActiveItem(null)
  setHash(`room-${ROOMS[currentRoom].number}`)
}

/** Glide back to where the room is seen whole: the same move END TOUR makes. */
function glideHome() {
  cameraGoal.copy(homePos)
  lookGoal.copy(homeLook)
  focus.pos.copy(homePos)
  focus.look.copy(homeLook)
  focus.active = true
  controls.autoRotate = false
}

/** Leave the work you are looking at: close its label and step back to the room view. */
function backToRoom() {
  if (tour.active) {
    endTour()
    return
  }
  closeWork()
  // In a headset the visitor's own head is the camera; never move it for them.
  if (!isPresenting()) glideHome()
}

function setHash(h: string) {
  history.replaceState(null, '', `#${h}`)
}

/** `#work-18` or `#room-3`, so a link can open the hall at one work or room. */
function readHash(): { room: number; workId?: string } {
  const h = location.hash.slice(1)
  const work = /^work-(\d+)$/.exec(h)
  if (work) {
    const it = items.find((i) => i.no === Number(work[1]))
    if (it) return { room: ROOMS.findIndex((r) => r.number === it.room), workId: it.id }
  }
  const room = /^room-(\d+)$/.exec(h)
  if (room) {
    const idx = ROOMS.findIndex((r) => r.number === Number(room[1]))
    if (idx !== -1) return { room: idx }
  }
  return { room: 0 }
}

// Room bar: the hall's wayfinding, top centre.
const roomBar = document.createElement('nav')
roomBar.id = 'room-bar'
roomBar.className = 'ui'
roomBar.setAttribute('aria-label', 'Rooms')
const roomPrev = document.createElement('button')
roomPrev.className = 'room-step'
roomPrev.setAttribute('aria-label', 'Previous room')
roomPrev.textContent = '‹'
const roomNext = document.createElement('button')
roomNext.className = 'room-step'
roomNext.setAttribute('aria-label', 'Next room')
roomNext.textContent = '›'
const roomInfo = document.createElement('div')
roomInfo.className = 'room-info'
const roomNum = document.createElement('div')
roomNum.className = 'room-num'
const roomName = document.createElement('div')
roomName.className = 'room-name'
const roomDots = document.createElement('div')
roomDots.className = 'room-dots'
const dotButtons = ROOMS.map((r, i) => {
  const d = document.createElement('button')
  d.className = 'room-dot'
  d.setAttribute('aria-label', roomLabel(r))
  d.title = `${roomLabel(r)} — ${r.works.length} work${r.works.length === 1 ? '' : 's'}`
  d.addEventListener('click', () => {
    if (tour.active) endTour()
    void goToRoom(i)
  })
  roomDots.appendChild(d)
  return d
})
roomInfo.append(roomNum, roomName, roomDots)
roomBar.append(roomPrev, roomInfo, roomNext)
document.body.appendChild(roomBar)
roomPrev.addEventListener('click', () => {
  if (tour.active) endTour()
  stepRoom(-1)
})
roomNext.addEventListener('click', () => {
  if (tour.active) endTour()
  stepRoom(1)
})

function updateRoomBar() {
  const r = ROOMS[currentRoom]
  roomNum.textContent = `Room ${r.number} of ${ROOMS.length}  ·  ${r.works.length} work${r.works.length === 1 ? '' : 's'}`
  roomName.textContent = r.name ?? `Room ${r.number}`
  roomPrev.disabled = currentRoom === 0
  roomNext.disabled = currentRoom === ROOMS.length - 1
  dotButtons.forEach((d, i) => d.classList.toggle('current', i === currentRoom))
}

// The tour walks the whole hall, starting in the room you are standing in.
function startTour() {
  tour.active = true
  tour.waiting = false
  tour.timer = 0
  tools.setTourActive(true)
  controls.autoRotate = false
  const first = items.findIndex((it) => it.room === ROOMS[currentRoom].number)
  tour.index = first === -1 ? 0 : first
  tourStep()
}

function tourStep() {
  if (tour.index >= items.length) {
    endTour()
    return
  }
  const item = items[tour.index]
  tour.index++
  showWork(item, true)
}

function endTour() {
  tour.active = false
  tour.waiting = false
  tools.setTourActive(false)
  closeWork()
  glideHome()
}

// The live view caps the pixel ratio at 1.75 to protect phone GPUs. On a 3x phone that made the
// saved photo only 58% of the screen's width, so the photo frame alone renders at the full ratio.
const PHOTO_MAX_RATIO = 3
const PHOTO_MAX_SIDE_PX = 4096

function takePhoto() {
  const liveRatio = renderer.getPixelRatio()
  const longSide = Math.max(window.innerWidth, window.innerHeight)
  const photoRatio = Math.max(liveRatio, Math.min(window.devicePixelRatio, PHOTO_MAX_RATIO, PHOTO_MAX_SIDE_PX / longSide))
  document.body.classList.add('photo-mode')
  let url: string
  // If the capture throws, the live view still goes back to its own ratio and shows its controls.
  try {
    if (photoRatio !== liveRatio) renderer.setPixelRatio(photoRatio)
    renderer.render(scene, camera)
    url = renderer.domElement.toDataURL('image/png')
  } finally {
    if (photoRatio !== liveRatio) renderer.setPixelRatio(liveRatio)
    document.body.classList.remove('photo-mode')
  }
  const a = document.createElement('a')
  a.href = url
  a.download = `first-light-${Date.now()}.png`
  a.click()
}

tools = createTools({
  title: `${EXHIBITION} — ${WORK_COUNT} works`,
  onPhoto: takePhoto,
  onTour: startTour,
  onStopTour: endTour,
  onFeel: () => {
    sound.start()
    tools.feelBtn.classList.remove('invite')
    moodModal.open()
  },
})
tools.renderList(items, null, (item) => {
  if (tour.active) endTour()
  if (item.type === 'artwork') showWork(item, true)
})

// Arrow keys with nothing focused: step between works when a label is open, between rooms otherwise.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  if (document.activeElement && document.activeElement !== document.body) return
  e.preventDefault()
  const step = e.key === 'ArrowRight' ? 1 : -1
  if (activeWorkId) stepWork(step)
  else stepRoom(step)
})

void openHall(readHash())

// #room-3 and #work-18 also work as live links after the page has loaded, so a pasted link,
// the browser's back button and a same-page link all move the hall. setHash writes with
// replaceState, which does not fire this event, so there is no loop.
window.addEventListener('hashchange', () => {
  const target = readHash()
  if (target.workId) {
    const item = itemById.get(target.workId)
    if (item) showWork(item, true)
    return
  }
  if (tour.active) endTour()
  void goToRoom(target.room)
})

;(window as unknown as Record<string, unknown>).__es = {
  glowOpacities: () => [...artworkGroups.values()].map((g) => (g.userData.glowMat as THREE.MeshBasicMaterial).opacity),
  artTextureProbe: (id: string) => {
    const group = artworkGroups.get(id)
    if (!group) return null
    let tex: THREE.CanvasTexture | null = null
    group.traverse((o) => {
      if (!tex && (o as THREE.Mesh).isMesh) {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial
        if (mat.map) tex = mat.map as THREE.CanvasTexture
      }
    })
    if (!tex) return null
    const cv = (tex as THREE.CanvasTexture).image as HTMLCanvasElement
    const c = document.createElement('canvas')
    c.width = cv.width; c.height = cv.height
    const cx = c.getContext('2d')!
    cx.drawImage(cv, 0, 0)
    const d = cx.getImageData(0, 0, c.width, c.height).data
    const rgb = (x: number, y: number) => { const i = (y * c.width + x) * 4; return [d[i], d[i + 1], d[i + 2]] }
    return { size: [cv.width, cv.height], top: rgb(256, 100), bottom: rgb(256, 500), center: rgb(256, 335) }
  },
  tourActive: () => tour.active,
  artScreenPos: (id: string) => {
    const group = artworkGroups.get(id)
    if (!group) return null
    const v = new THREE.Vector3()
    group.children.forEach((child) => {
      if (child.userData.frame) child.getWorldPosition(v)
    })
    v.project(camera)
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight }
  },
  groupCount: () => artworkGroups.size,
  pixelRatio: () => renderer.getPixelRatio(),
  entryState: () => ({ entered, pull: pull.active, focus: focus.active, dolly: dolly.active, transitioning, walkAt, poster: !!document.getElementById('poster') }),
  /** The opening's fit: the poster image's rect, and where the hero's image lands from the hand-off view. */
  heroFit: () => {
    const group = HERO_WORK_ID ? artworkGroups.get(HERO_WORK_ID) : undefined
    const item = HERO_WORK_ID ? itemById.get(HERO_WORK_ID) : undefined
    const art = document.querySelector('#poster .poster-art')
    if (!group || !item || !art) return null
    const rect = art.getBoundingClientRect()
    const v = viewForRect(group, item, rect)
    const cam = camera.clone()
    cam.position.copy(v.pos)
    cam.lookAt(v.look)
    cam.updateMatrixWorld()
    let mesh: THREE.Mesh | null = null
    group.traverse((o) => {
      const m = o as THREE.Mesh
      if (!mesh && m.isMesh && !o.userData.frame && (m.material as THREE.MeshStandardMaterial).map) mesh = m
    })
    if (!mesh) return null
    const box = new THREE.Box3().setFromObject(mesh)
    const xs: number[] = []
    const ys: number[] = []
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).project(cam)
      xs.push(((p.x + 1) / 2) * window.innerWidth)
      ys.push(((1 - p.y) / 2) * window.innerHeight)
    }
    const r = (n: number) => Math.round(n)
    return {
      poster: [r(rect.left), r(rect.top), r(rect.width), r(rect.height)],
      art: [r(Math.min(...xs)), r(Math.min(...ys)), r(Math.max(...xs) - Math.min(...xs)), r(Math.max(...ys) - Math.min(...ys))],
      itemH: item.type === 'artwork' ? item.height : null,
      meshH: +(box.max.y - box.min.y).toFixed(3),
    }
  },
  landingPresent: () => !!document.getElementById('landing'),
  moodOpen: () => moodModal.isOpen(),
  moodLine: () => moodLine.textContent,
  wisps: () => ({
    count: wisps.points.geometry.attributes.position.count,
    color: '#' + wisps.material.color.getHexString(),
    opacity: wisps.material.opacity,
  }),
  themeId: () => settings.currentTheme().id,
  soundStarted: () => sound.started(),
  cardProbe: () => {
    const mat = infoCard.mesh.material as THREE.MeshBasicMaterial
    const tex = mat.map as THREE.CanvasTexture | null
    const diag = {
      hasMap: !!mat.map,
      opacity: mat.opacity,
      uuid: infoCard.mesh.uuid,
      inScene: !!scene.getObjectById(infoCard.mesh.id),
      size: tex?.image ? (tex.image as HTMLCanvasElement).width : 0,
    }
    if (!tex) return diag
    const cv = tex.image as HTMLCanvasElement
    const c = document.createElement('canvas')
    c.width = cv.width
    c.height = cv.height
    const cx = c.getContext('2d')!
    cx.drawImage(cv, 0, 0)
    const d = cx.getImageData(96, 640, cv.width - 192, 200).data
    let bright = 0
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] + d[i + 1] + d[i + 2] > 380) bright++
    }
    return { ...diag, strip: [96, 640, cv.width - 192, 200], brightPixels: bright }
  },
  probe: () => {
    const out: unknown[] = []
    scene.traverse((o) => {
      if (o.userData.frame || o.userData.artwork || o.userData.glow) {
        const p = o.position
        out.push({ n: o.name || o.type, f: !!o.userData.frame, a: !!o.userData.artwork, g: !!o.userData.glow, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) })
      }
    })
    return out
  },
  pick: (x: number, y: number) => {
    pointer.x = (x / window.innerWidth) * 2 - 1
    pointer.y = -(y / window.innerHeight) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster
      .intersectObjects([...artworkGroups.values()], true)
      .filter((h) => h.object.userData.artwork)
      .slice(0, 3)
      .map((h) => ({ name: h.object.name, group: h.object.parent?.name ?? 'none', artwork: !!h.object.userData.artwork }))
    const any = raycaster
      .intersectObjects(scene.children, true)
      .slice(0, 3)
      .map((h) => ({ name: h.object.name || h.object.type, art: !!h.object.userData.artwork, z: h.point.z.toFixed(2) }))
    return { hits, any, cam: camera.position.toArray(), target: controls.target.toArray() }
  },
  journey: () => ({
    dust: {
      count: journey.dust.geometry.attributes.position.count,
      size: (journey.dust.material as THREE.PointsMaterial).size,
      opacity: (journey.dust.material as THREE.PointsMaterial).opacity,
    },
    ribbons: journey.ribbons.length,
    beacons: journey.beacons.length,
    accent: moodAccent ?? settings.currentTheme().accent,
    revealT: +reveal.t.toFixed(2),
    revealActive: reveal.active,
    exposure: +renderer.toneMappingExposure.toFixed(2),
  }),
}

renderer.xr.addEventListener('sessionstart', () => {
  controls.enabled = false
  tools.setPhotoDisabled(true)
})
renderer.xr.addEventListener('sessionend', () => {
  controls.enabled = true
  tools.setPhotoDisabled(false)
})

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.fov = lensFor(camera.aspect)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(adaptiveRes.ratio())
  renderer.setSize(window.innerWidth, window.innerHeight)
})

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  if (tour.active) endTour()
  else if (activeWorkId) backToRoom()
})

// Dev-only performance readout: open the dev server with ?perf. The import.meta.env.DEV
// check is replaced by `false` in production builds, so the module is never bundled.
let perf: import('./gallery/perf.ts').PerfOverlay | null = null
if (import.meta.env.DEV && new URLSearchParams(location.search).has('perf')) {
  void import('./gallery/perf.ts').then((m) => {
    perf = m.createPerfOverlay(renderer, scene, camera)
  })
}

// Phone frame-rate recorder: open the built site with ?fps (see src/gallery/fpsLog.ts).
let fpsLog: { tick: (now: number) => void } | null = null
{
  const params = new URLSearchParams(location.search)
  if (params.has('fps')) {
    void import('./gallery/fpsLog.ts').then((m) => {
      fpsLog = m.createFpsLog(
        {
          room: () => ROOMS[currentRoom]?.number ?? 0,
          viewing: () => activeWorkId !== null,
          busy: () => transitioning || focus.active || reveal.active || glide.active || pull.active || !entered,
        },
        params.get('ceiling') === 'lit' ? 'before (lit ceiling)'
          : params.get('walls') === 'lit' ? 'before (lit walls)'
          : params.get('undo') ? `undo ${params.get('undo')}`
          : 'after (fix)',
      )
    })
  }
}

const viewPos = new THREE.Vector3()
let elapsed = 0
renderer.setAnimationLoop(() => {
  perf?.begin()
  fpsLog?.tick(performance.now())
  adaptiveRes.tick(performance.now(), transitioning || focus.active || pull.active || dolly.active || !entered || isPresenting())
  timer.update()
  const delta = Math.min(timer.getDelta(), 0.1)
  elapsed += delta

  stepReveal(performance.now())
  stepPull(performance.now())
  if (glide.active) {
    wallBake?.update(false)
    renderer.render(scene, camera)
    perf?.end()
    return
  }

  wisps.update(delta)
  journey.update(delta, elapsed)

  const dwell = entered ? (performance.now() - enteredAt) / 1000 : 0
  const soundPhase =
    dwell < 6 ? 'silence'
    : dwell < 26 ? 'ambient_whisper'
    : dwell < 60 ? 'ambient_breath'
    : 'ambient_melody'
  sound.setPhase(soundPhase)

  if (!homeCaptured) {
    homePos.copy(camera.position)
    homeLook.copy(controls.target)
    homeCaptured = true
  }

  if ((renderer.xr as unknown as { isPresenting: boolean }).isPresenting) {
    hovered.clear()
    for (const controller of controllers) {
      controller.getWorldPosition(from)
      controller.getWorldDirection(direction).negate() // along the laser, as in the select handler
      raycaster.set(from, direction)
      const hit = raycaster
        .intersectObjects([...artworkGroups.values()], true)
        .find((h) => h.object.userData.artwork)
      if (hit) {
        const group = artworkGroupOf(hit.object)
        if (group) hovered.add(group)
      }
    }
  }

  updateGlows(artworkGroups.values(), hovered)

  stepDolly(performance.now())
  // A room change's drift owns the camera until it ends; a glide asked for meanwhile waits.
  if (focus.active && !dolly.active) {
    camera.position.lerp(focus.pos, 0.06)
    controls.target.lerp(focus.look, 0.06)
    // controls.update() is skipped during a glide, so turn here or the view snaps when it ends.
    if (!(renderer.xr as unknown as { isPresenting: boolean }).isPresenting) camera.lookAt(controls.target)
    if (camera.position.distanceTo(focus.pos) < 0.1) {
      focus.active = false
      if (!tour.active && autoRotateSetting) controls.autoRotate = true
    }
  }
  if (tour.active && !focus.active && !transitioning) {
    tour.waiting = true
    tour.timer += delta
    if (tour.timer > 3.2) {
      tour.waiting = false
      tour.timer = 0
      tourStep()
    }
  }

  // In a headset the visitor's own head is the camera, so only the desktop and phone view is held.
  const inXR = (renderer.xr as unknown as { isPresenting: boolean }).isPresenting
  const orbiting = controls.enabled && !focus.active && !dolly.active && !pull.active && !inXR
  // Undo last frame's pull-in before OrbitControls reads the camera, so it keeps the visitor's zoom.
  if (orbiting && orbit.pulledIn) {
    orbitDir.subVectors(camera.position, controls.target).normalize()
    camera.position.copy(controls.target).addScaledVector(orbitDir, orbit.radius)
  }
  if (controls.enabled && !focus.active && !dolly.active && !pull.active) controls.update()
  if (!inXR) {
    clampToRoom(controls.target)
    orbitDir.subVectors(camera.position, controls.target)
    const r = orbitDir.length()
    orbit.radius = r // the visitor's zoom (restored above), or where a glide has put the camera
    orbitDir.divideScalar(r || 1)
    const room = Math.max(roomExitDistance(controls.target, orbitDir), 0.4)
    // Soft clamp: unchanged until SOFT_WALL_M from the wall, then compressed smoothly toward it.
    const k = Math.min(SOFT_WALL_M, room * 0.5)
    const soft = r <= room - k ? r : room - k * Math.exp(-(r - (room - k)) / k)
    if (!orbiting || orbit.shown === 0 || (soft >= r - 1e-4 && orbit.shown >= r - 1e-4)) {
      // Free of the wall, or a glide or room change is moving the camera: use the distance as it is.
      orbit.shown = soft
    } else {
      // Near the wall, or easing back out after it: about a quarter second either way.
      orbit.shown += (soft - orbit.shown) * (1 - Math.exp(-delta * 5))
    }
    // Never further out than the visitor's own zoom, never past the wall.
    const shown = Math.min(orbit.shown, r, room)
    orbit.pulledIn = shown < r - 1e-4
    if (orbit.pulledIn) {
      camera.position.copy(controls.target).addScaledVector(orbitDir, shown)
      camera.lookAt(controls.target)
    }
  }
  if ((renderer.xr as unknown as { isPresenting: boolean }).isPresenting) {
    renderer.xr.getCamera().getWorldPosition(viewPos)
  } else {
    camera.getWorldPosition(viewPos)
  }
  infoCard.lookAt(viewPos)
  // Last, once the camera and the lights are final for this frame. The reveal fades a light in, so
  // the walls are lit live until it ends.
  wallBake?.update(!reveal.active)
  renderer.render(scene, camera)
  perf?.end()
})
