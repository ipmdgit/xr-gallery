# Week 11: launch-week checks, #102/#103 slots, Round 3 images

Jason Fang · 14–20 December 2026 · live site https://ipmdgit.github.io/xr-gallery/

## 1. Daily live checks

Each check is `npm run pass` on the live site, at desktop (1440×900) and phone (390×844, touch) size.

| Day | Result | Log |
|---|---|---|
| Mon 14 Dec | **Not run** | none |
| Tue 15 Dec | **Not run** | none |
| Wed 16 Dec | **Not run** | none |
| Thu 17 Dec | **Not run** | none. #31 was merged into `dev` this day (`61255f4`). |
| Fri 18 Dec | **Not run** | none |
| Sat 19 Dec | **PASS**, both sizes | `pass-2026-12-19.txt` |
| Sun 20 Dec | final full pass | `pass-2026-12-20.txt` |

Dec 14–18 were missed, and they are not backfilled: a log written today cannot show what the site did
on those days.

## 2. The live hall stays at 58

- **Count:** the live page description says "58 works", and the LIST shows 58 rows. The description is
  counted from `src/data/first-light.json` at build time, so it always matches the published data.
- **No placeholders:** #102 and #103 are not in the data, and they have no files on the live site (every
  path returns 404).

### Slots for #102 and #103

| | #102 | #103 |
|---|---|---|
| Title | The Universe That Began with a Yellow House | The Gift |
| Korean | 노란 집에서 시작된 우주 | 선물 |
| Room | 6, Skies & Light | 3, Heavenward |
| Student (v21 entry) | A Sokcho Disability Welfare Center art therapy participant | A Sokcho Disability Welfare Center art therapy participant |
| Completed by | Soohyun B. with the help of AI | Soohyun B. with the help of AI |
| **File needed** | **`102.jpg`** | **`103.jpg`** |

**What the image files need to be**
- **Format:** the final image as JPG (PNG is fine too), at full resolution, with a long edge of at least
  1024 px.
- **Where it goes:** `public/art/first-light/102.jpg` and `103.jpg`.

**What I make from each file:** nothing else is needed from Gongju for these.
- the wall texture `public/artwork/NNN.webp` and the LIST thumb `NNN-thumb.webp`, from `npm run artwork`
- the small thumb `public/art/first-light/thumbs/NNN.jpg`
- the data entry, with its aspect ratio

Then the description says "60 works" by itself.

**To confirm:** v21's Round 3 note names the artists as Kim Juyoung (#102) and Cheon Seokje (#103), but
both entries credit "A Sokcho Disability Welfare Center art therapy participant". I'll use the entry
unless told otherwise.

## 3. Angela's 18 Round 3 works: current images

Every image here is the old one. Each source file was last changed on 19 Nov and each web file on 22 Nov,
both before Round 3 (29 Nov). Each live `artwork/NNN.webp` is byte for byte the file in the repo. They
stay as they are until a replacement is confirmed.

Contact sheet of what the live site shows now: `images/round3-current-images.jpg`.

| # | Title (v21) | Room | Image on the live site | Old image? | Against v21's alt text |
|---|---|---|---|---|---|
| 1 | Firefly Lights Flowing in the Rain | 1 | `001.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 2 | Hands, Mom, and a Fish | 1 | `002.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 3 | The Tree That Grows Stars | 1 | `003.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 5 | Wheel Mix | 1 | `005.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 7 | Traces of Light | 1 | `007.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 8 | The Sea | 1 | `008.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 12 | A Face That Endures | 2 | `012.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 13 | Angel Swing | 3 | `013.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 15 | Boundaryless Embrace | 3 | `015.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 16 | Eundae’s Tower of Babel | 3 | `016.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 18 | Exploding Joy | 3 | `018.jpg` (19 Nov) | Yes | **Check with Angela.** v21 alt text says "filling the whole frame"; this image has a wide white border |
| 19 | I'm Eundae | 2 | `019.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 20 | It's Okay, Just As You Are | 3 | `020.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 21 | Joy Before Words | 3 | `021.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 24 | Rendezvous of Hearts Yet to Connect | 4 | `024.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 25 | Babel Rebuilt in Many Tongues | 4 | `025.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 35 | Bare-Faced Blooms | 5 | `035.jpg` (19 Nov) | Yes | Matches the v21 alt text |
| 101 | The World I See | 10 | `101.jpg` (19 Nov) | Yes | Matches the v21 alt text |

## 4. Final pass, 20 December

See `pass-2026-12-20.txt` and the 20 Dec entry in `fix-log.md`.

## Also this week

- **#31 is merged into `dev`** (`61255f4`, 17 Dec). Before that, the room transitions were live but not
  in `dev`. Now `dev` builds exactly the live bundle (`index-C06ByKGH.js`), so the next publish keeps
  them.
- **`catalog-v21-check.md`** records Gongju's 17 Dec decisions:
  - the 8/5/8/4/6/5/7/12/4/1 room mapping, with the other list marked superseded
  - the hall stays at 58 works
  - the current images are kept
