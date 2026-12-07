# Final hall check, First Light

Ehtiram Shukurov, 29 November 2026, updated 1 December 2026. Checked on `dev` at 693ec4e (after #23).

## Problems found

1. **The Poco is a few fps slower after #23.** Measured on the built site (`npm run build`, `npm run preview`) at both commits, with the same small fps counter added to each build:

   - Standing in a room: 45 to 50 before (c154dda), 43 to 45 or a little less after (693ec4e).
   - Viewing a picture: 40 to 45 before, 39 to 40 after.
   - Viewing in Room 8: 37 to 38 before, 37 after.

   The 56 to 57 fps I read the week before was on the dev server, so it is not comparable. Which part of #23 costs the time, and the numbers with the fix, are in [week9-frame-rate.md](week9-frame-rate.md).
   Steps: build both commits, open each on the Poco in Chrome, stay in Room 1 without touching the screen and read the fps.
2. **iPhone: PHOTO does not appear in the Photos app.** The picture downloads as a file. On the Poco it shows in the gallery app.
   Steps: on the iPhone, go to Room 8, tap PHOTO, then open Photos.

## Phones

Read from the `?perf` box on the dev server, at 693ec4e. The 10 rooms were very similar.

- Poco X3 NFC: about 45 fps standing, 38 to 40 up close.
- iPhone: 59 to 60 fps.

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
