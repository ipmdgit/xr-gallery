# Handoff note

Ehtiram Shukurov, 7 December 2026.

## What I built

- `?perf`, a performance readout (dev server only).
- Removed the beacon point lights and shadow casters to raise the frame rate
  ([measurements](performance-beacon-lights-and-shadows.md)).
- Keyboard access for the gallery controls, and arrow-key movement.
- Mouse and touch navigation: tap to select, fly-in, drag.
- Touch, VR selection and PHOTO fixes ([checks](validation-touch-vr-photo.md)).
- `npm run artwork` and the wall texture cache ([budget](texture-budget.md)).
- `npm run walk` and the [final hall check](final-hall-check.md).

## npm run artwork

Makes the WebP wall textures, thumbnails and manifest from the source pictures.

    npm run artwork

Reads `public/art/first-light` and writes `public/artwork`. To use other folders:

    node scripts/prepare-artwork.mjs --src <folder> --out <folder>

## npm run walk

Run before a deploy. It builds the site, checks every picture file, and walks all 10 rooms at phone
and desktop size. It fails on a blank or missing picture, a console error or a failed request.

    npx playwright install chromium   # first time only
    npm run walk

`node scripts/walk.mjs --no-build` skips the build. `--url <address>` checks a running site.
