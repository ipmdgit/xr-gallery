import * as THREE from 'three'
import data from '../data/first-light.json'
import { GALLERY, type ArtworkConfig } from './artwork.ts'
import { preparedThumbUrl } from './textureCache.ts'

/**
 * The First Light exhibition hall: the works and rooms in src/data/first-light.json.
 * One room is built at a time, so a phone only ever holds one room's textures.
 */

export interface Work {
  id: string
  no: number
  title: string
  titleKo: string | null
  student: string
  completedBy: string | null
  /** Shown exactly as the participant made it, with no AI completion (#101). */
  original?: boolean
  image: string
  thumb: string
  aspect: number
}

export interface Room {
  number: number
  name: string | null
  works: Work[]
}

export const EXHIBITION = data.exhibition
export const ROOMS: Room[] = data.rooms as Room[]
export const WORK_COUNT = ROOMS.reduce((n, r) => n + r.works.length, 0)
/** The cover work: index.html shows it before the hall loads, and the hall opens around it. */
export const HERO_WORK_ID: string | null =
  ROOMS.flatMap((r) => r.works).find((w) => w.no === (data as { hero?: number }).hero)?.id ?? null

export function roomLabel(room: Room): string {
  return room.name ? `Room ${room.number} · ${room.name}` : `Room ${room.number}`
}

export function roomIndexOfWork(id: string): number {
  return ROOMS.findIndex((r) => r.works.some((w) => w.id === id))
}

// Usable wall spans, leaving the corners and the open front clear.
const BACK_SPAN = 16 // x from -8 to 8
const SIDE_FRONT = 3.4 // z where the side walls' hang starts, near the entrance
const SIDE_BACK = -5.2 // z where it ends, near the back corners

function hangHeight(n: number): number {
  if (n === 1) return 2.7
  if (n <= 4) return 2.1
  return 1.75
}

/** How many works go on [left, back, right]. Side walls carry equal counts so the room reads symmetric. */
function splitWalls(n: number): [number, number, number] {
  if (n <= 5) return [0, n, 0]
  const side = Math.floor(n * 0.3)
  return [side, n - 2 * side, side]
}

/** Centres along a wall of `span` metres for pieces of the given widths, plus a scale if they do not fit. */
function spread(widths: number[], span: number): { centers: number[]; scale: number } {
  const k = widths.length
  let scale = 1
  let sum = widths.reduce((a, b) => a + b, 0)
  const minGap = 0.45
  if (sum + minGap * (k + 1) > span) {
    scale = (span - minGap * (k + 1)) / sum
    sum *= scale
  }
  const gap = Math.min(1.5, (span - sum) / (k + 1))
  const total = sum + gap * (k - 1)
  let at = -total / 2
  const centers: number[] = []
  for (const w of widths) {
    centers.push(at + (w * scale) / 2)
    at += w * scale + gap
  }
  return { centers, scale }
}

/** Placement for each work in a room, in walking order: left wall front-to-back, back wall, right wall back-to-front. */
export function layoutRoom(room: Room): ArtworkConfig[] {
  const n = room.works.length
  const baseH = hangHeight(n)
  const [nl, nb] = splitWalls(n)
  const left = room.works.slice(0, nl)
  const back = room.works.slice(nl, nl + nb)
  const right = room.works.slice(nl + nb)
  const label = roomLabel(room)
  const out: ArtworkConfig[] = []

  const sideSpan = SIDE_FRONT - SIDE_BACK
  const sideMid = (SIDE_FRONT + SIDE_BACK) / 2

  function push(w: Work, wall: 'left' | 'back' | 'right', along: number, scale: number) {
    const height = baseH * scale
    const width = height * w.aspect
    out.push({
      id: w.id,
      type: 'artwork',
      title: w.title,
      titleKo: w.titleKo,
      artist: w.student,
      student: w.student,
      completedBy: w.completedBy,
      original: w.original === true,
      description: w.original
        ? `Original work by ${w.student}`
        : w.completedBy
          ? `Completed by ${w.completedBy}`
          : '',
      no: w.no,
      image: w.image,
      thumb: w.thumb,
      room: room.number,
      roomLabel: label,
      wall,
      width,
      height,
      y: Math.max(1.75, 0.75 + height / 2),
      ...(wall === 'back' ? { x: along } : { z: along }),
    })
  }

  // Wide works shrink to fit their wall, but a wall's works all share one scale.
  const layoutWall = (works: Work[], span: number) =>
    spread(works.map((w) => baseH * w.aspect), span)

  const l = layoutWall(left, sideSpan)
  // Left wall runs from the entrance (high z) toward the back (low z).
  left.forEach((w, i) => push(w, 'left', sideMid - l.centers[i], l.scale))
  const b = layoutWall(back, BACK_SPAN)
  back.forEach((w, i) => push(w, 'back', b.centers[i], b.scale))
  const r = layoutWall(right, sideSpan)
  // Right wall runs from the back toward the entrance.
  right.forEach((w, i) => push(w, 'right', sideMid + r.centers[i], r.scale))
  return out
}

// Baselines on the 320 px sign canvas. The top line sits low enough to clear the panel's top
// hairline, and the name high enough that its descenders clear the bottom one.
const SIGN_TOP_Y = 116
const SIGN_NAME_Y = 221
// A classic gallery serif, the kind printed on museum title walls. Only fonts already on the
// visitor's device: a web font would cost a download, and the canvas could draw before it arrived.
// Palatino Linotype / Book Antiqua ship with Windows, Palatino with macOS and iOS, URW Palladio
// with most Linux; Georgia is the fallback everywhere else.
const SIGN_SERIF = "'Palatino Linotype', 'Book Antiqua', Palatino, 'URW Palladio L', Georgia, serif"
const SIGN_TOP_FONT = `700 56px ${SIGN_SERIF}`
const SIGN_NAME_FONT = `italic 700 124px ${SIGN_SERIF}`

/** Wall lettering above the back wall: "ROOM 3" over the room's name. */
export function createRoomSign(room: Room): THREE.Mesh {
  const cw = 2048
  const ch = 320
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (room.name) {
    ctx.font = SIGN_TOP_FONT
    ctx.letterSpacing = '22px'
    ctx.fillText(`${EXHIBITION.toUpperCase()}  ·  ROOM ${room.number}`, cw / 2, SIGN_TOP_Y)
    ctx.font = SIGN_NAME_FONT
    ctx.letterSpacing = '2px'
    ctx.fillText(room.name, cw / 2, SIGN_NAME_Y)
  } else {
    ctx.font = SIGN_TOP_FONT
    ctx.letterSpacing = '22px'
    ctx.fillText(EXHIBITION.toUpperCase(), cw / 2, SIGN_TOP_Y)
    ctx.font = SIGN_NAME_FONT
    ctx.letterSpacing = '2px'
    ctx.fillText(`Room ${room.number}`, cw / 2, SIGN_NAME_Y)
  }
  // Widest line, measured while its font and spacing are still set, so the panel fits the name.
  const textPx = Math.max(...measureSignLines(ctx, room))
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const width = 8.4
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * ch) / cw),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false }),
  )
  // Just proud of the panel's face, which stands 4 cm off the wall.
  mesh.position.set(0, 4.15, -GALLERY.D / 2 + 0.045)
  mesh.name = 'room-sign'

  // The title panel: a shallow board behind the lettering, like a title wall in a museum, so the
  // words sit on something instead of floating on the wall. Lit like the walls (no light of its
  // own) and kept dark, so it never competes with the art below. It spans from just under the
  // picture rail (4.625 m) to under the room name; its width follows the text.
  const panelW = THREE.MathUtils.clamp((textPx / cw) * width + 0.9, 4, 8.6)
  const panelTop = 4.58
  const panelBottom = 3.5
  const panelH = panelTop - panelBottom
  const panelY = (panelTop + panelBottom) / 2 - mesh.position.y
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(panelW, panelH, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.18 }),
  )
  panel.position.set(0, panelY, -0.0225)
  panel.userData.signPanel = true
  mesh.add(panel)

  // A hairline of the mood colour along the top and bottom edges.
  for (const edge of [1, -1]) {
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(panelW - 0.36, 0.014),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.85 }),
    )
    line.position.set(0, panelY + edge * (panelH / 2 - 0.08), -0.004)
    line.userData.signAccent = true
    mesh.add(line)
  }
  return mesh
}

function measureSignLines(ctx: CanvasRenderingContext2D, room: Room): number[] {
  ctx.font = SIGN_TOP_FONT
  ctx.letterSpacing = '22px'
  const top = ctx.measureText(room.name ? `${EXHIBITION.toUpperCase()}  ·  ROOM ${room.number}` : EXHIBITION.toUpperCase()).width
  ctx.font = SIGN_NAME_FONT
  ctx.letterSpacing = '2px'
  const name = ctx.measureText(room.name ?? `Room ${room.number}`).width
  return [top, name]
}

const WHITE = new THREE.Color(0xffffff)
const tmpAccent = new THREE.Color()

/**
 * Follow the mood: lettering in a pale tint of the accent, hairlines in the accent itself, and the
 * panel in the theme's wall colour, nudged toward the accent and darker than the wall, so the lettering stands out and it reads as
 * a board on the wall in every theme instead of a fixed grey patch.
 */
export function tintRoomSign(sign: THREE.Mesh, accent: string, wall: THREE.Color): void {
  tmpAccent.set(accent)
  ;(sign.material as THREE.MeshBasicMaterial).color.copy(tmpAccent).lerp(WHITE, 0.45)
  sign.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial | undefined
    if (!mat) return
    if (o.userData.signAccent) mat.color.copy(tmpAccent)
    if (o.userData.signPanel) mat.color.copy(wall).lerp(tmpAccent, 0.06).multiplyScalar(0.55)
  })
}

let washTexture: THREE.CanvasTexture | null = null

function getWashTexture(): THREE.CanvasTexture {
  if (washTexture) return washTexture
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  // A soft-edged rectangle, not a disc, so the light takes the shape of the frame it falls on:
  // full in the middle, easing to nothing over the outer part of each side.
  const img = ctx.createImageData(size, size)
  const ease = (u: number) => {
    const e = Math.min(u, 1 - u) / 0.5 // 0 at the edge, 1 at the centre
    const t = Math.min(e / 0.62, 1)
    return t * t * (3 - 2 * t)
  }
  for (let y = 0; y < size; y++) {
    const ay = ease((y + 0.5) / size)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
      img.data[i + 3] = Math.round(255 * ay * ease((x + 0.5) / size))
    }
  }
  ctx.putImageData(img, 0, 0)
  washTexture = new THREE.CanvasTexture(canvas)
  washTexture.userData.shared = true
  return washTexture
}

/**
 * A soft pool of picture light on the wall behind each work. Real spotlights per work would
 * cost a light each; an additive gradient reads the same and costs one draw. It is a rectangle
 * sized from the work, so a tall work gets a tall pool and a wide one a wide pool.
 */
export function createWash(config: ArtworkConfig): THREE.Mesh {
  const w = (config.width ?? 1.2) + 0.3 + 1.0
  const h = (config.height ?? 1.5) + 0.3 + 1.0
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: getWashTexture(),
      color: 0xfff0d8,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  mesh.name = 'wash'
  const { W, D } = GALLERY
  const y = (config.y ?? 1.85) + 0.15
  switch (config.wall ?? 'back') {
    case 'left':
      mesh.position.set(-W / 2 + 0.015, y, config.z ?? 0)
      mesh.rotation.y = Math.PI / 2
      break
    case 'right':
      mesh.position.set(W / 2 - 0.015, y, config.z ?? 0)
      mesh.rotation.y = -Math.PI / 2
      break
    default:
      mesh.position.set(config.x ?? 0, y, -D / 2 + 0.015)
  }
  return mesh
}

/**
 * Start the browser fetching a room's thumbnails so stepping into it is instant. It asks for the
 * thumb the texture cache asks for, not the full image: the cache upgrades a piece to its full
 * texture only when it is in view, and prefetching full images would spend that budget twice —
 * a neighbouring room is 14 works, around 5 MB on a phone.
 */
export function prefetchRoom(room: Room | undefined): void {
  if (!room) return
  for (const w of room.works) {
    const img = new Image()
    img.decoding = 'async'
    img.src = preparedThumbUrl(w.no)
  }
}
