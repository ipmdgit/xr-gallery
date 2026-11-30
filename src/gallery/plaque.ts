import type { ArtworkConfig } from './artwork.ts'

/**
 * The wall label for the selected work, as HTML rather than a texture in the room: it stays
 * sharp at any size, it is readable on a 360 px phone, and screen readers can reach it.
 * VR still uses the 3D info card, since there is no DOM in a headset.
 */
export interface Plaque {
  show: (config: ArtworkConfig, position: { index: number; total: number }) => void
  hide: () => void
  isOpen: () => boolean
  setAccent: (hex: string) => void
  /** The label's right edge in screen px, so the camera can frame a work clear of it. */
  rightEdge: () => number
}

export function createPlaque(opts: {
  onPrev: () => void
  onNext: () => void
  /** Close the label and step back from the work to the room view (the × and the Back button). */
  onBack: () => void
}): Plaque {
  const el = document.createElement('section')
  el.id = 'plaque'
  el.className = 'ui'
  el.setAttribute('aria-live', 'polite')
  el.setAttribute('aria-label', 'Artwork label')

  const kicker = document.createElement('div')
  kicker.className = 'plaque-kicker'
  const title = document.createElement('h2')
  title.className = 'plaque-title'
  const titleKo = document.createElement('div')
  titleKo.className = 'plaque-title-ko'
  titleKo.lang = 'ko'
  const rule = document.createElement('div')
  rule.className = 'plaque-rule'
  const credits = document.createElement('dl')
  credits.className = 'plaque-credits'

  const nav = document.createElement('div')
  nav.className = 'plaque-nav'
  const prev = document.createElement('button')
  prev.className = 'plaque-btn'
  prev.setAttribute('aria-label', 'Previous work')
  prev.textContent = '‹'
  const count = document.createElement('span')
  count.className = 'plaque-count'
  const next = document.createElement('button')
  next.className = 'plaque-btn'
  next.setAttribute('aria-label', 'Next work')
  next.textContent = '›'
  const close = document.createElement('button')
  close.className = 'plaque-close'
  close.setAttribute('aria-label', 'Close label and go back to the room')
  close.textContent = '×'
  // The × alone reads as "hide this card", not "leave the painting", so the way back out is
  // spelled out on the label itself, where the eye already is.
  const back = document.createElement('button')
  back.className = 'plaque-back'
  back.setAttribute('aria-label', 'Back to the room view')
  back.innerHTML = '<span aria-hidden="true">↖</span> Back to room'
  const stepper = document.createElement('div')
  stepper.className = 'plaque-stepper'
  stepper.append(prev, count, next)
  nav.append(stepper, back)

  el.append(close, kicker, title, titleKo, rule, credits, nav)
  document.body.appendChild(el)

  prev.addEventListener('click', opts.onPrev)
  next.addEventListener('click', opts.onNext)
  close.addEventListener('click', opts.onBack)
  back.addEventListener('click', opts.onBack)

  let open = false

  function row(label: string, value: string) {
    const dt = document.createElement('dt')
    dt.textContent = label
    const dd = document.createElement('dd')
    dd.textContent = value
    credits.append(dt, dd)
  }

  return {
    show(config, pos) {
      kicker.textContent = [config.no != null ? `No. ${config.no}` : null, config.roomLabel]
        .filter(Boolean)
        .join('  ·  ')
      title.textContent = config.title
      titleKo.textContent = config.titleKo ?? ''
      titleKo.hidden = !config.titleKo
      credits.textContent = ''
      if (config.original) {
        row('Original work by', config.student ?? config.artist)
      } else {
        row('Student', config.student ?? config.artist)
        if (config.completedBy) row('Completed by', config.completedBy)
      }
      count.textContent = `${pos.index + 1} / ${pos.total}`
      el.classList.add('open')
      open = true
    },
    hide() {
      el.classList.remove('open')
      open = false
    },
    isOpen: () => open,
    setAccent(hex) {
      el.style.setProperty('--accent', hex)
    },
    // Measurable while closed too: a hidden label keeps its layout, and its slide-in is vertical.
    rightEdge: () => el.getBoundingClientRect().right,
  }
}
