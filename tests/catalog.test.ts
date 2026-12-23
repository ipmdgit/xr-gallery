import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ROOMS, WORK_COUNT, roomIndexOfWork } from '../src/gallery/hall.ts'

const works = ROOMS.flatMap((r) => r.works)
const inPublic = (path: string) => existsSync(fileURLToPath(new URL(`../public/${path}`, import.meta.url)))

describe('first-light.json', () => {
  it('numbers the rooms 1, 2, 3… with at least one work in each', () => {
    expect(ROOMS.map((r) => r.number)).toEqual(ROOMS.map((_, i) => i + 1))
    for (const r of ROOMS) expect(r.works.length, `room ${r.number}`).toBeGreaterThan(0)
  })

  it('uses each work number and id once', () => {
    expect(new Set(works.map((w) => w.no)).size).toBe(works.length)
    expect(new Set(works.map((w) => w.id)).size).toBe(works.length)
  })

  it('gives every work a title, a student and a usable shape', () => {
    for (const w of works) {
      expect(w.title.trim(), `work ${w.no}`).not.toBe('')
      expect(w.student.trim(), `work ${w.no}`).not.toBe('')
      expect(w.aspect, `work ${w.no}`).toBeGreaterThan(0)
    }
  })

  it('has all four picture files for every work', () => {
    const files = works.flatMap((w) => {
      const no = String(w.no).padStart(3, '0')
      return [w.image, w.thumb, `artwork/${no}.webp`, `artwork/${no}-thumb.webp`]
    })
    expect(files.filter((f) => !inPublic(f))).toEqual([])
  })

  it('counts and finds works by room', () => {
    expect(WORK_COUNT).toBe(works.length)
    ROOMS.forEach((r, i) => r.works.forEach((w) => expect(roomIndexOfWork(w.id)).toBe(i)))
    expect(roomIndexOfWork('no-such-work')).toBe(-1)
  })
})
