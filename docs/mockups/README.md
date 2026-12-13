# Mockups: Jontro system v1

Static reference pages for the locked visual system (D-029), wired together as a click-through prototype. Open `index.html` (the home page) in a browser, or serve the repo with any static server (for example Live Server on port 5500).

How to click through:
- The logo goes home. "All tools" opens the menu. The search field, or the `/` key, opens search results. `Esc` or a click on the dimmed page closes the menu or search and goes home.
- Tool links go to the drawn pages: Compress PDF and Crop image. Breadcrumbs go back to the category on the home page.
- The theme switch flips between light and dark on Home, Compress and Crop. Dark pages link to dark pages where one exists.
- A link to a page that is not drawn shows a short note instead.

`proto.js` holds all the wiring. It is not product code. Fonts load from Google Fonts here only; the real site self-hosts them (M0).

These are pictures of the target, not code to copy. Build the real components from `../DESIGN.md` and `tokens.css`.

| Page | File |
|---|---|
| Home, light | `index.html` |
| Home, dark | `index-dark.html` |
| All tools menu open (over Merge PDF) | `menu.html` |
| Search results (over Merge PDF) | `search.html` |
| Crop image | `crop.html` |
| Crop image, dark | `crop-dark.html` |
| Compress PDF (with working, done and error states) | `compress.html` |
| Compress PDF, dark | `compress-dark.html` |

**Updated after M4 step 8b (13 December 2026).** Every page has the site's footer line (D-130), leads without the "nothing is uploaded" sentence and the Limits line in ink (D-132). Three mockups were removed: `merge.html`, `pages.html` (Split PDF) and `organize.html`. For the basic tool page, the page grid (D-133) and Organize's page actions, the site and `DESIGN.md` are the reference now.

**Kept differences.** The site differs from these pictures on purpose in a few places:
- "Coming in vN" labels are grey, not in the category ink.
- The theme icon is a half circle, not a sun.
- Compress PDF keeps the input tray and side panel layout; the full-width level cards are not built (D-129).
- There is no Related tools row yet (D-122).
- The crop box has 4 corner handles, not 8 (D-134).
- Crop image has no "Save as" list. The format sits in the Output group (D-129).
- A protected PDF shows the message only, with no "Unlock this PDF first" button.
- The mockup logs and privacy wording show a page view count. The site has no analytics (D-144).

- `tokens.css`: every colour token for light and dark, as CSS custom properties. The site uses a copy in `apps/site/src/styles/tokens.css`, mapped to Tailwind utilities in `global.css`. A token change updates `DESIGN.md`, this file and the site copy.
- Sample files, sizes and the photo are made up.
- The full design canvas, with the rejected directions A, B, D and E, lives in a private Claude artifact ("Jontro: three visual directions").
