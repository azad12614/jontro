# Mockups: Jontro system v1

Static reference pages for the locked visual system (D-029), wired together as a click-through prototype. Open `index.html` (the home page) in a browser, or serve the repo with any static server (for example Live Server on port 5500).

How to click through:
- The logo goes home. "All tools" opens the menu. The search field, or the `/` key, opens search results. `Esc` or a click on the dimmed page closes the menu or search.
- Tool links go to the drawn pages: Merge PDF, Split PDF, Organize pages, Compress PDF and Crop image. Breadcrumbs go back to the category on the home page.
- The theme switch flips between light and dark on Home, Compress and Crop. Dark pages link to dark pages where one exists.
- A link to a page that is not drawn shows a short note instead.

`proto.js` holds all the wiring. It is not product code. Fonts load from Google Fonts here only; the real site self-hosts them (M0).

These are pictures of the target, not code to copy. Build the real components from `../DESIGN.md` and `tokens.css`.

| Page | File |
|---|---|
| Merge PDF | `merge.html` |
| Home, light | `index.html` |
| Home, dark | `index-dark.html` |
| All tools menu open | `menu.html` |
| Search results | `search.html` |
| Crop image | `crop.html` |
| Crop image, dark | `crop-dark.html` |
| Compress PDF (with working, done and error states) | `compress.html` |
| Compress PDF, dark | `compress-dark.html` |
| Split PDF with the page list (one column in a scroll box, M2 step 5c) | `pages.html` |
| Organize pages: chosen pages and the action panel (M2 step 6c) | `organize.html` |

- `tokens.css`: every colour token for light and dark, as CSS custom properties. The site uses a copy in `apps/site/src/styles/tokens.css`, mapped to Tailwind utilities in `global.css`. A token change updates `DESIGN.md`, this file and the site copy.
- Sample files, sizes and the photo are made up.
- The full design canvas, with the rejected directions A, B, D and E, lives in a private Claude artifact ("Jontro: three visual directions").
