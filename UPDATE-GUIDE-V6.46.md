# V6.46 — Portfolio maintenance guide

All gallery, featured carousel, and collection cover image references are controlled by **portfolio-data.json**.

1. Put your new image in `assets/art/` (e.g. `francisco-lindor.png`).
2. Under `collections` → `sport-baseball`, add `["assets/art/francisco-lindor.png", "Francisco Lindor"]`.
3. Under `featured`, replace an existing image path with `"assets/art/francisco-lindor.png"`.
4. Under `covers` → `sport-baseball`, replace the **third** value with `"assets/art/francisco-lindor.png"`.
5. Save JSON, test using VS Code Live Server, and commit/push `portfolio-data.json` plus the new image.

**Important:** This archive starts from the previously supplied V6.45 ZIP, not your newer local VS Code changes. If you already added Francisco Lindor or other designs, copy those image files and the corresponding entries from your local project before replacing it.

V6.46 also keeps the Windows mouse cursor fix and adds the requested ALL PROJECTS underline and 24px Resume brand font. The unused `assets/carousel` directory has been excluded.
