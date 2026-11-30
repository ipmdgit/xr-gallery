# Final hall check, First Light

Ehtiram Shukurov, 29 November 2026. Checked on `dev` at 693ec4e (after #23).

## Problems found

1. **Poco frame rate is lower than last week.** About 45 fps standing in a room and about 40 when looking at a picture up close. Last week, on the same phone and before #23, it was 56 to 57 fps standing and about 40 up close, so the standing rate dropped. I have not tested what causes it.
   Steps: on the Poco X3 NFC in Chrome, open the gallery with `?perf` (dev server), stay in Room 1 without touching the screen and read the fps box.
2. **iPhone: PHOTO does not appear in the Photos app.** The picture downloads as a file. On the Poco it shows in the gallery app.
   Steps: on the iPhone, go to Room 8, tap PHOTO, then open Photos.

## Phones

Read from the `?perf` box on the dev server.

| Room | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Poco X3 NFC, standing | 45 | 45 | 45 | 45 | 45 | 45 | 45 | 45 | 45 | 45 |
| Poco X3 NFC, up close | 40 | 40 | 40 | 40 | 40 | 40 | 40 | 40 | 40 | 40 |
| iPhone | 59-60 | 59-60 | 59-60 | 59-60 | 59-60 | 59-60 | 59-60 | 59-60 | 59-60 | 59-60 |

All 10 rooms, fly-in, LIST and PHOTO in Room 8 worked on both phones, apart from the two points above. Neither phone had slow room loading or lag; the Poco felt a bit slower than the iPhone, but fine. On my laptop it ran at about 90 fps.

## npm run walk

Result: **PASS**. 232 picture files checked, 0 missing. No blank works, console errors or failed requests.

Peak wall-art GPU memory per room (headless Chromium):

| Room | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Whole walk |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Phone 390x844, MB | 18.7 | 11.8 | 12.4 | 11.0 | 16.9 | 15.5 | 18.1 | 21.3 | 16.0 | 4.3 | 21.3 |
| Desktop 1440x900, MB | 18.7 | 11.8 | 12.4 | 11.0 | 16.9 | 15.5 | 29.0 | 20.4 | 16.0 | 4.3 | 29.0 |

To check that it fails: with `dist/artwork/050.webp` removed it reports the missing file and exits with code 1.

Run it before a deploy with `npm run walk`. A first run needs `npx playwright install chromium`.
