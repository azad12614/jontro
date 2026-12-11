# Fixtures

Real sample files for engine tests. Every file here is made for this repo, so it carries no third-party license.

| File | How it was made |
|---|---|
| `hello.pdf` | Ghostscript `pdfwrite`: one page with the word "Hello". |
| `junk-before-header.pdf` | `hello.pdf` with 100 junk bytes (no `%`) in front. Poppler `pdfinfo` reads it: 1 page (D-037) |
| `tiny.webp`, `tiny.bmp`, `tiny.gif` | Python Pillow 10.2: one 2x2 red image saved as lossless WebP, BMP and GIF |
| `orientation-6.jpg` | Python Pillow 10.2: a 4x2 blue image saved as JPEG with EXIF orientation 6, so it displays as 2x4 |
