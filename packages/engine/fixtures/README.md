# Fixtures

Real sample files for engine tests. Every file here is made for this repo, so it carries no third-party license, except `signed.pdf` and `scanned.pdf` (see below). Passwords: owner `jontro-owner`, user `jontro`.

| File | How it was made |
|---|---|
| `hello.pdf` | Ghostscript `pdfwrite`: one page with the word "Hello". |
| `poster.pdf` | `qpdf` 11.9.0 (D-059) from a hand-written A0 page (2384 x 3370 pt) with one blue rectangle. At 300 DPI it is over Safari's canvas area, so PDF to image draws it smaller (D-075). |
| `long.pdf` | `qpdf` 11.9.0 (D-059): `hello.pdf` 40 times (`qpdf --empty --pages hello.pdf ×40 -- long.pdf`). Proves that the page list draws only pages near the view. |
| `junk-before-header.pdf` | `hello.pdf` with 100 junk bytes (no `%`) in front. Poppler `pdfinfo` reads it: 1 page (D-037) |
| `tiny.webp`, `tiny.bmp`, `tiny.gif` | Python Pillow 10.2: one 2x2 red image saved as lossless WebP, BMP and GIF |
| `animated.gif` | Python Pillow 10.2: a 2x2 GIF with two frames, red then blue. Image to PDF keeps the first frame and says so (D-037, D-076) |
| `orientation-6.jpg` | Python Pillow 10.2: a 4x2 blue image saved as JPEG with EXIF orientation 6, so it displays as 2x4 |
| `restricted.pdf` | `qpdf` 11.9.0 (D-059): `hello.pdf` with AES-256, an empty user password, owner password `jontro-owner`, and no print, modify or extract rights |
| `restricted-rc4.pdf` | `qpdf` 11.9.0: the same as `restricted.pdf` with RC4 128-bit (`--allow-weak-crypto`), the older kind many bank PDFs use [Claim] |
| `user-password.pdf` | `qpdf` 11.9.0: `hello.pdf` with AES-256 and user password `jontro`. Opens only with the password |
| `form.pdf` | Hand-written PDF objects, xref rebuilt by `qpdf --object-streams=disable --static-id`: one page with one filled text field (`name` = `Test`) |
| `bookmarks.pdf` | Made the same way: two pages, one bookmark each (`Chapter one`, `Chapter two`) |
| `incremental-update.pdf` | Made the same way with Info `Old Title` / `Old Author`, then one appended update (new Info `New Title` / `New Author`, `/Prev` to the old xref). Readers show the new values; the old ones stay in the bytes until a full rewrite |
| `signed.pdf` | **Third-party, MIT.** `pades-with-old-style-signing-cert-attr.pdf` from the pyHanko test data (`github.com/MatthiasValvekens/pyHanko`, commit `50d7993`). One PAdES signature by made-up test identities ("Alice", `example.com`, "Testing Authority"); no personal data. Copyright (c) 2020-2026 Matthias Valvekens, MIT License, full text in `signed.pdf.LICENSE` (D-061) |
| `transparent.png` | Python Pillow 10.2: a 4x4 RGBA image, left half opaque red, right half fully transparent |
| `jpx-image.pdf` | Hand-written PDF objects, xref rebuilt by `qpdf`: one 200x200 page showing a 32x32 blue JPEG 2000 image (Pillow 10.2, OpenJPEG). Exercises PDF.js's JPX decoder (D-063) |
| `rich-metadata.pdf` | Made the same way: Info `Title`, `Author`, `Creator`, `Producer`, an XMP block (`Xmp Author`), a text annotation by `Annot Author`, the embedded file `notes.txt` (`qpdf --add-attachment`, fixed dates) and a document ID (`--static-id`) |
| `scanned.pdf` | A real CamScanner scan by the user: 2 A4 pages, each one large JPEG (about 2300x3000 px), 1.4 MB. For the compress tool. It shows a book's covers; the user confirmed there is no legal issue in committing it (D-064) |
| `phone-gps.jpg` | Python Pillow 10.2: a 400x300 photo-like picture (gradients, shapes, noise), quality 88, with EXIF (orientation 6; Make `Jontro Test`, Model `Fixture Cam`; a date; GPS of the Royal Observatory, Greenwich, a public landmark), an sRGB ICC profile and the comment `Comment Fixture`. An XMP segment (`Xmp Fixture Author`) and an IPTC segment (By-line `Iptc Fixture Author`) were then written in before the profile. For Remove metadata and the M3 done-when line: no EXIF out, same pixels, profile kept |
| `metadata.png` | Python Pillow 10.2: a 64x48 PNG with an sRGB profile (`iCCP`, kept) and the chunks Remove metadata deletes: `tEXt` (`Png Fixture Author`), `zTXt`, `iTXt`, `tIME` and `eXIf` (with the same GPS) |
| `metadata.webp` | Python Pillow 10.2: a 64x48 lossy WebP with an sRGB profile (`ICCP`, kept), `EXIF` (with the same GPS) and `XMP ` chunks |
| `animated.webp` | Python Pillow 10.2: a 4x4 lossless WebP with two frames, red then blue. Convert and the other image tools keep the first frame and say so (D-037) |
| `large-photo.jpg` | Python Pillow 10.2: a 2400x1600 photo-like picture at quality 95, 1.3 MB. For Compress and its target size (D-091) |
| `already-small.jpg` | Python Pillow 10.2: a 64x64 picture at quality 30, 923 bytes. Encoding it again at quality 80 makes it bigger (1128 bytes in Pillow), so Compress keeps the original (D-037) |
