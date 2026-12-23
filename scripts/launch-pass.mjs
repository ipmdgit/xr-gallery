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
 *   opening      the cover work shows before the hall loads, and the room opens around it
 *   swipe        on a phone, a swipe walks to the next work, and on into the next room
 * plus the page description's work count, no console errors and no failed requests. Every line is written to a dated log.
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
// Set when a wait timed out while the page had stopped drawing: the machine stalled (sleep, power
// saving, a busy CPU), so that failure says nothing about the gallery. check() adds it to the line.
let stallNote = ''
let stalls = 0
const say = (s) => {
  lines.push(s)
  console.log(s)
}
const check = (size, name, ok, detail = '') => {
  if (!ok) failures++
  const note = !ok && stallNote ? `  [${stallNote}]` : ''
  stallNote = ''
  say(`  ${ok ? 'PASS' : 'FAIL'}  ${size.padEnd(7)}  ${name}${detail ? `  (${detail})` : ''}${note}`)
}

/** Whether the page still draws frames: three animation frames within 5 s. */
const drawing = (page) =>
  Promise.race([
    page
      .evaluate(() => new Promise((done) => {
        let n = 0
        const f = () => (++n >= 3 ? done(true) : requestAnimationFrame(f))
        requestAnimationFrame(f)
      }))
      .catch(() => false),
    new Promise((done) => setTimeout(() => done(false), 5000)),
  ])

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
  const ok = async (fn, arg, ms = 15000) => {
    stallNote = ''
    const met = await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }).then(
      () => true,
      () => false,
    )
    if (!met && !(await drawing(page))) {
      stalls++
      stallNote = 'the page had stopped drawing: likely the machine stalled, not the gallery'
    }
    return met
  }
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
  // Long enough for the slowest room change (Sad: 1.5 s out + 1.7 s in) to finish.
  const settle = () => page.waitForTimeout(4000)

  // The opening: the cover work is on screen as plain HTML first, then the room opens around it.
  // (A build from before the opening has no poster; then these checks are skipped.)
  {
    await page.goto(url)
    const poster = await page.waitForSelector('#poster .poster-art', { timeout: 15000 }).catch(() => null)
    const art = poster && (await poster.evaluate((img) => img.complete && img.naturalWidth > 0 || new Promise((r) => img.addEventListener('load', () => r(true), { once: true }))))
    if (poster) check(s, 'opening: the cover work is on screen before the hall loads', !!art)
    if (poster) {
      check(s, 'opening: the room opens and the controls appear', await ok(() => window.__es?.entryState?.().entered && !document.getElementById('poster') && !document.body.classList.contains('entering'), null, 90000))
      check(s, 'opening: the hand-off lines up with the cover work', await page.evaluate(() => {
        const f = window.__es.heroFit?.()
        return !f || f.poster.every((v, i) => Math.abs(v - f.art[i]) <= 4)
      }))
    }
  }

  await page.goto(`${url}#room-1`)
  check(s, 'gallery loads', await ok(() => window.__es && window.__es.groupCount() > 0, null, 90000))
  await page.waitForTimeout(8000) // the opening reveal moves the camera

  // The page description (search results, link previews) gives the catalog's work count.
  const description = await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '')
  check(s, `page description says "${works.length} works"`, description.includes(`${works.length} works`), description)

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
  // Wait for the glide back from the label to finish, then tap the last Room 4 work that is on
  // screen (on a phone the wall is wider than the screen, so the last work can be just off the edge).
  const onScreen = () =>
    page.evaluate((ids) => {
      const w = window.innerWidth
      const h = window.innerHeight
      return ids.map((id) => ({ id, p: window.__es.artScreenPos(id) })).filter(({ p }) => p && p.x > 20 && p.x < w - 20 && p.y > 20 && p.y < h - 20)
    }, r4.map((w) => w.id))
  let seen = []
  for (let i = 0; i < 40; i++) {
    const next = await onScreen()
    const still = next.length && next.length === seen.length && next.every((n, j) => n.id === seen[j].id && Math.hypot(n.p.x - seen[j].p.x, n.p.y - seen[j].p.y) < 1)
    seen = next
    if (still) break
    await page.waitForTimeout(300)
  }
  const target = r4.find((w) => w.id === seen[seen.length - 1]?.id) ?? r4[r4.length - 1]
  const pos = seen[seen.length - 1]?.p ?? null
  if (pos) {
    if (size.hasTouch) await page.touchscreen.tap(pos.x, pos.y)
    else await page.mouse.click(pos.x, pos.y)
  }
  check(s, `tap on the wall opens "${target.title}"`, !!pos && (await labelShows(target.title)), (await state()).title)
  await page.keyboard.press('Escape')
  await settle()

  // Phone: a swipe walks to the next work on the wall, framed large; past the room's end, into the next room.
  if (size.hasTouch && (await page.evaluate(() => 'walkAt' in (window.__es.entryState?.() ?? {})))) {
    await page.evaluate(() => (location.hash = '#room-2'))
    await roomShown(rooms[1])
    await settle()
    const cdp = await page.context().newCDPSession(page)
    const swipeLeft = async () => {
      const y = Math.round(size.viewport.height * 0.6)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] })
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - 35 * i, y }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await swipeLeft()
    check(s, 'swipe walks to the first work in the room', await ok(() => window.__es.entryState().walkAt === 0))
    await settle()
    const first = rooms[1].works.length
    for (let i = 0; i < first; i++) {
      await swipeLeft()
      await page.waitForTimeout(1200)
    }
    check(s, `swiping past the last work walks into Room 3`, await roomShown(rooms[2]), (await state()).room)
    await cdp.detach()
    await settle()
  }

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
  // Each size runs on its own, so a stop at desktop size still leaves the phone result.
  for (const size of SIZES) {
    say(`\n${size.name} ${size.viewport.width}x${size.viewport.height}`)
    try {
      await pass(browser, size)
    } catch (error) {
      failures++
      const note = stallNote ? `  [${stallNote}]` : ''
      stallNote = ''
      say(`  FAIL  ${size.name.padEnd(7)}  the pass stopped: ${error.message.split('\n')[0]}${note}`)
    }
  }
} finally {
  await browser.close()
}
if (stalls) say(`\nNOTE  the page stopped drawing ${stalls} time(s). Plug in the machine, close other programs and run the pass again before trusting those failures.`)
say(`\n${failures ? `FAIL, ${failures} check(s)` : 'PASS'}`)
mkdirSync(dirname(log), { recursive: true })
writeFileSync(log, lines.join('\n') + '\n')
console.log(`\nlog: ${log}`)
process.exit(failures ? 1 : 0)
