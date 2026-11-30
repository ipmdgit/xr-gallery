/**
 * npm run walk: walk the built gallery before a deploy.
 *
 * Builds the site, serves it, and opens it in headless Chromium at phone and desktop size. At each
 * size it steps through every room with the Next room button and taps one work to fly in to it.
 * Every 50 ms it checks the works in view and adds up the wall-art GPU memory.
 *
 * It also asks the server for every picture file of every work, because the walk only loads the
 * large pictures it happens to need.
 *
 * Exits 1 if any work on screen has no picture, if any picture file is missing, if there is any
 * console error or failed request, or if a room or a fly-in did not happen.
 *
 *   npm run walk                      build, then walk the build
 *   npm run walk -- --no-build        walk the dist/ that is already there
 *   npm run walk -- --url <address>   walk a running or deployed gallery
 *
 * First run on a machine: npx playwright install chromium
 */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const urlArg = args.includes('--url') ? args[args.indexOf('--url') + 1] : null
const rooms = JSON.parse(readFileSync(new URL('../src/data/first-light.json', import.meta.url), 'utf8')).rooms

const SIZES = [
  { name: 'phone', width: 390, height: 844, dpr: 3 },
  { name: 'desktop', width: 1440, height: 900, dpr: 1 },
]

const MB = (bytes) => (bytes / 1048576).toFixed(1)

/** Runs in the page: sample the probe every 50 ms, except while the room fade covers the screen. */
function startSampler() {
  const fresh = () => ({ samples: 0, withArt: 0, blank: [], peakBytes: 0, works: [] })
  window.__walkStats = fresh()
  window.__walkReset = () => (window.__walkStats = fresh())
  setInterval(() => {
    if (document.getElementById('room-fade')?.classList.contains('on')) return
    const now = window.__walk.snapshot()
    const s = window.__walkStats
    s.samples++
    if (now.inView) s.withArt++
    s.blank = [...new Set([...s.blank, ...now.blank])]
    s.peakBytes = Math.max(s.peakBytes, now.bytes)
    s.works = now.works
  }, 50)
}

async function walk(browser, url, size, problems) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr })
  let room = rooms[0].number
  const problem = (text) => problems.push(`${size.name}, room ${room}: ${text}`)
  page.on('pageerror', (e) => problem(`page error: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') problem(`console error: ${m.text()} ${m.location().url ?? ''}`.trim())
  })
  page.on('requestfailed', (r) => problem(`failed request: ${r.url()} (${r.failure()?.errorText})`))
  page.on('response', (r) => {
    if (r.status() >= 400) problem(`failed request: ${r.url()} (HTTP ${r.status()})`)
    // A static server may answer a missing file with index.html and status 200.
    else if (/\.(jpe?g|png|webp|glb)(\?|$)/i.test(r.url()) && r.headers()['content-type']?.includes('text/html')) {
      problem(`failed request: ${r.url()} (got a web page instead of the file)`)
    }
  })
  // Skip the first-visit welcome screen.
  await page.addInitScript(() => localStorage.setItem('echosphere:visited', '1'))

  const address = new URL(url)
  address.searchParams.set('walk', '1')
  address.hash = `room-${rooms[0].number}`
  await page.goto(address.href)
  await page.waitForFunction(
    () => window.__walk && document.querySelector('#room-bar') && window.__walk.snapshot().works.length,
    null,
    { timeout: 90000 },
  )
  await page.evaluate(startSampler)
  await page.waitForTimeout(8000) // the opening reveal moves the camera for 6.5 s

  const results = []
  for (let i = 0; i < rooms.length; i++) {
    room = rooms[i].number
    if (i > 0) {
      await page.click("button[aria-label='Next room']")
      await page.waitForFunction(() => document.getElementById('room-fade').classList.contains('on'), null, { timeout: 60000, polling: 20 })
      await page.evaluate(() => window.__walkReset())
      await page.waitForFunction(() => !document.getElementById('room-fade').classList.contains('on'), null, { timeout: 60000, polling: 20 })
    }
    await page.waitForTimeout(2500)

    let flewTo = null
    const target = await page.evaluate(() => window.__walk.target())
    if (target) {
      await page.mouse.click(target.x, target.y)
      await page.waitForTimeout(3000)
      const after = await page.evaluate((no) => window.__walk.distance(no), target.no)
      if (after !== null && after < target.distance * 0.9) flewTo = target.no
    }
    if (flewTo === null) problem(target ? `the tap on work ${target.no} did not fly in` : 'no work on screen to tap')

    // Zoom back out before reading the numbers, so the room's peak includes the way back.
    await page.mouse.move(size.width / 2, size.height / 2)
    for (let n = 0; n < 12; n++) {
      await page.mouse.wheel(0, 400)
      await page.waitForTimeout(60)
    }
    await page.waitForTimeout(1500)

    const stats = await page.evaluate(() => window.__walkStats)
    const expected = rooms[i].works.map((w) => w.no)
    if (stats.works.length !== expected.length || expected.some((no) => !stats.works.includes(no))) {
      problem(`expected works ${expected.join(', ')} on the walls, found ${stats.works.join(', ') || 'none'}`)
    }
    if (!stats.withArt) problem('no work was ever in view, so nothing was checked')
    if (stats.blank.length) problem(`blank on screen: work ${stats.blank.join(', ')}`)
    const result = { room, works: stats.works.length, checks: stats.samples, blank: stats.blank.length, peakBytes: stats.peakBytes, flewTo }
    results.push(result)
    console.log(
      `  room ${String(room).padStart(2)}  works ${String(result.works).padStart(2)}  blank ${result.blank}  ` +
        `peak ${MB(result.peakBytes).padStart(5)} MB  flew in to ${flewTo ?? '-'}  (${result.checks} checks)`,
    )
  }
  await page.close()
  return results
}

/** Every picture file of every work, whether or not the walk happens to load it. */
async function checkFiles(url, problems) {
  const files = rooms.flatMap((room) =>
    room.works.flatMap((w) => {
      const no = String(w.no).padStart(3, '0')
      return [`artwork/${no}.webp`, `artwork/${no}-thumb.webp`, w.image, w.thumb].filter(Boolean)
    }),
  )
  let missing = 0
  for (const file of files) {
    const res = await fetch(new URL(file, url), { method: 'HEAD' })
    // A static server may answer a missing file with index.html and status 200.
    if (res.ok && res.headers.get('content-type')?.startsWith('image/')) continue
    missing++
    problems.push(`missing picture file: ${file} (HTTP ${res.status})`)
  }
  console.log(`\npicture files: ${files.length} checked, ${missing} missing`)
}

let server = null
let browser = null
const problems = []
const summary = []
try {
  let url = urlArg
  if (!url) {
    if (!args.includes('--no-build')) execSync('npm run build', { cwd: root, stdio: 'inherit' })
    const { preview } = await import('vite')
    server = await preview({ root, preview: { port: 4310, open: false } })
    url = server.resolvedUrls.local[0]
  }
  await checkFiles(url, problems)
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  for (const size of SIZES) {
    console.log(`\n${size.name} ${size.width}x${size.height} (pixel ratio ${size.dpr})  ${url}`)
    const results = await walk(browser, url, size, problems)
    summary.push({
      size: `${size.name} ${size.width}x${size.height}`,
      rooms: results.length,
      blank: results.reduce((n, r) => n + r.blank, 0),
      checks: results.reduce((n, r) => n + r.checks, 0),
      peak: Math.max(...results.map((r) => r.peakBytes)),
    })
  }
} catch (error) {
  problems.push(`the walk stopped: ${error.message}`)
} finally {
  await browser?.close()
  await server?.close()
}

console.log('\nSummary')
for (const s of summary) {
  console.log(`  ${s.size}: ${s.rooms} rooms, ${s.blank} blank works, peak wall-art GPU memory ${MB(s.peak)} MB (${s.checks} checks)`)
}
const unique = [...new Set(problems)]
if (unique.length || summary.length !== SIZES.length) {
  console.log(`\nFAIL, ${unique.length} problem(s):`)
  for (const p of unique) console.log(`  - ${p}`)
  process.exit(1)
}
console.log('\nPASS: no blank works, no missing files, no console errors, no failed requests.')
