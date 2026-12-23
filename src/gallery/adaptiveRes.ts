/**
 * Adaptive resolution. A phone that cannot hold the frame rate renders fewer pixels instead of
 * dropping frames: the gallery's cost is almost all pixel shading, so the pixel ratio is the one
 * knob that moves the frame rate on every phone. Every couple of seconds of steady viewing, if the
 * median frame rate is under LOW_FPS the ratio steps down; after a longer spell above HIGH_FPS it
 * steps back up, never above the cap. Camera moves (room changes, glides) are not judged, and the
 * ratio never goes below FLOOR, where the art would start to look soft.
 *
 * `?dpr=fixed` turns it off, for measuring.
 */
const LOW_FPS = 50
const HIGH_FPS = 58
const STEP = 0.25
const FLOOR = 1
const JUDGE_MS = 2000
const RAISE_AFTER_MS = 6000

export interface AdaptiveRes {
  /** Call once per frame. `busy` is true while the app is moving the camera. */
  tick(now: number, busy: boolean): void
  /** The ratio to use now: after a resize, set this one, not the cap. */
  ratio(): number
}

export function createAdaptiveRes(setRatio: (r: number) => void, cap: () => number): AdaptiveRes {
  const fixed = new URLSearchParams(location.search).get('dpr') === 'fixed'
  let current = cap()
  let last = 0
  let windowStart = 0
  let goodSince = 0
  const frames: number[] = []

  const median = () => {
    const s = [...frames].sort((a, b) => a - b)
    return s[Math.floor(s.length / 2)]
  }

  return {
    ratio: () => Math.min(current, cap()),
    tick(now, busy) {
      const dt = last ? now - last : 0
      last = now
      if (fixed || busy || !dt || dt > 250) {
        frames.length = 0
        windowStart = now
        return
      }
      frames.push(dt)
      if (now - windowStart < JUDGE_MS || frames.length < 20) return
      const fps = 1000 / median()
      frames.length = 0
      windowStart = now
      if (fps < LOW_FPS && current > FLOOR) {
        current = Math.max(FLOOR, current - STEP)
        goodSince = 0
        setRatio(current)
      } else if (fps >= HIGH_FPS && current < cap()) {
        if (!goodSince) goodSince = now
        if (now - goodSince >= RAISE_AFTER_MS) {
          current = Math.min(cap(), current + STEP)
          goodSince = 0
          setRatio(current)
        }
      } else {
        goodSince = 0
      }
    },
  }
}
