import { describe, expect, it } from 'vitest'
import { GALLERY, type ArtworkConfig } from '../src/gallery/artwork.ts'
import { ROOMS, layoutRoom, type Room } from '../src/gallery/hall.ts'

/** Mat and frame around each image, per side, in metres (MAT + FRAME in artwork.ts). */
const BORDER = 0.115

/** A room of `n` works, for sizes the catalog does not have today. */
const roomOf = (n: number, aspect: number): Room => ({
  number: 1,
  name: 'Test',
  works: Array.from({ length: n }, (_, i) => ({
    id: `t-${i}`, no: i + 1, title: `T${i}`, titleKo: null, student: 'S', completedBy: null, image: 'a', thumb: 'b', aspect,
  })),
})

const along = (c: ArtworkConfig) => (c.wall === 'back' ? c.x! : c.z!)

function checkHang(hang: ArtworkConfig[]) {
  for (const wall of ['left', 'back', 'right'] as const) {
    const half = (wall === 'back' ? GALLERY.W : GALLERY.D) / 2
    const row = hang.filter((c) => c.wall === wall).sort((a, b) => along(a) - along(b))
    row.forEach((c, i) => {
      const reach = c.width! / 2 + BORDER
      expect(Math.abs(along(c)) + reach, `${c.id} fits the ${wall} wall`).toBeLessThanOrEqual(half)
      expect(c.y! - c.height! / 2 - BORDER, `${c.id} is above the floor`).toBeGreaterThan(0)
      expect(c.y! + c.height! / 2 + BORDER, `${c.id} is below the ceiling`).toBeLessThan(GALLERY.H)
      if (i === 0) return
      const prev = row[i - 1]
      expect(along(c) - reach, `${prev.id} and ${c.id} do not overlap`).toBeGreaterThan(along(prev) + prev.width! / 2 + BORDER)
    })
  }
}

describe('layoutRoom', () => {
  it.each(ROOMS.map((r) => [r.number, r] as const))('hangs room %i: every work once, in order, with space', (_, room) => {
    const hang = layoutRoom(room)
    expect(hang.map((c) => c.id)).toEqual(room.works.map((w) => w.id))
    checkHang(hang)
  })

  it.each([[1, 1], [5, 1.6], [6, 0.7], [12, 1.5], [14, 1]])('hangs %i works of shape %f', (n, aspect) => {
    const hang = layoutRoom(roomOf(n, aspect))
    expect(hang).toHaveLength(n)
    checkHang(hang)
  })

  it('keeps each picture in its own proportions', () => {
    for (const room of ROOMS) {
      layoutRoom(room).forEach((c, i) => expect(c.width! / c.height!).toBeCloseTo(room.works[i].aspect, 5))
    }
  })
})
