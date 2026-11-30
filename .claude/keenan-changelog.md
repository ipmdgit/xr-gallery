# Keenan's change log

Only changes made by Keenan (with Keer) on top of upstream `dev`, newest first.
To see exactly what a PR changed: `git diff dev...<branch>`, or the PR's "Files changed" tab.
To see what a timeline commit changed: `git show <commit>`.

## Timeline (major code changes, newest first)

| Date | Commit | Branch | Files | Change |
|---|---|---|---|---|
| 2026-11-30 | `9ca7770` | polish/room-transitions | main.ts, style.css | Room changes paced by mood |
| 2026-11-30 | `fd1805c` | polish/camera-bounds | main.ts | Soft, eased limit near walls |
| 2026-11-30 | `1d5a3ef` | polish/list-panel | style.css | LIST as a full-height desktop sidebar |
| 2026-11-29 | `92fa14b` | polish/room-transitions | main.ts, style.css | Walk-through room transition |
| 2026-11-29 | `8415783` | polish/list-panel | style.css | LIST aligned, bold sections |
| 2026-11-29 | `306909b` | polish/room-sign | hall.ts | Room title in Palatino |
| 2026-11-29 | `2904369` | polish/mood-motion | mood.ts, wisps.ts | Mote direction per mood |
| 2026-11-29 | `7493276` | polish/mood-motion | mood.ts, journey.ts, wisps.ts, main.ts | Motion profile per mood |
| 2026-11-29 | `42e314b` | polish/room-sign | main.ts | Picture rail in mood colour |
| 2026-11-29 | `fdfb11a` | polish/room-sign | journey.ts | Square floor pools |
| 2026-11-29 | `88539d6` | polish/mood-motion | journey.ts, wisps.ts, main.ts | Dynamic mood breathing and speed |
| 2026-11-29 | `8e0feb7` | polish/room-sign | hall.ts | Bold title, rectangular picture lights |
| 2026-11-29 | `ef9d8f8` | polish/exit-artwork | main.ts | Picked work centred, clear of label |
| 2026-11-29 | `debcb8c` | polish/camera-bounds | main.ts | Orbit carries on past walls |
| 2026-11-29 | `0ad2671` | polish/room-sign | hall.ts, main.ts | Room title panel |
| 2026-11-29 | `519d5dc` | polish/exit-artwork | main.ts, plaque.ts, style.css | Larger wall label |
| 2026-11-29 | `9ba3e4e` | polish/camera-bounds | main.ts | Camera kept inside the room |
| 2026-11-29 | `65f925c` | polish/exit-artwork | main.ts, plaque.ts, style.css | Back to room on the label |

## PR entries

Entry format:

```
## YYYY-MM-DD · polish/<branch> · PR #N (open | merged | closed)
**Why:** one line
**What changed:** bullets, with file paths
**Verified:** tsc ✓ build ✓ · manual: desktop / 390 px notes
```

---

## 2026-11-30 · polish/room-transitions · [PR #31](https://github.com/ipmdgit/xr-gallery/pull/31) (open)
**Why:** Room changes were a hard fade-and-cut.
**What changed:**
- Walk-through: drift forward as it dims, settle back on arrival, then fly to the work
- Paced by mood (Sad slowest, Dynamic quickest); VR and reduced motion get a fade only
- `src/main.ts`, `src/style.css`; merge note shared with #27
**Verified:** tsc ✓ build ✓ · manual: checked by Keenan as it was built, desktop + 390 px (DevTools); no VR headset or real phone

## 2026-11-30 · polish/list-panel · [PR #30](https://github.com/ipmdgit/xr-gallery/pull/30) (open)
**Why:** LIST edges did not line up and it floated like a separate window.
**What changed:**
- One 8 px left edge; bold room headings with hairlines; semibold titles
- Full-height right sidebar on desktop
- `src/style.css`
**Verified:** tsc ✓ build ✓ · manual: checked by Keenan as it was built, desktop + 390 px (DevTools); no VR headset or real phone

## 2026-11-29 · polish/mood-motion · [PR #29](https://github.com/ipmdgit/xr-gallery/pull/29) (open)
**Why:** Moods changed colour but not how the room moves.
**What changed:**
- Per-mood breathing for the floor pools and per-mood pace and direction for the motes (Calm rises, Sad sinks, Dynamic scatters, Warm steady)
- `src/gallery/mood.ts`, `journey.ts`, `wisps.ts`, `src/main.ts`
**Verified:** tsc ✓ build ✓ · manual: checked by Keenan as it was built, desktop + 390 px (DevTools); no VR headset or real phone

## 2026-11-29 · polish/room-sign · [PR #28](https://github.com/ipmdgit/xr-gallery/pull/28) (open)
**Why:** The room title floated as bare text, and the lights were round.
**What changed:**
- Title on a mood-tinted board, bold Palatino
- Rectangular picture lights, square floor pools, mood-coloured picture rail
- `src/gallery/hall.ts`, `journey.ts`, `src/main.ts`
**Verified:** tsc ✓ build ✓ · manual: checked by Keenan as it was built, desktop + 390 px (DevTools); no VR headset or real phone

## 2026-11-29 · polish/camera-bounds · [PR #27](https://github.com/ipmdgit/xr-gallery/pull/27) (open)
**Why:** The camera could leave the room and show it from outside.
**What changed:**
- Camera and target kept in the room; the orbit eases in softly near walls
- `src/main.ts`; merge note shared with #31
**Verified:** tsc ✓ build ✓ · manual: checked by Keenan as it was built, desktop + 390 px (DevTools); no VR headset or real phone

## 2026-11-29 · polish/exit-artwork · [PR #26](https://github.com/ipmdgit/xr-gallery/pull/26) (open)
**Why:** There was no clear way back out of a painting, and the label was small.
**What changed:**
- Back to room button; ×/Esc glide back; tap on empty space resets state
- Label 1.25× desktop / 1.05× phone; work centred and clear of the label
- `src/main.ts`, `src/gallery/plaque.ts`, `src/style.css`
**Verified:** tsc ✓ build ✓ · manual: checked by Keenan as it was built, desktop + 390 px (DevTools); no VR headset or real phone

## 2026-11-29 · polish/workflow-notes · [PR #25](https://github.com/ipmdgit/xr-gallery/pull/25) (open)
**Why:** Shared working rules, plus a record of our changes, to keep sessions short and the reviews clear.
**What changed:**
- Added `.claude/CLAUDE.md`: scope, design invariants, git flow, pre-PR checks, communication rules.
- Added `.claude/keenan-changelog.md` (this file), with a timeline of major code changes and per-PR entries.
**Verified:** docs only, no runtime change.
