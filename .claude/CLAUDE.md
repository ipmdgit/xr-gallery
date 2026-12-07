# Working guidelines — xr-gallery

EchoSphere / EchoBloom WebXR gallery for **First Light** (58 works, 10 rooms). Three.js + TypeScript + Vite,
client-only: no backend, no API. Background is in `README.md` and `docs/`. Read them only when a task needs them.

## Scope
- v1 scope = the flows in `docs/v1-end-to-end-check.md`: landing → mood → rooms → label → LIST / TOUR / PHOTO / VR.
- Polish what exists. No new features, content or 3D assets without asking first.
- Never edit titles or credits in `src/data/first-light.json`.

## Design invariants
- Moods and colours: Warm `#f5b942`, Sad `#5aa9e6`, Calm `#9b7bd4`, Dynamic `#ff5a3c`.
- Copy: the gallery "senses the mood", never "detects emotions".
- The art is the brightest thing in the room. Nothing competes with it.
- Phone performance matters: no new lights or shadow casters, and stay within `docs/texture-budget.md`.
- Every UI change is checked at 390 px wide as well as on desktop.

## Git (fork → PR → review → merge)
Remotes: `origin` = `ipmdgit/xr-gallery` (read only, never push), `fork` = your own fork (all pushes go here).
1. `git fetch origin` and branch off the latest `origin/dev` as `polish/<topic>`. One concern per branch, and keep PRs small.
2. Make the change, commit, then run the checks below (plus any light tests).
3. `git push fork polish/<topic>`.
4. Open a PR: fork's `polish/<topic>` → `ipmdgit/xr-gallery` `dev`. Opening it changes nothing in `dev`.
5. The maintainer (Jason) reviews and merges, or asks for changes (push more commits to the same branch).
- Never commit to `dev` or `main` directly, and never force-push to a branch that has an open PR.

## Before every PR
1. `npx tsc --noEmit`
2. `npm run build`
3. Manual pass at 1440×900 and 390×844, written into the PR description.
Tests are optional and should stay light (there is no test harness yet).

## Running
`npm run dev` (there is no `start` script). `?perf` shows the perf readout. `#room-3` / `#work-18` are deep links.
To see the landing screen again: use incognito, or clear the `echosphere:*` localStorage keys.

## How we communicate (fewer prompts)
**Claude:**
- For a change touching more than one file, give a 3–5 line plan and then act. Smaller fixes: just do them.
- Batch questions into one ask. Don't ask what the code or these notes already answer.
- After every change, give a brief list of what changed (file + one line each), then what was verified and what's left.
- Cite `file:line`.

**You:**
- Give tasks as *where + what's wrong + what you want* (e.g. "Room 3, phone: label covers the art, should sit lower").
- Say "go" to skip the plan step.

## Change log
`.claude/keenan-changelog.md` has a **timeline** of major code changes (date, commit, branch, files), so we can trace
when code changed, plus one entry per PR. Update it after each commit with a major change and each PR (opened or merged).
Don't open the file otherwise.
