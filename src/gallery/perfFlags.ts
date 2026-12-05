/**
 * Measurement switches for the Week 9 frame-rate check. Read once from the address:
 *
 *   ?undo=ceiling            hide the ceiling #23 added
 *   ?undo=particles          draw the dust, walkway ribbons and wisps as they were before #23
 *                            (smaller, no soft sprite)
 *   ?undo=ceiling,particles  both
 *
 * With no `undo` in the address nothing changes, so visitors never see a difference.
 */
export const undo: ReadonlySet<string> = new Set(
  (new URLSearchParams(location.search).get('undo') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)

/** Particle settings before #23 (`c154dda`), used when `?undo=particles`. */
export const OLD_PARTICLES = undo.has('particles')
