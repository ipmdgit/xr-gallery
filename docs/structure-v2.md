# XR Gallery structure, v2

Jason Fang · December 2026 · branch `proposal/structure-v2`

**Preview:** https://ipmdgit.github.io/xr-gallery/next/. The live site at
https://ipmdgit.github.io/xr-gallery/ is unchanged.

**Who owns what**
- **Jason:** structure, architecture, interaction, performance and deployment.
- **Keenan:** the art and visual beauty.
- **Min:** judges the first 3 seconds.

This document covers the structure, built so that Keenan's art can live in it.

## 1. What a visitor sees today

Measured with `npm run first3`: phone size (390×844), a Fast 4G-like network (9 Mbps, 150 ms), the
CPU slowed 4×, as a first visit.

![The first 3 seconds, live today and v2](images/structure-v2/first-3-seconds.jpg)

| | Live today | Structure v2 |
|---|---|---|
| First paint | 8.7 s | **1.0 s** |
| Largest paint | 8.7 s: the text landing page | **1.8 s: the cover work** |
| On screen at 3 s | the text page and ENTER button | **the cover work** |
| Art you can actually see | after ENTER, the mood question and a 6.5 s fade (~10 s+) | **from 1.8 s** |

**First visit**
- **0–3 s:** a text page (title, one line and an ENTER button). There is no art on screen.
- **After ENTER:** a mood question opens over the hall, and the hall fades up from black over 6.5 s.
- **Result:** the art is properly visible only after about 8–10 s, and only after two decisions.

**On a phone**
- **Layout:** the art is a thin strip across the middle of the screen. The controls take the top
  third, and the floor and hints take the bottom third.
- **Movement:** one finger turns the view, so it is easy to end up facing an empty wall.

**Loading:** nothing at all is drawn until the whole 640 KB JavaScript bundle has downloaded and run.
v2 draws the cover work first, then loads the hall (`src/boot.ts`). The hall is now split into
three.js (54 KB gzipped) and the gallery (115 KB gzipped).

## 2. Entering: the first 3 seconds

The art comes first. There is no button or question before it.

| Time | What the visitor sees |
|---|---|
| **0 – ~1 s** | **The cover work, large, under the title FIRST LIGHT.** It is plain HTML with a preloaded image (3 KB page + 138 KB image), so it is on screen before the 3D hall's JavaScript has even arrived. |
| **as soon as the hall is ready** | The image dissolves into the same work, hanging in the real 3D room, in the same place on screen to within 4 px, so there is no visible loading switch. |
| **+0.7 s hold, then 2.6 s** | The camera steps back, and the room opens around the work: the other works, the room's light, the floor. The controls fade in. |
| **4 s after arriving** | MOOD glows softly, once. The mood question is offered, not asked. |

- **Any touch or key** during the opening hands the camera to the visitor at once, wherever it is.
  Nothing snaps.
- **Sound** starts on the first touch, because browsers allow sound only after a gesture.
- **Links skip the opening:** `#room-3` or `#work-18` opens straight there.
- **Reduced motion:** with `prefers-reduced-motion`, the camera does not move.
- **The cover work** is `hero` in `src/data/first-light.json`, one line to change. It is now #3, "The
  Tree That Grows Stars" by Eundae J. (the thumbs-up). Any work can be the cover, and the hall opens in
  that work's room.

## 3. Moving through the rooms

![Walking the wall on a phone: room, work 1, 2, 3, the label, then Room 2](images/structure-v2/phone-walk-the-wall.jpg)

**Phone: walk the wall**
- **Swipe left:** the camera glides (about 1 s) to the next work in the room's walking order: left
  wall, back wall, right wall. The work is framed large, with nothing in the way.
- **Tap the work:** its label opens. While a label is open, swiping keeps reading, one work on.
- **Swipe past the last work:** the visitor walks through the doorway into the next room. That uses
  Keenan's mood-paced transition, #31.
- **Swipe right:** walks back. Past the first work it steps back to the whole room, then into the
  previous room.
- **Two fingers:** zoom and pan.

![Desktop: the cover work, then the room opened around it](images/structure-v2/desktop-opening.jpg)

**Desktop**
- **The room is seen whole:** drag to look and scroll to zoom.
- **Keys:** ← → walk rooms, and step works while a label is open.
- **Click a work:** it opens with its label.

**Everywhere**
- the room bar (‹ › and dots), LIST and TOUR
- `#room-N` and `#work-N` links, and the Back button

**VR:** unchanged (fade transitions and the laser to select).

## 4. Staying fast on a phone

| Budget | Target | How |
|---|---|---|
| First art on screen | under 1 s on 4G | The cover work is in the HTML and preloaded. It does not wait for JavaScript. |
| Hall ready | under 3 s on 4G | One room is built at a time. The cover work's full image is already in the browser cache from the preload. |
| Frame rate | 60 fps target, 50 floor | **Adaptive resolution (new):** if a phone drops under 50 fps, the hall draws fewer pixels (pixel ratio 1.75 → 1.0, in steps), and raises it again when there is headroom. `?dpr=fixed` turns it off for measuring. |
| GPU memory | one room | Only the current room's textures are on the GPU. Full-size images load only for the works being looked at. Walking the wall, a phone holds one or two full images at a time. |

**Measured**
- **`npm run first3`:** the cover work paints at **1.8 s**, against 8.7 s for the live site's first
  paint (a text page).
  - With a software GPU, the hand-off to the 3D hall comes at about 5.7 s.
  - A real phone's GPU is much faster, and the visitor is looking at the art the whole time either way.
- **`npm run pass` on this build: PASS**, 70 checks at both sizes (`structure-v2-pass.txt`).
- **`npm run walk`:** peak wall-art memory at phone size is **16–17 MB** with walk-the-wall, down
  from 21.0 MB. 10 rooms at both sizes, 0 blank works, no errors.
- **Real phones:** the Galaxy A17 ran the live site at 48.8 fps standing (Keenan, Week 10).
  Adaptive resolution targets exactly that gap, and it needs a real-phone check on the preview.

## 5. Deployment

- **Two addresses:**
  - **Live:** `/xr-gallery/`.
  - **Preview:** `/xr-gallery/next/`. Every structure change goes here first, so Min and Keenan can
    judge it on their own phones.
- **`npm run pass` gates every publish.** It now also checks:
  - the cover work shows before the hall loads
  - the room opens and the controls appear
  - the hand-off lines up with the cover work (within 4 px)
  - on a phone, a swipe walks to the next work, and on into the next room
- **Publishing:** build, then the gh-pages commit, then `npm run pass` against the published address.

## 6. Where Keenan's art lives

The structure is built so that the look can change without touching how the hall works.

| Keenan (look) | Jason (structure) |
|---|---|
| `src/gallery/themes.ts`: the palette, light and fog for each mood | `src/main.ts`: entry sequence, camera, walking, routing |
| `index.html` `<style>`: the first frame's look (title, glow, shadow) | `index.html` markup and `vite.config.js`: what the first frame shows |
| `hero` in `src/data/first-light.json`: which work is the cover (with Min) | `src/gallery/textureCache.ts`, `adaptiveRes.ts`: loading and speed |
| Room signs, frames, walls and washes (`hall.ts`, `artwork.ts`) | Room layout and walking order (`hall.ts` `layoutRoom`) |
| Particles and ribbons (`journey.ts`, `wisps.ts`) | `npm run pass`, `npm run walk`, publishing |

**The one shared rule:** the first frame and the 3D room must agree on where the cover work sits. The
code works that out from the image's position on the page, and `npm run pass` fails if they drift.

## 7. Questions for Min

1. **Cover work:**
   - **#3**, "The Tree That Grows Stars" (Room 1, Eundae with a palette, giving his thumbs-up), is in
     now.
   - **#20**, "It's Okay, Just As You Are" (Room 3), is the portrait on the booklet's cover. The
     visitor would then start in Room 3.
2. **Sound:** start on the first touch (as built), or only when the visitor asks for it?
