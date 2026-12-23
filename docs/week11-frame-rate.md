# Week 11: cheaper walls

December 2026. Built on `dev` at 61255f4 (after #31 and #37).

## Why

[Week 9](week9-frame-rate.md) fixed the frame rate standing in a room, but the Poco stayed at about
40 fps with a work open, and neither the ceiling nor the particles explained it. With a work open the
walls fill most of the screen, and they were a lit `MeshStandardMaterial`: full PBR, light and
environment-map shading on every pixel, the same cost the ceiling had.

## What changed

Each wall is rendered with the same lit material into a 256x128 texture, and drawn unlit from it
(`src/gallery/wallBake.ts`). The walls have a faint sheen that depends on where the visitor stands, so
the picture is taken from the visitor's eye, and taken again when they have moved 2 cm or the theme
changes. Standing still costs nothing extra. During the opening reveal, and in a browser without
float render targets, the walls are lit live as before.

| Address | What it draws |
|---|---|
| `?fps` | The new walls, plus the frame-rate recorder |
| `?fps&walls=lit` | The old live-lit walls (the *before*) |

## Laptop check (software renderer)

Headless Chromium with SwiftShader, Room 8, 390x844 at the capped pixel ratio of 1.75. Median time to
render one frame. SwiftShader is far slower than a phone: this shows which version costs less, not
what a phone's frame rate will be.

| Room 8 | Old walls | New walls | Change | New walls, retaken every frame |
|---|---|---|---|---|
| Standing | 197 ms | 148 ms | -25% | 155 ms |
| Viewing, back wall (#85) | 274 ms | 158 ms | -42% | 172 ms |
| Viewing, side wall | 277 ms | 189 ms | -32% | 202 ms |

**Same look:** old and new were compared pixel by pixel in all nine themes, in those three views. The
largest difference anywhere was 1 step of 255.

## Phone

### Galaxy A17, Chrome, before publishing

Both builds served from the laptop over Wi-Fi (`npm run preview -- --host`) and opened on the phone
with `?fps`. *Old* is `dev` at 61255f4, unchanged; *new* is this branch. In each room about 10 s
standing, then about 10 s with a work open. Median fps per room, as the recorder shows it. Room 10 was
not read: its row runs off the bottom of the phone's screen.

| Room | Standing, old | Standing, new | Change | Viewing, old | Viewing, new | Change |
|---|---|---|---|---|---|---|
| 1 | 54 | 63 | +9 | 46 | 60 | +14 |
| 2 | 51 | 61 | +10 | 45 | 52 | +7 |
| 3 | 52 | 62 | +10 | 44 | 52 | +8 |
| 4 | 53 | 59 | +6 | 45 | 52 | +7 |
| 5 | 55 | 61 | +6 | 43 | 54 | +11 |
| 6 | 52 | 61 | +9 | 47 | 53 | +6 |
| 7 | 52 | 62 | +10 | 46 | 50 | +4 |
| 8 | 55 | 61 | +6 | 46 | 51 | +5 |
| 9 | 56 | 60 | +4 | 45 | 52 | +7 |
| **Median of rooms** | **53** | **61** | **+8** | **45** | **52** | **+7** |

- **Viewing a work**, the case this change was for: faster in all nine rooms, 45 to 52 fps (+16%).
- **Standing**: faster in all nine rooms, 53 to 61 fps (+15%). The new walls sit at about 60, which
  looks like the screen's 60 Hz limit, so the real gain standing may be larger.
- **Room 1 standing, old**, first read 86: the only reading above 60 in either run, most likely the
  phone briefly running its screen faster than 60 Hz. Read again, it was 54, which is the value used.

### Galaxy A17, Chrome, live site

To be read once this is published, Room 8, the same way.

| Walls | Standing | Viewing a picture |
|---|---|---|
| before (`?fps&walls=lit`) | | |
| after (`?fps`) | | |

## Checks

On a local build of this branch:

- `npm run walk`: **PASS**. 232 picture files, 10 rooms at both sizes, a fly-in in every room, 0 blank
  works. Peak wall-art GPU memory 19.3 MB at phone size, 20.9 MB on desktop.
- `npm run pass`: **PASS**, 62 of 62.
- Run one at a time. With another software-rendered check running beside it, the walk can report "did
  not fly in" in rooms 7 and 8, because it waits a fixed 3 s. The old walls do the same.

## VR emulator

iwer 2.8.0 (the runtime behind Immersive Web Emulator) as a Meta Quest 3, in headless Chromium,
scripted, on the built site, Room 8. Each run was done with the new walls and with `?walls=lit`, in
the midnight and ivory themes.

| Check | New walls | Old walls |
|---|---|---|
| ENTER VR starts a session | pass | pass |
| Trigger aimed at the back wall opens the work's card | pass | pass |
| EXIT VR ends the session | pass | pass |
| VR can be entered again | pass | pass |
| The headset's own exit ends the session | pass | pass |
| No page or console errors | pass | pass |

24 of 24 checks pass. Headset views, new walls against old: looking ahead, after stepping 0.5 m
sideways (the walls are taken again), turned 90 degrees, and after leaving and entering again. They
differ on average by about 1 step of 255 (up to 4.8 after re-entering), from the drifting dust and
floor sparkle. The walls match by eye in every view. With the card open the frames differ more,
because the card was caught at a different point of its fade-in.

## Not tested

A real VR headset, or the frame rate in one. In VR both eyes share one picture of each wall, so the
sheen is the same in both.
