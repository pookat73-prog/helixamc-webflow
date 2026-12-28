# 2026-12-28 — interim Chromium verification

**Mode:** Real Webflow staging pages loaded with measurement exclusion. The PR's pinned bootstrap was temporarily injected into two browser tabs, not the Webflow Designer/site. After measuring the original candidate, the existing native `sj_intro_frame` and common eye jump button class were applied locally to check the final class correction. No production publish or merge. No staging publish by this task (individual-page API returned HTTP 400 Invalid parameter: pageId). Both published staging routes resolve, but still serve earlier copy without the PR bootstrap.

| Comparison | Existing reference | Candidate, corrected |
|---|---|---|
| 1440px hero padding | Surgery/internal 131.04px vertical, 260px horizontal | both same |
| 390px hero padding | All three: 97.5px vertical, 31.2px horizontal | both same |
| 1440px shell and care card width | Surgery 901px shell, 427px card | both same |
| 390px shell/care card width | Imaging 313px shell; surgery aftercare card 335px | 313px; surgery-specific width correction is not loaded here |
| 1440px care card padding | 36px 34px 38px 34px | both same |
| 390px care card padding | 28px 24px 30px 24px | both same |
| Imaging process card | 32px 32px 28.8px 32px; width 432/313px | both same |
| H1 | Surgery/imaging 48px / 48px, ds-endendend | both same |
| Header | Desktop 43px / mobile 42px, same padding and class | both same |
| Footer | Same class, width, text and colors | both same |
| Horizontal overflow | 0px | 0px at both widths; actual document width 1425/375px with scrollbar |
| Section anchors | — | 5/5 eye, 4/4 dentistry valid; clicked safety/process and arrived at target top |
| Hidden headings | — | none in either candidate |
| Console | — | no error/warn captured by tab logs during candidate load |

Existing hero assets were not substituted; blank photo side is an intentional limitation pending approved specialty media. Actual route-specific CSS can differ between references even with identical class names; no new CSS was added to force matching. Browser-only preview is not a deployed staging build. WebKit and final immutable-commit verification are pending until the PR smoke job finishes.
