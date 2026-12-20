# Launch week fix log, First Light

Live site: https://ipmdgit.github.io/xr-gallery/

The scripted pass is `npm run pass`. It runs at desktop (1440×900) and phone (390×844, touch) size:
tap, arrow keys, Esc, room links, work links, LIST and TOUR, checked against
`src/data/first-light.json`. Its logs are in this folder (`pass-<date>.txt`) and live screenshots
are in `images/`.

**Days not checked:** Dec 1–4 and Dec 6–11. This log starts on Dec 5, the first day the
live site was checked.

## 5 December 2026

**Found**

1. **The live site was the Nov 19 build.** It ran `5f8c851`, built from dev `3c01210`, so none of
   the Week 8 polish was live. Its bundle had no VR gate (`isSessionSupported`) and no `hashchange`
   handler, and it had the hardcoded `First Light — 58 works` heading. Before publishing, the pass
   failed 21 checks on desktop and then stopped: room and work links did nothing after the page
   loaded, and rooms were named "Room 1" and so on. Log: `pass-2026-12-05-before-publish.txt`.
2. **The catalog was out of date.** Room 4 was "Manna & Babel", #23 was "Manna" and #85 was
   "Noah's Ark".
3. **Phone room bar wrapped.** "Room 8 of 10 · 14 works" wrapped at 390 px, leaving "WORKS" alone
   on a second line at the left.
4. **Phone footer credit (not fixed).** On a phone the footer credit wraps onto three lines,
   left-aligned under the centred hint. It covers nothing, so it was left for after launch.

**Fixed**

1. **Catalog sync (`cdc3b7a`):**
   - Room 4 is now "Many Voices, One Light".
   - #23 is now "Unfilled Baskets, Light Beyond".
   - #85 is now "Elegy for Those Left Behind: Noah's Ark II". #84 stays "Noah's Ark".
   - #85's Korean title, 노아의 방주, is unchanged until it is checked against the catalog.
2. **Phone room bar (`811e2be`):** one centred line, checked at 390, 360 and 320 px.
3. **Published to gh-pages:**
   - `1ed9739`: dev `dd355bd` plus the catalog sync.
   - `7f6c4ce`: adds the room bar fix. The live bundle is `index-CLLjKNgg.js`.

**Verified live, after the publish**

- **Bundle:** contains `isSessionSupported` (the VR gate) and `hashchange`. It does not contain
  `First Light — 58 works`. It does contain "Many Voices, One Light", "Unfilled Baskets, Light
  Beyond" and "Noah's Ark II".
- **`npm run pass` on the live site: PASS** at both sizes. Log: `pass-2026-12-05.txt`.
- **`npm run walk` on the same source: PASS.** 232 files, 10 rooms at both sizes, a fly-in in every
  room, 0 blank works, no errors. Peak texture memory 18.7 MB at phone size, 25.3 MB on desktop.
- **Screenshots:** `images/live-desktop-room4.png`, `images/live-phone-room4.png`,
  `images/live-desktop-work85.png` and `images/live-phone-work85.png`.

**Still open**

- **Other changes since Booklet v10:** any other title or credit changes need the current catalog
  file. Only the three changes named in the Week 9 assignment are applied.
- **Real phones:** the phone checks here ran in emulated Chromium at phone size. A pass on a real
  phone is still to be done.

## 6–11 December 2026

Not checked. There are no pass logs for these days.

## 12 December 2026

**Found**

1. **The page description still said "58 works".** The JavaScript bundle was clean, but the
   description in `index.html` (what search engines and link previews show) was typed by hand. The
   sweep found the same hand-typed count in `README.md` and a comment in `src/gallery/hall.ts`.
2. **The hall has 58 works, and catalog v21 lists 60.** `src/data/first-light.json` has 58 works,
   and the live LIST shows 58. Writing "60 works" in the description would be wrong until the two
   missing works, with their images, are added from catalog v21.

**Fixed (branch `fix/week10-stale-count`)**

1. **The count is no longer typed by hand.** `index.html` says `%WORK_COUNT% works`, and
   `vite.config.js` fills it in at build time with the number of works in `first-light.json`. Today
   that is 58. Once the two works from v21 are added, it becomes 60 with no other edit.
2. **`npm run pass` now checks the description.** The page description must give the catalog's
   work count, so a stale count fails the pass.
3. **The README and the `hall.ts` comment** point to the data file instead of naming a count.

**Verified**

- **The build:** `dist/index.html` says "58 works", with no `%WORK_COUNT%` left. There is no other
  "58 works" in `dist/`. `public/artwork/manifest.json` says `"count": 58`, which is correct for
  the 58 images in the hall.
- **`npm run pass` against the local build: PASS** at both sizes, including the new description
  check.
- **`npm run pass` on the live site: PASS** at both sizes, including the new description check. The
  live site matches the 58-work data. Log: `pass-2026-12-12.txt`.

**Catalog v21 check** (full report: `catalog-v21-check.md`)

- **Found:** the gallery data was still Booklet v10. Against v21:
  - 24 English titles and 24 Korean titles differ.
  - All 58 credits differ.
  - 5 works are in the wrong room, and Room 6 has its old name.
  - #102 and #103 are missing.
- **Fixed in the data:**
  - Titles, Korean titles, credits and rooms match v21 for all 58 works.
  - Room 6 is "Skies & Light".
  - `booklet` names v21, so the pass logs now say v21.
- **`npm run pass` change:** with four works in Room 4, the last one is just off a phone screen, so the
  tap check now taps the last Room 4 work that is on screen.
- **Checks on a local build of the v21 data:**
  - `npm run walk`: **PASS.** 10 rooms at both sizes, 0 blank works.
  - `npm run pass`: **PASS** at both sizes.

**Still open**

- **#102 and #103 need their image files.** Once they are added, the live description says "60 works"
  with no other change.
- **Open questions:** whether any retitled work has a new image, and v21's two conflicting room-count
  lines. See `catalog-v21-check.md`. Both were answered on 17 Dec; see the entry for 19 Dec.

## 13 December 2026

**Fixed (branch `polish/phone-footer`)**

1. **Phone footer credit** (found 5 Dec, item 4). On a phone it kept 150 px free on the right for the
   ENTER VR button even when there was no button, so the credit wrapped onto 2 to 4 left-aligned lines
   under the centred hint. It is now centred across the screen, on 2 lines at 390, 360 and 320 px.
   When the ENTER VR button is there (`body:has(> button.vr)`), the footer keeps its old place beside it.
   Desktop is unchanged: the rule is inside the phone media query.

| Width | Before | After, no VR button | After, with VR button |
|---|---|---|---|
| 390 px | 2 lines, left | 2 lines, centred | 2 lines, left of the button |
| 360 px | 3 lines, left | 2 lines, centred | 3 lines, left of the button |
| 320 px | 4 lines, left | 2 lines, centred | 3 lines, left of the button |

Measured in headless Chromium at phone size with touch. No overlap with the hint or the mood line at
any width. Before: `images/footer-before-320.png`. After: `images/footer-after-320.png`.

## 14–18 December 2026

Not checked. There are no pass logs for these days.

## 19 December 2026

**Checked**

- **`npm run pass` on the live site: PASS** at both sizes. Log: `pass-2026-12-19.txt`.
- **`dev` matches the live site.** The live site serves `index-C06ByKGH.js`, which is what `dev`
  `61255f4` (with #31 merged) builds.
- **The count matches the live site.** The page description says "58 works", and the LIST shows 58.
- **No placeholders for #102 and #103.** `art/first-light/102.jpg`, `103.jpg`, `artwork/102.webp` and
  `103.webp` all return 404 on the live site.
- **The 18 Round 3 works still show their old images.** Each live `artwork/NNN.webp` is byte for byte the
  file in the repo, last changed on 22 Nov, and each source image was last changed on 19 Nov. Both dates
  are before Round 3 (29 Nov). Contact sheet: `images/round3-current-images.jpg`.

**Found (not fixed: waiting on Angela)**

- **#18's image doesn't match its v21 description.** v21's alt text says "An abstract painting filling
  the whole frame", but the image is a photo of the painting with a wide white border around it. It may
  have a newer image. The other 17 match their v21 alt text.

The Week 11 lists are in `week11.md`.

## 20 December 2026

Final full pass on the live site: **PASS** at both sizes. Log: `pass-2026-12-20.txt`.
