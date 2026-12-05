/**
 * npm run pass: the scripted Chrome pass of the live gallery, for launch week.
 *
 * Opens the gallery in Chromium at desktop (1440x900) and phone (390x844, touch) size and checks,
 * against src/data/first-light.json (so a stale catalog on the live site fails the pass):
 *   room links   #room-N shows room N with its catalog name
 *   work links   #work-N opens the label with the catalog title
 *   Esc          closes the label and returns the link to #room-N
 *   arrow keys   → and ← step rooms; with a label open they step works
 *   tap          tapping a work on the wall opens its label
 *   LIST         opens with every work, a row opens that work, Esc closes the panel
 *   TOUR         starts the tour and opens a label; TOUR again ends it
 * plus no console errors and no failed requests. Every line is written to a dated log.
 *
 *   npm run pass                         the live site (https://ipmdgit.github.io/xr-gallery/)
 *   npm run pass -- --url <address>      any running or deployed gallery
 *   npm run pass -- --log <file>         where to write the log (default docs/launch-week/pass-<date>.txt)
 *
 * Exits 1 if any check fails. First run on a machine: npx playwright install chromium
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const url = opt('url', 'https://ipmdgit.github.io/xr-gallery/')
const stamp = new Date().toISOString()
const log = opt('log', `docs/launch-week/pass-${stamp.slice(0, 10)}.txt`)

const catalog = JSON.parse(readFileSync(new URL('../src/data/first-light.json', import.meta.url), 'utf8'))
const rooms = catalog.rooms
const works = rooms.flatMap((r) => r.works.map((w) => ({ ...w, room: r.number })))
const roomName = (r) => r.name ?? `Room ${r.number}`

const lines = []
let failures = 0
const say = (s) => {
  lines.push(s)
  console.log(s)
}
const check = (size, name, ok, detail = '') => {
  if (!ok) failures++
  say(`  ${ok ? 'PASS' : 'FAIL'}  ${size.padEnd(7)}  ${name}${detail ? `  (${detail})` : ''}`)
}

const SIZES = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
]

async function pass(browser, size) {
  const page = await browser.newPage(size)
  const errors = []
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`console error: ${m.text()}`))
  page.on('requestfailed', (r) => errors.push(`failed request: ${r.url()} (${r.failure()?.errorText})`))
  page.on('response', (r) => r.status() >= 400 && errors.push(`failed request: ${r.url()} (HTTP ${r.status()})`))
  await page.addInitScript(() => localStorage.setItem('echosphere:visited', '1'))

  const s = size.name
  const ok = (fn, arg, ms = 15000) =>
    page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }).then(
      () => true,
      () => false,
    )
  const state = () =>
    page.evaluate(() => ({
      hash: location.hash,
      room: document.querySelector('.room-name')?.textContent ?? '',
      open: document.getElementById('plaque')?.classList.contains('open') ?? false,
      title: document.querySelector('.plaque-title')?.textContent ?? '',
    }))
  const roomShown = (r) =>
    ok((name) => document.querySelector('.room-name')?.textContent === name && !document.getElementById('room-fade')?.classList.contains('on'), roomName(r))
  const labelShows = (title) =>
    ok((t) => document.getElementById('plaque')?.classList.contains('open') && document.querySelector('.plaque-title')?.textContent === t, title)
  const settle = () => page.waitForTimeout(2500)

  await page.goto(`${url}#room-1`)
  check(s, 'gallery loads', await ok(() => window.__es && window.__es.groupCount() > 0, null, 90000))
  await page.waitForTimeout(8000) // the opening reveal moves the camera

  // Room links, every room, against the catalog names.
  for (const r of rooms) {
    await page.evaluate((n) => (location.hash = `#room-${n}`), r.number)
    check(s, `room link #room-${r.number} shows "${roomName(r)}"`, await roomShown(r), (await state()).room)
  }

  // Work links: the three Week 9 catalog changes plus the first and last works.
  const linked = ['work-023', 'work-085', 'work-001', works[works.length - 1].id].map((id) => works.find((w) => w.id === id))
  for (const w of linked) {
    await page.evaluate((n) => (location.hash = `#work-${n}`), w.no)
    check(s, `work link #work-${w.no} opens "${w.title}"`, await labelShows(w.title), (await state()).title)
  }

  // Esc closes the label and the link goes back to the room.
  await settle()
  await page.keyboard.press('Escape')
  const last = works[works.length - 1]
  check(s, 'Esc closes the label', await ok(() => !document.getElementById('plaque')?.classList.contains('open')))
  check(s, `Esc returns the link to #room-${last.room}`, await ok((h) => location.hash === h, `#room-${last.room}`))

  // Arrow keys with nothing focused: rooms, then works with a label open.
  await page.evaluate((n) => (location.hash = `#room-${n}`), 4)
  await roomShown(rooms[3])
  await settle()
  await page.evaluate(() => document.activeElement?.blur?.())
  await page.keyboard.press('ArrowRight')
  check(s, '→ steps to Room 5', await roomShown(rooms[4]), (await state()).room)
  await settle()
  await page.keyboard.press('ArrowLeft')
  check(s, '← steps back to Room 4', await roomShown(rooms[3]), (await state()).room)
  await settle()
  const r4 = works.filter((w) => w.room === 4)
  await page.evaluate((n) => (location.hash = `#work-${n}`), r4[0].no)
  await labelShows(r4[0].title)
  await settle()
  await page.evaluate(() => document.activeElement?.blur?.())
  await page.keyboard.press('ArrowRight')
  check(s, `→ with a label open steps to "${r4[1].title}"`, await labelShows(r4[1].title), (await state()).title)
  await page.keyboard.press('Escape')
  await settle()

  // Tap a work on the wall.
  await page.evaluate(() => window.scrollTo(0, 0))
  await settle()
  const target = r4[r4.length - 1]
  // Wait for the glide back from the label to finish: tap only once the work holds still on screen.
  let pos = null
  for (let i = 0; i < 40; i++) {
    const next = await page.evaluate((id) => window.__es.artScreenPos(id), target.id)
    if (pos && next && Math.hypot(next.x - pos.x, next.y - pos.y) < 1) break
    pos = next
    await page.waitForTimeout(300)
  }
  if (pos) {
    if (size.hasTouch) await page.touchscreen.tap(pos.x, pos.y)
    else await page.mouse.click(pos.x, pos.y)
  }
  check(s, `tap on the wall opens "${target.title}"`, !!pos && (await labelShows(target.title)), (await state()).title)
  await page.keyboard.press('Escape')
  await settle()

  // LIST: every work listed, a row opens its work, Esc closes the panel.
  await page.getByRole('button', { name: 'LIST', exact: true }).click()
  check(s, 'LIST opens', await ok(() => !document.getElementById('list-panel')?.classList.contains('hidden')))
  const listed = await page.$$eval('.list-item .list-title', (els) => els.map((e) => e.textContent ?? ''))
  check(s, `LIST shows all ${works.length} works`, listed.length === works.length, `${listed.length} rows`)
  const pick = works.find((w) => w.id === 'work-085')
  check(s, `LIST has "${pick.title}"`, listed.some((t) => t.includes(pick.title)))
  await page.locator('.list-item', { hasText: pick.title }).first().click()
  check(s, `LIST row opens "${pick.title}"`, await labelShows(pick.title), (await state()).title)
  if (!(await page.evaluate(() => document.getElementById('list-panel')?.classList.contains('hidden')))) {
    await page.getByRole('button', { name: 'LIST', exact: true }).focus()
    await page.keyboard.press('Escape')
  }
  check(s, 'LIST closes', await ok(() => document.getElementById('list-panel')?.classList.contains('hidden')))
  await page.keyboard.press('Escape')
  await settle()

  // TOUR: starts, opens a label, ends.
  await page.getByRole('button', { name: 'TOUR', exact: true }).click()
  check(s, 'TOUR starts', await ok(() => window.__es.tourActive()))
  check(s, 'TOUR opens a label', await ok(() => document.getElementById('plaque')?.classList.contains('open'), null, 20000))
  await page.getByRole('button', { name: 'END TOUR', exact: true }).click()
  check(s, 'END TOUR ends it', await ok(() => !window.__es.tourActive()))

  check(s, 'no console errors or failed requests', errors.length === 0, errors.slice(0, 5).join('; '))
  await page.close()
}

say(`Launch pass  ${stamp}`)
say(`Site: ${url}`)
say(`Catalog: ${catalog.booklet ?? ''}, ${rooms.length} rooms, ${works.length} works`)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  for (const size of SIZES) {
    say(`\n${size.name} ${size.viewport.width}x${size.viewport.height}`)
    await pass(browser, size)
  }
} catch (error) {
  failures++
  say(`  FAIL  the pass stopped: ${error.message}`)
} finally {
  await browser.close()
}
say(`\n${failures ? `FAIL, ${failures} check(s)` : 'PASS'}`)
mkdirSync(dirname(log), { recursive: true })
writeFileSync(log, lines.join('\n') + '\n')
console.log(`\nlog: ${log}`)
process.exit(failures ? 1 : 0)
