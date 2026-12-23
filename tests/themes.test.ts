import { describe, expect, it } from 'vitest'
import { MOODS, MOOD_MOTION, moodById } from '../src/gallery/mood.ts'
import { THEMES } from '../src/gallery/themes.ts'

describe('themes and moods', () => {
  it('gives each theme its own id and valid colours', () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
    for (const t of THEMES) {
      for (const key of ['background', 'fog', 'wall', 'floor', 'frame', 'sky', 'ground', 'light', 'accent'] as const) {
        expect(t[key], `${t.id}.${key}`).toMatch(/^#[0-9a-f]{6}$/)
      }
    }
  })

  it('points every mood at a theme and a motion that exist', () => {
    for (const m of MOODS) {
      expect(THEMES.some((t) => t.id === m.themeId), m.id).toBe(true)
      expect(MOOD_MOTION[m.robotM], m.id).toBeDefined()
      expect(moodById(m.id)).toBe(m)
    }
    expect(moodById(null)).toBeUndefined()
  })

  it('keeps the Robot M colours from the README', () => {
    expect(Object.fromEntries(MOODS.map((m) => [m.robotM, m.accent]))).toEqual({
      warm: '#f5b942', sad: '#5aa9e6', calm: '#9b7bd4', dynamic: '#ff5a3c',
    })
  })
})
