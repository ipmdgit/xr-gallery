# Week 9: frame rate per room, and the Poco slowdown

December 2026. Built on `dev` at bd2033d (after #26–#30).

## Cause

The ceiling added in #23. It was a lit `MeshStandardMaterial`: full PBR plus environment-map
shading on every ceiling pixel, about a third of the screen when standing in a room. It faces away
from every direct light, so almost none of that shading was visible.

The bigger soft particles from #23 cost nothing measurable.

**Fix:** the ceiling is now an unlit `MeshBasicMaterial`. `ceilingColor()` in `themes.ts` gives it
the colour the lit ceiling rendered at. Fitted against the lit ceiling's pixels in all nine themes,
it matches to within one step of 255 in every one, so there is no visible change.

## How it was measured

The built site (`npm run build`, `npm run preview -- --host`) has these address switches:

| Address | What it draws |
|---|---|
| `?fps` | The fix, plus the frame-rate recorder in the bottom-left corner |
| `?fps&ceiling=lit` | The old lit ceiling from #23 (the *before*) |
| `?fps&undo=ceiling` | No ceiling |
| `?fps&undo=particles` | The particles as they were before #23 |

Nothing changes without them. The recorder puts every frame in a bucket for the room and the
state: *standing* (no work open) or *viewing* (a work open, fly-in finished). It skips room changes,
fly-ins and the second after each one, and shows the median fps once a bucket has 5 s or more.
"Copy" copies the Markdown table.

## Laptop check (software renderer)

Headless Chromium with SwiftShader at 390×844. SwiftShader is slow and runs at a fraction of phone
speed, but like the Poco it is limited by pixel shading, so it shows which change costs frames.
Median frame time, two runs each (lower is better; steps of 16.7 ms are vsync steps):

| Build | Room 1 standing | Room 8 standing | Room 8 viewing |
|---|---|---|---|
| Old lit ceiling (`?ceiling=lit`) | 116.6 / 100.0 ms | 100.1 / 100.0 ms | 133.3 / 116.7 ms |
| **Fix (unlit ceiling)** | **83.3 / 83.3 ms** | **83.3 / 83.3 ms** | **116.7 / 116.7 ms** |
| No ceiling | 83.3 / 83.3 ms | 83.3 / 83.3 ms | 116.7 / 116.7 ms |
| Old particles (with the fix) | 83.3 / 83.3 ms | 83.3 / 83.3 ms | 116.7 / 116.7 ms |

The fix runs as fast as having no ceiling at all.

## What each part costs on the Poco

Ehtiram Shukurov, 7 December 2026. Poco X3 NFC in Chrome, built site of `dev` at 7435713, read
from `?fps`.

| Address | Room 1 standing | Room 8 viewing |
|---|---|---|
| `?fps&ceiling=lit` (lit ceiling, new particles) | 46 to 48 | 40 |
| `?fps&undo=ceiling` (no ceiling) | 60 | 40 |
| `?fps&ceiling=lit&undo=particles` (lit ceiling, old particles) | 46 to 48 | 40 to 43 |

- **Lit ceiling:** 12 to 14 fps standing. Nothing up close.
- **Bigger particles:** nothing standing. At most 3 fps up close.
- **With the fix:** standing is 56 to 59 fps in every room, up from 46 to 48.
- **Up close stays at about 40 fps** with or without the lit ceiling, so neither part explains it. I
  have not tested what does.

## Phones

About 10 s in each room standing, then 10 s viewing one work, read from `?fps`. I checked all 10
rooms. The readings were the same or very close from room to room, so each line covers all of them.

| Phone, all 10 rooms | Standing | Viewing a picture |
|---|---|---|
| Poco X3 NFC, Chrome, before (`?ceiling=lit`) | 46 to 48 | 40 |
| Poco X3 NFC, Chrome, after (the fix) | 56 to 59 | 39 to 40 |
| iPhone, Safari, after (the fix) | 59 | 59 |

## Walk check after the fix

`npm run walk`: **PASS**. 232 image files checked, 0 missing. All 10 rooms at both sizes, a fly-in in
every room, 0 blank works, no console errors or failed requests. Peak wall-art GPU memory 21.3 MB
at phone size, 25.3 MB on desktop.
