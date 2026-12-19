# Catalog v21 check against the gallery data

**Date:** 12 December 2026
**Catalog:** `First-Light-Commentaries-v21.md`. Its own header says Round 8, 2026-12-02, 60 works.
**Gallery data:** `src/data/first-light.json` on `dev` before this change, which is Booklet v10 (2026-11-13) plus
the three Week 9 changes.

## Result

The gallery data was still Booklet v10. None of v21's Rounds 3–8 had reached it.

| What was checked | Mismatches |
|---|---|
| Works in the show | 58 in the gallery, 60 in v21. **#102 and #103 are missing.** |
| English titles | 24 of 58 |
| Korean titles | 24 of 58 |
| Credits (student / completed by) | 58 of 58. All Round 6 spellings are in abbreviated form ("Juyoung K."), and some works have a different person. |
| Rooms | 5 works in the wrong room (Round 4 and Round 5 moves). Room 6 was still named "Faces, Skies & Light" (now "Skies & Light"). |

**Not compared:** the curator's notes, medium lines and alt text. The gallery does not show them.

## What changed in the data (branch `fix/week10-stale-count`)

- **Titles, Korean titles and credits:** all 58 works are set to v21, read from each entry's heading and
  Student / Completed by line. After the change, the same script reports 0 mismatches, apart from #4 (see
  below).
- **Room moves:** #19 → 2, #37 → 2, #69 → 3, #87 → 4, #91 → 6. Room 6 is renamed "Skies & Light".
- **#101** now has a completer (Soohyun B. with the help of AI), so it is no longer shown as an
  original work.
- **Catalog field:** `booklet` is now "Curator Commentaries v21, 2026-12-02". The pass logs print this
  field, so from now on they name v21.
- **Room counts:** now 8/5/7/4/6/4/7/12/4/1 = 58. With #103 in Room 3 and #102 in Room 6, they become
  8/5/8/4/6/5/7/12/4/1 = 60, which matches v21.

## Decisions (Gongju, 17 December 2026)

1. **#102 and #103:** there are no image files yet. The live hall stays at the 58 synced works, and
   the page description says "58 works", which matches the live site. The count becomes 60 once the
   images are supplied. The filenames needed are listed in `week11.md`.
2. **Round 3 images:** a new image is not confirmed for any of the 18 revised works, so the gallery keeps
   the current images. The 18 works and their current images are listed in `week11.md`, to check with
   Angela.
3. **Room counts:** the gallery follows **8/5/8/4/6/5/7/12/4/1 = 60**, which is what applying the Round 4
   and Round 5 moves gives. Today the 58 works stand at 8/5/7/4/6/4/7/12/4/1. #103 goes to Room 3 and #102
   to Room 6.

   The other line under Round 5 in v21, **8/5/8/3/6/4/7/14/4/1, is superseded.** It still counts #87 and
   #91 in Room 8, before the Round 5 moves.

## Notes on v21's wording

- **#4:** the v21 heading puts the Korean first: "기억 나무 (Memory Tree, after Jean-Michel Basquiat)". The
  gallery shows "Memory Tree (after Jean-Michel Basquiat)" with "기억 나무" as the Korean title.
- **#83:** the new title "Merchants of the Red Strait" still carries the old Korean title, 낙타 바다 전쟁
  ("Camels, Sea, War"). The gallery shows it as written in v21.

## English titles

| # | Gallery (v10) | v21 |
|---|---|---|
| 1 | Nature | Firefly Lights Flowing in the Rain |
| 2 | Fish | Hands, Mom, and a Fish |
| 3 | Tree | The Tree That Grows Stars |
| 4 | Tree (after Jean-Michel Basquiat) | Memory Tree (after Jean-Michel Basquiat) |
| 5 | Mixed Drawing | Wheel Mix |
| 6 | Tree (after Jean Dubuffet) | The Secret Chamber of My Heart |
| 7 | Math | Traces of Light |
| 9 | Self Portrait | The Unbroken Day: The Birthday That Never Was |
| 10 | Scribble | Portrait of October 28, Beyond the Wall of Time |
| 16 | Eundae's Tower of Babel | Eundae’s Tower of Babel |
| 18 | Exploding Joy 2 | Exploding Joy |
| 21 | Joy Before Words 1 | Joy Before Words |
| 24 | Rendezvous of Unreachable Hearts | Rendezvous of Hearts Yet to Connect |
| 25 | The Babel Tower Rebuilt in Dialects (1) | Babel Rebuilt in Many Tongues |
| 31 | Embrace in Red | Imperfect Symmetry, Complete Embrace |
| 35 | Paper and Crayon Bouquet | Bare-Faced Blooms |
| 50 | Waves of Light | The Wave That Became a Star |
| 69 | The Castle Across the Water | The Golden Passage Born of Emptiness |
| 83 | Camels, Sea, War | Merchants of the Red Strait |
| 87 | Flames and the Staff | Melody of Burning Silence |
| 89 | Jacob and Esau's Reconciliation | One Shared Crayon, Two Divided Lands: A Prayer for Brothers |
| 93 | Angel | The Dreaming Angel |
| 100 | Orange Bunny | Our Cozy Home Above a Field of Yellow Flowers |
| 101 | The World As I See It | The World I See |

## Korean titles

| # | Gallery (v10) | v21 |
|---|---|---|
| 1 | 자연 | 빗속에 흐르는 반딧불빛 |
| 2 | 물고기 | 손, 엄마, 물고기 |
| 3 | 나무 | 별이 열리는 나무 |
| 4 | 나무 | 기억 나무 |
| 5 | 그림 믹스 | 바퀴 믹스 |
| 6 | 나무 | 애정하는 당신 |
| 7 | 수학 | 빛의 궤적 |
| 10 | 낙서 | — |
| 12 | — | 감당하는 얼굴 |
| 13 | — | 천사의 스윙 |
| 15 | — | 경계 없는 포용 |
| 16 | — | 은대의 바벨탑 |
| 18 | — | 폭발하는 기쁨 |
| 19 | I'm 은대 | 나는 은대야 |
| 20 | — | 괜찮아, 지금 이대로 |
| 21 | — | 말보다 먼저 오는 기쁨 |
| 24 | — | 닿지 못한 마음들의 랑데뷰 |
| 25 | — | 방언으로 다시 쌓아올린 바벨탑 |
| 35 | — | Bare Face 화분 |
| 85 | 노아의 방주 | 노아의 방주 2 |
| 87 | 불꽃과 오선지 | 타오르는 침묵의 선율 |
| 89 | 야곱과 에서의 화해 | 크레파스 하나, 갈라진 땅: 형제의 화해를 위한 기도 |
| 93 | 천사 | — |
| 100 | 주황 토끼 | 노란 꽃밭 위, 우리의 아늑한 집 |

## Credits

| # | Gallery (v10): student / completed by | v21: student / completed by |
|---|---|---|
| 1 | Juyoung Kim / Bae Soo-hyun with the help of AI | Juyoung K. / Soohyun B. with the help of AI |
| 2 | Hyemin Lee / Bae Soo-hyun with the help of AI | Hyemin L. / Soohyun B. with the help of AI |
| 3 | Eundae Jung / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 4 | Jiwoo Jung / Min Lee with the help of AI | Jiwoo J. / Min L. with the help of AI |
| 5 | Hyundong Cho / Bae Soo-hyun with the help of AI | Hyundong C. / Soohyun B. with the help of AI |
| 6 | Jiwon Gu / Min Lee with the help of AI | Hyundong C. / Soohyun B. with the help of AI |
| 7 | Seokje Cheon / Bae Soo-hyun with the help of AI | Seokje C. / Soohyun B. with the help of AI |
| 8 | Hansol Choi / Bae Soo-hyun with the help of AI | Hansol C. / Soohyun B. with the help of AI |
| 9 | Juyoung Kim / Min Lee with the help of AI | Juyoung K. / Min L. with the help of AI |
| 10 | Seokje Cheon / Min Lee with the help of AI | Seokje C. / Min L. with the help of AI |
| 12 | Eundae Jung / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 13 | Jiwoo Jung / Bae Soo-hyun with the help of AI | Jiwoo J. / Soohyun B. with the help of AI |
| 15 | Eundae Jung / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 16 | Eundae Jung / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 18 | Hyemin Lee / Bae Soo-hyun with the help of AI | Hyemin L. / Soohyun B. with the help of AI |
| 19 | Eundae Jung / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 20 | Sokcho Welfare Center student / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 21 | Hyemin Lee / Bae Soo-hyun with the help of AI | Eundae J. / Soohyun B. with the help of AI |
| 23 | Sokcho Welfare Center student / Min Lee with the help of AI | Min L. / Min L. with the help of AI |
| 24 | Jiwoo Jung / Bae Soo-hyun with the help of AI | Jiwoo J. / Soohyun B. with the help of AI |
| 25 | Jiwoo Jung / Bae Soo-hyun with the help of AI | Jiwoo J. / Soohyun B. with the help of AI |
| 29 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Min L. with the help of AI |
| 30 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Min L. with the help of AI |
| 31 | Sokcho Welfare Center student / Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Min L. with the help of AI |
| 32 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Min L. with the help of AI |
| 33 | Sokcho Welfare Center student / Gongju & Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Gongju & Min L. with the help of AI |
| 35 | Sokcho Welfare Center student / Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Soohyun B. with the help of AI |
| 37 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 38 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 39 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 50 | Sokcho Welfare Center student / Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Scott A. with the help of AI |
| 61 | Sokcho Welfare Center student / Scott Alexander with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Scott A. with the help of AI |
| 63 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 69 | Sokcho Welfare Center student / Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Soohyun B. with the help of AI |
| 70 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 71 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Sruthi N. with the help of AI |
| 73 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Abhinav D. with the help of AI |
| 74 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Sarah P. with the help of AI |
| 77 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Sruthi N. with the help of AI |
| 82 | Sokcho Welfare Center student / Min Lee with the help of AI | Min L. / Min L. with the help of AI |
| 83 | Sokcho Welfare Center student / Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Min L. with the help of AI |
| 84 | Sokcho Welfare Center student / Min Lee with the help of AI | An EchoBloom Foundation art therapy participant / Min L. with the help of AI |
| 85 | Sokcho Welfare Center student / Min Lee with the help of AI | An EchoBloom Foundation art therapy participant / Min L. with the help of AI |
| 86 | Jiwoo Jung / Gongju & Min Lee with the help of AI | Jiwoo J. / Gongju & Min L. with the help of AI |
| 87 | Sokcho Welfare Center student / Min Lee with the help of AI | Hyundong C. / Min L. with the help of AI |
| 88 | Eundae Jung / Gongju & Min Lee with the help of AI | Eundae J. / Gongju & Min L. with the help of AI |
| 89 | Sokcho Welfare Center student / Min Lee with the help of AI | An EchoBloom Foundation art therapy participant / Min L. with the help of AI |
| 90 | Hyundong Cho / Min Lee with the help of AI | Hyundong C. / Min L. with the help of AI |
| 91 | Hyemin Lee / Gongju & Min Lee with the help of AI | Hyemin L. / Gongju & Min L. with the help of AI |
| 93 | Jiwoo Jung / Gongju & Min Lee with the help of AI | Jiwoo J. / Gongju & Min L. with the help of AI |
| 94 | Eundae Jung / Gongju & Min Lee with the help of AI | Eundae J. / Gongju & Min L. with the help of AI |
| 95 | Seokje Cheon / Min Lee with the help of AI | Seokje C. / Min L. with the help of AI |
| 96 | Sokcho Welfare Center student / Min Lee with the help of AI | Eundae J. / Min L. with the help of AI |
| 97 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 98 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 99 | Sokcho Welfare Center student / Alysia Kim with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Alysia K. with the help of AI |
| 100 | Sokcho Welfare Center student / Min Lee with the help of AI | A Sokcho Disability Welfare Center art therapy participant / Min L. with the help of AI |
| 101 | Jung Joon Ui / — | Junui J. / Soohyun B. with the help of AI |

## Rooms

| # | Gallery room | v21 room |
|---|---|---|
| 19 | 3 | 2 |
| 37 | 6 | 2 |
| 69 | 7 | 3 |
| 87 | 8 | 4 |
| 91 | 8 | 6 |
