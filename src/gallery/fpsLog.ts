/**
 * Frame-rate recorder for phones, on the built site. Open the gallery with `?fps`.
 *
 * Every frame is put in a bucket for the room you are in and what you are doing:
 *   standing  no work open, camera not moving on its own
 *   viewing   a work is open and the fly-in has finished
 * Frames during a room change, a fly-in, or the first second after either are not counted,
 * so each number is a real reading in that room. Stay about 10 s in each state.
 *
 * The box in the corner shows the live fps and, per room, the median fps and how many seconds
 * were recorded. "Copy" puts a Markdown table on the clipboard (and in the console).
 */

export interface FpsState {
  room: () => number
  viewing: () => boolean
  /** True while the camera is being moved by the app (room change, fly-in, opening reveal). */
  busy: () => boolean
}

type Mode = 'standing' | 'viewing'

const SETTLE_MS = 1000
const MIN_SECONDS = 5

export function createFpsLog(state: FpsState, label: string): { tick: (now: number) => void } {
  const buckets = new Map<string, number[]>()
  let last = 0
  let key = ''
  let keySince = 0

  const box = document.createElement('div')
  box.style.cssText =
    'position:fixed;left:8px;bottom:8px;z-index:99999;background:rgba(0,0,0,.82);color:#fff;' +
    'font:11px/1.35 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:6px;max-height:45vh;overflow:auto;' +
    'pointer-events:auto;white-space:pre'
  const text = document.createElement('div')
  const copy = document.createElement('button')
  copy.textContent = 'Copy'
  copy.style.cssText = 'margin-top:4px;font:inherit;padding:2px 8px'
  box.append(text, copy)
  document.body.appendChild(box)

  const median = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b)
    return s[Math.floor(s.length / 2)]
  }
  const fpsOf = (intervals: number[]) => (intervals.length ? 1000 / median(intervals) : 0)
  const seconds = (intervals: number[]) => intervals.reduce((a, b) => a + b, 0) / 1000

  function cell(room: number, mode: Mode): string {
    const v = buckets.get(`${room}|${mode}`)
    if (!v || seconds(v) < MIN_SECONDS) return '–'
    return String(Math.round(fpsOf(v)))
  }

  function table(): string {
    const cols = Array.from({ length: 10 }, (_, i) => i + 1)
    const head = `| ${label} | ${cols.join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|`
    const row = (mode: Mode) => `| ${mode} | ${cols.map((r) => cell(r, mode)).join(' | ')} |`
    return `${head}\n${row('standing')}\n${row('viewing')}`
  }

  copy.addEventListener('click', () => {
    const md = table()
    console.log(md)
    void navigator.clipboard?.writeText(md).then(
      () => (copy.textContent = 'Copied'),
      () => (copy.textContent = 'See console'),
    )
    setTimeout(() => (copy.textContent = 'Copy'), 1500)
  })

  let lastPaint = 0
  const recent: number[] = []

  return {
    tick(now: number) {
      const dt = last ? now - last : 0
      last = now
      if (!dt || dt > 500) return // first frame, or the tab was in the background
      recent.push(dt)
      if (recent.length > 60) recent.shift()

      const room = state.room()
      const mode: Mode = state.viewing() ? 'viewing' : 'standing'
      const k = state.busy() ? 'busy' : `${room}|${mode}`
      if (k !== key) {
        key = k
        keySince = now
      }
      if (k !== 'busy' && now - keySince > SETTLE_MS) {
        let v = buckets.get(k)
        if (!v) buckets.set(k, (v = []))
        v.push(dt)
      }

      if (now - lastPaint > 500) {
        lastPaint = now
        const cur = buckets.get(k)
        text.textContent =
          `${label}  now ${Math.round(fpsOf(recent))} fps  ` +
          (k === 'busy' ? '(moving, not counted)' : `room ${room} ${mode} ${cur ? seconds(cur).toFixed(0) : 0}s`) +
          '\n' +
          table()
      }
    },
  }
}
