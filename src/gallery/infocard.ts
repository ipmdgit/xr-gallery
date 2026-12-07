import * as THREE from 'three'
import type { GalleryItem } from './artwork.ts'

const W = 2048
/** Canvas height the plane's base size (CARD_WIDTH × CARD_WIDTH / 2) was drawn for. */
const BASE_H = 1024
const PAD = 72
/** Longest line before wrapping. Narrower than the full canvas, so a long title wraps into a
 *  compact block instead of a wide band across the painting. */
const TEXT_W = 1700

/** Width of the card in the room, in metres. */
export const CARD_WIDTH = 2.9

// This card is the label in VR only, where it is read through a phone viewer or a headset, so the
// lettering is large and every line wraps: nothing is cut off, however long the title.
const TITLE = { font: '700 150px system-ui, sans-serif', line: 172 }
const ARTIST = { font: '500 88px system-ui, sans-serif', line: 110 }
const BODY = { font: '400 76px system-ui, sans-serif', line: 96 }
const REFLECTION = { font: 'italic 400 68px Georgia, serif', line: 86 }

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawCard(config: GalleryItem, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!

  // Wrap first, so the canvas can be exactly as wide and as tall as the text needs: no empty
  // space, and as little of the painting behind it covered as possible.
  let widest = 0
  const wrap = (style: { font: string }, text: string) => {
    ctx.font = style.font
    const lines = text ? wrapText(ctx, text, TEXT_W) : []
    for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width)
    return lines
  }
  const title = wrap(TITLE, config.title.toUpperCase())
  const artist = wrap(ARTIST, config.artist)
  const body = wrap(BODY, config.description)
  const reflection = config.reflection ? wrap(REFLECTION, `"${config.reflection}"`) : []

  const RULE_GAP = 56 // the accent rule above the reflection, and the space around it
  const height =
    PAD +
    title.length * TITLE.line +
    (artist.length ? 16 + artist.length * ARTIST.line : 0) +
    (body.length ? 24 + body.length * BODY.line : 0) +
    (reflection.length ? RULE_GAP + reflection.length * REFLECTION.line : 0) +
    PAD * 0.75
  canvas.width = Math.min(W, Math.ceil(widest + PAD * 2))
  canvas.height = Math.ceil(height)

  ctx.fillStyle = 'rgba(16, 16, 22, 0.94)'
  ctx.beginPath()
  ctx.roundRect(0, 0, canvas.width, canvas.height, 48)
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.globalAlpha = 1

  // y is the top of the next line; each line's baseline sits about 80% of the way down it.
  let y = PAD
  const draw = (style: { font: string; line: number }, lines: string[], colour: string) => {
    ctx.font = style.font
    ctx.fillStyle = colour
    for (const line of lines) {
      ctx.fillText(line, PAD, y + style.line * 0.8)
      y += style.line
    }
  }
  draw(TITLE, title, '#ffffff')
  if (artist.length) y += 16
  draw(ARTIST, artist, '#9a97a5')
  if (body.length) y += 24
  draw(BODY, body, '#d8d6de')
  if (reflection.length) {
    y += RULE_GAP / 2
    ctx.globalAlpha = 0.25
    ctx.fillStyle = accent
    ctx.fillRect(PAD, y - 2, 90, 4)
    ctx.globalAlpha = 1
    y += RULE_GAP / 2
    draw(REFLECTION, reflection, accent)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = true
  texture.anisotropy = 8
  return texture
}

export function createInfoCard(): {
  show: (config: GalleryItem, position: THREE.Vector3) => void
  hide: () => void
  lookAt: (target: THREE.Vector3) => void
  setAccent: (accent: string) => void
  mesh: THREE.Mesh
} {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthTest: true,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_WIDTH, CARD_WIDTH / 2), material)

  let current: THREE.CanvasTexture | null = null
  let target = new THREE.Vector3()
  let visible = false
  let accent = '#a5b4ff'

  function fade(delta: number) {
    const next = Math.min(1, Math.max(0, material.opacity + delta))
    material.opacity = next
  }

  return {
    mesh,
    show(config, position) {
      if (current) current.dispose()
      current = drawCard(config, accent)
      // The canvas fits its text; scale the plane to match so nothing stretches.
      const image = current.image as HTMLCanvasElement
      mesh.scale.set(image.width / W, image.height / BASE_H, 1)
      material.map = current
      material.needsUpdate = true
      target.copy(position)
      visible = true
    },
    setAccent(next: string) {
      accent = next
    },
    hide() {
      visible = false
    },
    lookAt(lookTarget) {
      if (visible && material.opacity > 0) {
        mesh.position.lerp(target, 0.12)
        mesh.lookAt(lookTarget)
      }
      fade(visible ? 0.25 : -0.25)
    },
  }
}