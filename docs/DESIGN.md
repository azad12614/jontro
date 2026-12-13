---
name: Jontro
description: Browser-only PDF and image tools, built like a sturdy machine that shows its own network log.
colors:
  ground: "#E4E7E2"
  panel: "#F6F7F4"
  sunk: "#FFFFFF"
  ink: "#1A1D1B"
  muted: "#4A4F4B"
  line: "#1A1D1B"
  line-soft: "#A9AEA9"
  field: "#6B706C"
  disabled: "#7A7F7B"
  key: "#F2A900"
  key-hover: "#FFBA1A"
  key-edge: "#A87500"
  on-key: "#1A1D1B"
  pdf: "#1F4D8F"
  image: "#8A4B00"
  dev: "#5B3FA0"
  math: "#8A1F5C"
  office: "#0F6670"
  link: "#0B5C8A"
  focus: "#0B5C8A"
  focus-on-dark: "#F2A900"
  error: "#B3261E"
  error-bg: "#FBEDEB"
  ok: "#1E6B3F"
  header-bg: "#1A1D1B"
  header-fg: "#E8EBE6"
  header-muted: "#AEB6AF"
  mat: "#1A1D1B"
  log-bg: "#101311"
  log-line: "#3A403B"
  log-text: "#C9D1CB"
  log-muted: "#A3ADA6"
  log-ok: "#7EE2A8"
  log-link: "#FFC93D"
  log-strong: "#FFFFFF"
  header-edge: "#6B706C"
  header-edge-soft: "#4A514C"
  header-field: "#0D0F0E"
  dark-ground: "#121513"
  dark-panel: "#1B1F1C"
  dark-sunk: "#0D0F0E"
  dark-ink: "#E8EBE6"
  dark-muted: "#AEB6AF"
  dark-line: "#8A928B"
  dark-line-soft: "#4A514C"
  dark-disabled: "#7D857F"
  dark-key-edge: "#C98F00"
  dark-pdf: "#86AEEA"
  dark-image: "#E0A24A"
  dark-dev: "#B9A2F0"
  dark-math: "#F08AC0"
  dark-office: "#6CCFD6"
  dark-link: "#8CC4F0"
  dark-error: "#FF8A80"
  dark-error-bg: "#2A1715"
  dark-ok: "#7EE2A8"
  dark-header-bg: "#0B0D0C"
typography:
  display:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "clamp(3rem, 6.5vw, 4.75rem)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.02em"
  headline:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.04em"
  wordmark:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "1.5625rem"
    fontWeight: 700
    letterSpacing: "0.12em"
  title:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0.05em"
  numeral:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
  result:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "4rem"
    fontWeight: 700
    lineHeight: 1
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  numeral-cell:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1
  item:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
  control:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.2
  small:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
  lead:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.1em"
  data:
    fontFamily: "Chivo Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
  bangla:
    fontFamily: "Hind Siliguri, Noto Sans Bengali, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
rounded:
  none: "0px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
  s8: "64px"
components:
  button-key:
    backgroundColor: "{colors.key}"
    textColor: "{colors.on-key}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "56px"
  button-key-hover:
    backgroundColor: "{colors.key-hover}"
  button:
    backgroundColor: "{colors.sunk}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-icon:
    backgroundColor: "{colors.sunk}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    size: "44px"
  chip:
    backgroundColor: "{colors.sunk}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.panel}"
  input:
    backgroundColor: "{colors.sunk}"
    textColor: "{colors.ink}"
    typography: "{typography.data}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "44px"
  tool-box:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.none}"
    padding: "20px"
  network-log:
    backgroundColor: "{colors.log-bg}"
    textColor: "{colors.log-text}"
    typography: "{typography.data}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  header:
    backgroundColor: "{colors.header-bg}"
    textColor: "{colors.header-fg}"
    height: "64px"
  header-search:
    backgroundColor: "{colors.header-field}"
    textColor: "{colors.header-fg}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    height: "44px"
  category-band:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.none}"
---

<!-- Built from the approved mockups (design canvas, row C "Jontro system v1") before any app code existed, and kept in step with the site since. Last revised in M4 step 8b (D-128 to D-133). The sidecar `.impeccable/design.json` is older: refresh it with /impeccable document. -->

# Design System: Jontro

## Overview

**Creative North Star: "The Bench Instrument"**

Jontro is যন্ত্র, a machine. Every page is the front panel of a sturdy bench instrument: a black top rail, a flat enamel face, heavy square frames around the parts you operate, one amber key that makes it go, and a readout that shows what it did. The instrument is honest by construction. Its network log sits on the panel and shows every request the page makes, so the privacy claim is a reading, not a slogan.

The system is for Operate surfaces first: a visitor arrives from a search, does one job on a sensitive file, and leaves. Precision and restraint carry the brand. Character lives in the condensed caps, the 3px frames, the big numerals, the amber key and the log, never in decoration. Density is medium: tool pages fit the whole job in one desktop viewport.

Light is the default theme because the use scene is a daytime desk task on a laptop. The dark theme follows the system setting and is composed on its own, not inverted.

**Key Characteristics:**
- Square corners everywhere (0px). Frames are 3px ink for the operated parts, 1px for quiet groups.
- One amber key per screen. Amber means "do the job" and nothing else on light surfaces.
- Condensed caps for titles and numerals, a plain grotesk for reading, mono only for data (sizes, pages, file names, the log).
- The network log is the signature part and appears on every tool page in the same slot.
- Photos sit on a near-black mat so their colours read true in both themes.

## Colors

A quiet enamel neutral with a black rail, one safety-amber key, and one ink per tool category.

### Primary
- **Safety Amber Key** (key): the primary action button only, plus the brand mark and the active nav underline on the black header. On dark surfaces it is also the focus ring.
- **Key Edge** (key-edge): the 6px bottom edge of the key, so it reads as a physical key. Never a text colour.

### Secondary (category inks)
Each tool category owns one ink. It colours that category's heading rule, numerals and plain category name, never a fill or a box. Light values are listed; each has a `dark-` twin for the dark theme (dark-pdf, dark-image, dark-dev, dark-math, dark-office).
- **Document Blue** (pdf): PDF tools. Also the merge order numerals.
- **Darkroom Bronze** (image): image tools.
- **Terminal Violet** (dev): developer tools, from v2.
- **Ledger Plum** (math): math and utilities, from v3.
- **Office Teal** (office): Office conversion, from v4.

### Tertiary
- **Signal Blue** (link): links and the focus ring on light surfaces.
- **Pass Green** (ok): the result size on Done. **Fault Red** (error) with **Fault Wash** (error-bg): error states.

### Neutral
- **Enamel** (ground): the page.
- **Face Plate** (panel): inside frames and cards.
- **White Well** (sunk): inputs, buttons and option tiles, the things you touch.
- **Carbon** (ink, line): text and every heavy frame.
- **Graphite** (muted): secondary text, labels, meta.
- **Field Grey** (field): input borders. **Soft Rule** (line-soft): row dividers and disabled borders.
- **Rail** (header-bg) with **Rail Text** (header-fg): header and footer.
- **Mat** (mat): the frame behind photos.
- **Log colours** (log-*): the network log, identical in both themes.

### Named Rules
**The One Key Rule.** Amber fills exactly one control per screen state: the primary action. Selected chips, links, progress and focus on light surfaces never use amber.

**The Proof Colour Rule.** Green appears in the log and on the Done result only. It means "verified", so it is never decoration.

**The Category Ink Rule.** Each category has one ink. The ink always travels with the category's written name (a heading, a group label, or the plain name under a tool), so colour is never the only cue. No boxed or pill-shaped category tags. A new category gets a new ink only after it passes 4.5:1 on ground, panel and white in light, and on ground and panel in dark.

## Typography

**Display Font:** Barlow Condensed (with Barlow, sans-serif)
**Body Font:** Barlow (with system-ui)
**Label/Mono Font:** Chivo Mono, for data only
**Bangla:** Hind Siliguri, for Bangla text drawn by Watermark and Add text (the header and footer have no Bangla since D-087 and D-130)

**Character:** Condensed caps read like the engraved labels on a machine face. Barlow keeps reading calm. Mono is reserved for real measurements, so a monospace line always means "this is data".

### Hierarchy
- **Display** (700, clamp 48 to 76px, 0.95): the tool name, one per page, uppercase.
- **Headline** (700, 30px, 1.1): section titles on the home page, uppercase, with a 3px rule under in the section's category ink.
- **Title** (700, 22px): state panel titles (Working, Done, Error) and the key's label, uppercase.
- **Numeral** (700, 44px): order numbers on merge rows. **Numeral cell** (700, 40px): the numbers in category band cells. **Result** (700, 64px): the Done size.
- **Lead** (400, 19px, 1.5): the one sentence under the tool name, max 62ch.
- **Body** (400, 16px, 1.5): everything else, max 65 to 75ch.
- **Item** (600, 17px): tool names in band cells, file names in lists.
- **Control** (600, 15px): header buttons, header search and small buttons.
- **Small** (400, 14px, 1.4): one-line tool descriptions, help text and category names under a tool.
- **Label** (600, 13px, 0.1em, uppercase): field and group labels.
- **Data** (400, 13px, mono): sizes, page counts, dimensions, file names in fields, the log.

### Named Rules
**The Mono Means Data Rule.** Monospace sets only measurements, file names in inputs and the log. Never headings, never body copy.

**The Numerals Rule.** Big numerals mark order (merge rows) or a fixed index (the tool list). Results use the Result size, not a numeral style.

## Layout

A single centred column, max 1240px, 24px side padding. A "Skip to content" link comes first and shows only when the keyboard reaches it. Tool pages follow one order: title, lead, the tool, a limits line attached to it, the network log, then the how-to and the "Stays on your device" box. The lead says what the tool does; only that box says nothing is uploaded (D-132). On desktop the tool splits into a work area (flex basis 560 to 600px) and the side panel (basis 300px). Both stack below 960px, so nothing overlaps on a phone.

Spacing uses an 8px rhythm with a 4px half step (s1 to s8). Groups inside a frame use 16 to 18px gaps. Sections use 40 to 48px. Every control is at least 44px tall.

The home page must hold about 190 tools by v4, so it never lists every tool at once. Order: title and lead, the log strip (search is the header field only, D-124), a "Most used" band of 8 tools (same heading, 3px frame and ruled cells as a category band, with the category name in its ink under each tool instead of a numeral), then one full-width band per category, stacked in roadmap order. A band shows its first 8 tools as two rows of four numbered cells and a "See all N tools" link to the category page. In v1.x only PDF and Image are bands. Categories that are not built yet (Developer v2, Math v3, Office v4) follow as slim dashed rows with "Coming in vN" and no links. Adding a category adds one band and one menu column; nothing else moves, and bands never sit side by side.

Tool pages carry a breadcrumb (category / tool) above the title and, from v1.x (D-122), a "Related tools" row at the end, so every page links sideways as the catalogue grows.

### Named Rules
**The Room To Grow Rule.** No surface may list categories or tools as fixed top-level links. The header holds exactly: brand, the All tools menu, search, How privacy works, and the theme switch. Growth happens inside the menu, the search and the category pages.

## Elevation & Depth

Flat. There are no shadows. Depth comes from three things: the black rail above the face, the 3px frames, and the White Well fill of touchable controls against the Face Plate. The amber key has a 6px darker bottom edge that collapses to 2px on press, which is a border, not a shadow.

### Named Rules
**The Flat Panel Rule.** No box-shadow anywhere, including hover. If something needs to stand out, give it a heavier frame or the key colour.

## Shapes

Square corners only (0px), including inputs, chips and focus rings. Frames come in two weights: 3px for the operated parts (tool frame, state panels, tool index, log) and 1px for rows, options and quiet groups. Do not nest 3px frames. The only round shapes are the brand mark, the log's live dot, and the circle crop preview.

## Components

### Buttons
- **Shape:** square (0px).
- **Key (primary):** amber fill, carbon label in condensed caps 21px, 2px carbon frame, 6px Key Edge bottom, 56px tall. Hover lightens to key-hover. Press drops the bottom edge to 2px. Disabled: Face Plate fill, disabled text, soft frame.
- **Button (secondary):** White Well fill, 2px carbon frame, 15px semibold, 44px tall, optional 16px icon.
- **Icon button:** 44px square, 1px carbon frame, a 16px stroke icon, always with an aria-label. Disabled: disabled colour and soft frame, as on the first row's Move up.
- **Focus:** a 3px solid outline, offset 2px, in Signal Blue on light surfaces and amber on dark ones.

### Chips
- **Style:** 44px tall radio buttons, White Well fill, 1px carbon frame, 14px semibold. Native radio inputs underneath, so the keyboard and screen readers work as for any radio group.
- **Selected:** carbon fill with Face Plate text. Never amber. Separate groups for separate ideas (aspect ratio, shape).
- **When (D-129):** one shared choice part picks its own control. A set of 2 to 4 options with no hint is a chip group. A set where an option has a hint is a two-line radio. A set of 5 or more is a native dropdown (`select`), its examples in the option text.

### Two-line radio (D-129)
A radio row at least 44px tall: the name (and its value, "Less · 200 DPI") in semibold on the first line, a short hint under it in 13px Graphite, joined by `aria-describedby`. The dot is in the category's ink. It replaces hints in brackets; a bracket that held only a value becomes a chip.

### Cards / Containers
- **Tool frame:** Face Plate, 3px carbon frame, 20px padding, square.
- **Side panel (D-129):** the tool's options and its key, in one Face Plate box with a 3px carbon frame and 20px padding, gaps of 18px. From 960px wide, on a screen at least 700px tall, it is sticky 16px from the top (D-139); on a shorter screen it scrolls with the page. A panel taller than the screen scrolls inside itself, and the key stays pinned at its bottom under a Soft Rule line. Before the page has scrolled, the key holds to the bottom of the screen (D-141). On narrow screens it sits under the work area.
- **Output group (D-129):** the image tools' format, quality and background sit in one collapsed `details` under a Soft Rule line: the summary is "Output" in the Label style and a one-line data summary ("JPG, 90%"). Convert image keeps them open, as the format is its job.
- **State panels:** Working, Done and Error share one slot at the bottom of the side panel. The side panel is their 3px frame, so they take none of their own (no nested 3px frames). Error is a Fault Wash band with 3px Fault Red rules above and below, across the panel's width, with an alert icon and the word "Error" in the title. Done ends with the proof line: "0 requests while it ran. Your file did not leave this device." in Pass Green, counted from the same Resource Timing list as the log; with any request it names the count in ink and points to the log.
- **Input tray:** a 3px frame with a label row and the file rows; a PDF row shows "N pages · size" (D-131). Empty, it is one tall dashed drop area with the Add button inside, and the whole tray turns Signal Blue while a file is dragged over the page (D-132). On a phone, a row with move buttons puts them on a second line, and its size never wraps.
- **Note:** a fact the person must know before the run, such as what a copy loses (D-037). White Well fill, 2px carbon frame, 14px semibold Carbon text, `role="note"`. Not amber and not Fault Red: it is not an error, and the run still works.
- **Page preview** (D-133, which replaces the one column of D-070): the pages of one PDF as a thumbnail grid inside a Panel box with a 3px carbon frame, 4 to 6 across on wide screens and at least 2 across on a phone. From 960px wide the grid scrolls inside the box, at most 720px tall. Below it, the grid is as tall as its pages, so touch scrolls the page, and a sticky row at the bottom of the screen holds the count ("N of M pages chosen") and an "Options and run" link to the side panel. The header holds the label ("Pages · N") and a zoom group: Zoom out and Zoom in icon buttons around a percentage in the data font. Zoom steps 100% (default, pages at least 140px wide), 150%, 200% and 400%, which is one page per row. A drawn page has a 2px carbon frame. A page not drawn yet is a White Well box with a dashed 2px Field Gray frame, A4 proportions and "Drawing" in 13px data font. No number on each page: a "Page N of M" tag in the top-right corner of the box (Header ground and text, 14px data font) follows the scroll. Screen readers hear "Page N" on each page instead of the tag. The box takes keyboard focus to scroll. Pages draw only near the view. In split ("Pages to keep") and organize, pages can be chosen (see Chosen pages); elsewhere it is read-only.
- **Chosen pages** (split, "Pages to keep", D-072): each page is a button with `aria-pressed`. A click or Space chooses it or takes it out. A chosen page gets a 3px Document Blue frame and a 28px Document Blue square with a check in the top-left corner. The page range field and the marks stay in step: a click rewrites the field as sorted runs ("1-3, 8"), and typing moves the marks.
- **Page actions** (organize, D-073): pages are chosen as in split. The side panel starts with "N of M pages chosen" (label style, read aloud on change), then secondary buttons in 2 columns: Rotate left, Rotate right, Duplicate, Delete. Next a "Move to position" field with a Move button, then Reverse order, Choose all (Choose none when all are chosen) and Start over across both columns. Actions on chosen pages are off until a page is chosen. Delete is off when every page is chosen, so a PDF keeps at least one page. A turned page is drawn turned. Its name tells screen readers where it came from and how it is turned, for example "Page 3, from page 1, turned 90 degrees".
- **Crop box** (crop, D-079): one chosen page at a time, at most 520px wide in a 2px carbon frame, with Previous page and Next page buttons and "Page N (i of n chosen)" above. The kept area has a dashed 2px Document Blue frame; the cut area is shaded with 45% black. Each edge has a handle: a 16px White Well square with a 2px Document Blue frame, inside a 44px target that keeps it whole at the page edge. A handle is a slider: drag it, or Tab to it and use the arrow keys (1%, Shift for 10%). In the side panel, under "Pages": "Cut: top N%, right N%, bottom N%, left N%." (read aloud on change), whether the crop is shared or the page's own, and a "Different crop for this page" checkbox with the list of pages that have their own crop (D-136).
- **Combine preview** (D-137): under the output size line, "Preview" (label style) and the images placed as the output will be, on the chosen background, in a 2px carbon frame, at most 60% of the screen height. The Result figure replaces it after a run.
- **Mark preview** (watermark and page numbers, D-135): above the page grid, "Preview · page N" (label style) and the first chosen page in a 2px carbon frame, at most 420px wide and 60% of the screen height. The mark is drawn over it where the engine will put it, in its size, colour, strength and angle. It hides while the text cannot be written.
- **Position grid** (watermark D-080, page numbers D-081, watermark image D-109, add text D-110, one shared part): a 3 x 3 grid of 44px buttons with `aria-pressed` and a place name each ("Top left" to "Bottom right"). The chosen one has a frame and a filled 12px square in the category's ink (Document Blue on PDF tools, the image ink on image tools); the others an empty Line Soft square.
- **Report** (inspector, D-082): one table per section, its title as a label-style caption. Each row: the label in semibold body text (two fifths of the width), the value in the data font, long values broken anywhere. 2px carbon frame, White Well ground, Line Soft rules between rows. A Copy report button sits above, right-aligned.
- **Copy button** (PDF to text, inspector, favicon, image to Base64; one shared part): a secondary button that copies a text, with "Copied", or a hint to select the text by hand, beside it in 14px Graphite, read out politely. A new text clears it.
- **Mode choice** (split): a chip group with a label-style legend (D-129).
- **Format picker** (image tools, M3 step 4a): the Format mode choice (JPG, PNG, WebP), then a "Quality N%" slider (10 to 100, step 5) for JPG and WebP only, then for JPG only a 44px colour well labelled "Background for transparent areas". Controls that do not apply are hidden, not disabled. It sits in the collapsed Output group (D-129), and its Format is a chip group.
- **Region selector** (crop image, blur and pixelate, add text; D-094): the image as shown (turned and flipped) on the Photo Stage, with the Photo Stage crop box: a white line, a carbon outer line, thirds guides and a 60% dim outside; a circle shape rounds it. Drag the box to move it; each corner has a 16px white square with a 2px carbon frame inside a 44px target, dragged to resize. The box is focusable: the arrow keys move it 1 pixel, Shift 10; on a corner they move that corner. Under the stage, at its width, four number fields: X, Y, Width and Height in pixels, two per row on narrow screens. With a ratio or a circle, the other side follows. Blur and pixelate (D-108) has several boxes: no dim and no thirds, each box shows its effect live, and the boxes not selected show as dashed 2px white outlines over a 10% white wash; a click on one selects it.
- **Before and after** (image tools, M3 step 4a): two figures side by side, each a 240px-tall Sunk box in a 2px line frame with the image drawn on a canvas and fitted inside. The caption gives the title, then file size · pixel size, and for After the change ("40% smaller", "12% bigger", "about the same size"). Before the run, After says "Run the tool to see the result". A batch shows one image at a time, with its name, "(i of n)", and Previous image and Next image buttons. Watermark image shows none: its live preview already is the result (D-132).
- **Tool index cell:** 1px ruled cell inside a 3px outer frame; numeral, name, one-line description.

### Inputs / Fields
- **Style:** White Well fill, 2px Field Grey frame, 44px tall, mono 15px for values, square.
- **Label:** above the field in the Label style. Helper text below in 13px Graphite.
- **Focus:** the standard focus ring. Error: Fault Red frame and an error line below.

### Navigation
- **Header:** 64px black rail, in this order: brand (crosshair mark, JONTRO in condensed caps at 25px with 0.12em tracking (the wordmark style), no Bangla word), the All tools button, the search field, then How privacy works and the theme switch at the right. Below 1024px How privacy works hides; the footer keeps the link (D-125). The brand sits left, the theme switch right, and All tools with the search field form one group in the middle, at most 560px wide (D-087). Below 640px (D-087), All tools and search become 44px icon keys with their names kept for screen readers, and the focused search field opens as a full-width bar under the header. Below 380px the wordmark drops to the Title size (22px) and the icons shrink by 2 to 4px; the keys stay 44px.
- **All tools button:** 44px tall, 1px Header Edge frame, a grid icon and the label. Open (aria-expanded true) it inverts to Rail Text fill. It opens a full-width menu under the rail: one column per category with its name, ink rule, the first 7 tools and "All N". The page behind dims to 50%.
- **Search:** 44px field on the rail, Header Field fill, up to 440px wide, placeholder "Search N tools", a "/" key hint. Typing opens a results list under it, grouped by category with the group name and count, one row per tool (name and one-line description). The selected row inverts to carbon. The footer of the list names the keys: up and down, Enter, Esc.
- **Theme switch:** a 44px icon button. Default follows the system; the switch overrides it and remembers the choice on this device only.
- **Breadcrumb:** 14px, category link in Signal Blue, a slash, the tool name.
- **Footer:** the same rail, with "© 2026 Jontro. Open source under the MIT license." ("MIT license" links to the `LICENSE` file, D-130) and links to privacy, source and credits.
- **Phones:** the All tools menu opens as the same full-width panel under the rail, and search as the full-width bar described under Header. There is no full-screen sheet (desktop first, D-018).

### Network Log (signature)
A collapsible `details` strip in the same slot on every page, under the tool frame. The summary is at least 44px tall. Closed, it shows one plain line with no numbers: a green live dot and "Your files have not left this device". If the page makes a request after a file is added, that line changes to "The page made N requests after you added a file" (D-055). Open, it shows the counts and lists every request with its owner, including the analytics beacon, so the count is honest. It looks the same in both themes.

### Category Band
A full-width section. Its head is one line: the name in condensed caps (30px), the count in mono, and "See all N tools" at the right, over a 3px rule in the category ink. Below it, the tool index: a 3px carbon frame of 1px ruled cells, each with a big numeral in the category ink, the tool name and one line of description. Not built yet: a slim row with a 1px dashed soft frame, the name, a few planned tools in the category ink, and "Coming in vN".

### Related Tools
A row after the how-to: a label, then 4 outlined 44px links to nearby tools, then a dashed "All PDF tools" link. Not built in v1.0; it comes in v1.x (D-122).

### Photo Stage
Photos sit on the Mat inside a 3px frame (D-128). The 6 one-image tools show it in the input tray's place once an image is chosen: a header with the file name, the size in pixels and bytes in the data font, and the remove button, then the photo, at most 70% of the screen tall. Focus rings on it are amber. On narrow screens it stays at the top while the options scroll under it, the photo at most 35% of the screen tall. The crop box is a 2px white line with a 1px carbon outer line, square corner handles, thirds guides, and a 60% dim outside the selection. Blur and pixelate draws plain boxes (the line and handles, no dim, no thirds), each showing its effect live. Removing a file from the keyboard moves focus to the Add button.

## Do's and Don'ts

### Do:
- **Do** keep amber for the one primary action per screen state (#F2A900 with the #A87500 edge).
- **Do** use the Signal Blue focus ring (#0B5C8A) on light surfaces and amber on dark ones. Never one global ring colour.
- **Do** put the network log in the same slot on every tool page, and keep its page-load list honest.
- **Do** show a "Limits:" note attached under every tool, the word in the Label style, the text in ink. A tool says what it cannot do.
- **Do** pair category colour with the category's written name.
- **Do** add new tools through the menu, search and category pages, never as header links.
- **Do** self-host Barlow, Barlow Condensed, Chivo Mono and Hind Siliguri. The production CSP allows no font CDN.
- **Do** make every control at least 44px tall, including summaries and header buttons.
- **Do** take every colour from a token; no raw hex in component CSS.

### Don't:
- **Don't** round any corner.
- **Don't** use box-shadow, gradients or glass.
- **Don't** nest one 3px frame inside another.
- **Don't** use amber for selection, links, progress or focus on light surfaces.
- **Don't** set headings or body copy in mono.
- **Don't** use a red "recording" dot or other surveillance language in the log. The live dot is green.
- **Don't** put kicker or eyebrow labels above headings.
- **Don't** draw boxed or pill tags for categories. The heading or the plain name carries it.
