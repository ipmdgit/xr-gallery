/**
 * The first frame is the cover work, plain HTML (see index.html). The hall's start-up (three.js,
 * WebGL, the first room) keeps the main thread busy for a while, and a browser will not paint the
 * page until it is free, so the hall loads only once the cover work is decoded and on screen.
 * The image is preloaded, so this waits a fraction of a second on a phone; never more than
 * POSTER_WAIT_MS, in case the image is slow.
 */
const POSTER_WAIT_MS = 1500

const art = document.querySelector<HTMLImageElement>('#poster .poster-art')
const decoded = art ? art.decode().catch(() => undefined) : Promise.resolve()
await Promise.race([decoded, new Promise((r) => setTimeout(r, POSTER_WAIT_MS))])
// Two frames: the first paints the poster, the second shows it has reached the screen.
await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
await import('./main.ts')
