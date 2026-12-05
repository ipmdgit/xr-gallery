# Launch week fix log, First Light

Live site: https://ipmdgit.github.io/xr-gallery/

The scripted pass is `npm run pass`. It runs at desktop (1440×900) and phone (390×844, touch) size:
tap, arrow keys, Esc, room links, work links, LIST and TOUR, checked against
`src/data/first-light.json`. Its logs are in this folder (`pass-<date>.txt`) and live screenshots
are in `images/`.

**Days not checked:** there are no checks for Dec 1–4. This log starts on Dec 5, the first day the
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
