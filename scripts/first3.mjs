/**
 * npm run first3: what a visitor sees in the first 3 seconds, on a phone.
 *
 * Opens the gallery at phone size (390x844) on a Fast 4G-like network (9 Mbps, 150 ms) with the CPU
 * slowed 4x and the cache off, as a first visit. Saves a screenshot at 3 s and prints when the
 * first paint and the largest paint happened (and what the largest was), and when the cover work
 * hands off to the 3D hall. The GPU is software (SwiftShader), so the hand-off time is slower than
 * on a real phone; the paint times are not GPU-bound.
 *
 *   npm run first3                                  the live site
 *   npm run first3 -- <address> [screenshot.png]    any gallery
 */
import { chromium } from 'playwright'
const url = process.argv[2] ?? 'https://ipmdgit.github.io/xr-gallery/'
const out = process.argv[3] ?? 'first3.png'
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const p = await ctx.newPage()
const cdp = await ctx.newCDPSession(p)
await cdp.send('Network.enable')
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 })
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await p.addInitScript(() => {
  window.__lcp = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lcp.push({ t: Math.round(e.startTime), el: e.element?.tagName + (e.element?.className ? '.' + e.element.className : ''), url: e.url?.split('/').pop() }))).observe({ type: 'largest-contentful-paint', buffered: true })
})
await p.goto(url, { waitUntil: 'commit' })
await p.waitForTimeout(3000)
await p.screenshot({ path: out })
const t0 = Date.now()
const handoff = await p.waitForFunction(() => document.getElementById('poster')?.classList.contains('gone') || window.__es?.entryState?.().entered, null, { timeout: 60000, polling: 100 }).then(() => 3000 + Date.now() - t0, () => null)
console.log(handoff ? `cover work hands off to the hall at about ${handoff} ms` : 'no hand-off seen (no cover work in this build, or it took over 60 s)')
const r = await p.evaluate(() => ({
  fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1),
  lcp: window.__lcp,
  img: performance.getEntriesByType('resource').filter((e) => /artwork\/\d+\.webp/.test(e.name)).map((e) => ({ f: e.name.split('/').pop(), done: Math.round(e.responseEnd) })),
}))
console.log(url)
console.log(`first paint ${r.fcp} ms`)
for (const e of r.lcp) console.log(`largest paint ${e.t} ms: ${e.el}${e.url ? ` (${e.url})` : ''}`)
console.log(`screenshot at 3 s: ${out}`)
await b.close()
