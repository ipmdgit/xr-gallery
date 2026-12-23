import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

/**
 * index.html is filled in at build time from the data, so it can never go stale:
 *   %WORK_COUNT%   the number of works in src/data/first-light.json (it said "58 works" by hand once)
 *   %HERO_IMAGE%   the cover work's wall image, the first thing a visitor sees (`hero` in the data)
 *   %HERO_THUMB%   its 320 px thumb, for the soft glow behind it
 *   %HERO_W%, %HERO_H%  the image's size, so the page lays it out before it arrives
 */
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

function htmlValues() {
  const data = read('./src/data/first-light.json')
  const manifest = read('./public/artwork/manifest.json')
  const count = data.rooms.reduce((n, room) => n + room.works.length, 0)
  const hero = manifest.works.find((w) => w.no === data.hero)
  if (!hero) throw new Error(`hero work ${data.hero} has no prepared image (run npm run artwork)`)
  return {
    WORK_COUNT: String(count),
    HERO_IMAGE: hero.path,
    HERO_THUMB: hero.thumb.path,
    HERO_W: String(hero.width),
    HERO_H: String(hero.height),
  }
}

export default defineConfig({
  plugins: [
    {
      name: 'gallery-html',
      // Before Vite reads the page's URLs and inline styles, so they see the real paths.
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          const values = htmlValues()
          return html.replace(/%(WORK_COUNT|HERO_IMAGE|HERO_THUMB|HERO_W|HERO_H)%/g, (_, key) => values[key])
        },
      },
    },
  ],
})
