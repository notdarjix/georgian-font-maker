# GFM · Georgian Font Maker

[![Build and test GFM](https://github.com/notdarjix/georgian-font-maker/actions/workflows/check.yml/badge.svg)](https://github.com/notdarjix/georgian-font-maker/actions/workflows/check.yml)

Design a Georgian typeface from a sheet of handwriting, a stylus drawing, a pixel grid or an existing font. GFM works offline and supports **Mkhedruli, Mtavruli, Asomtavruli and Nuskhuri**, plus custom Unicode characters.

**[Download GFM](https://github.com/notdarjix/georgian-font-maker/releases/latest)** · [User guide](docs/guide.md) · [Font ownership](FONT-OWNERSHIP.md) · [Development](#build-from-source) · [Roadmap](#roadmap)

**Your original fonts are yours.** GFM claims no ownership or royalties. You can keep an original font private, sell it or publish it under your own terms. Third-party fonts, client agreements and other source material can carry separate obligations.

![GFM editing the Mkhedruli letter ა in the included Ink Study project, with alignment guides and a live Georgian text preview](docs/editor.png)

## Start with the sample

1. Download **GFM-Offline.zip** from the latest release, extract it and open **GFM.html** in Edge or Chrome. No server or build tools are needed.
2. In **Ink Study**, select **ა**. Choose **Forms** to compare its two drawings, or open **Bézier** to edit the outline.
3. Choose **Save project** for an editable `.gfm` file. **Export font** creates a font file for use in other apps.

For the installable web app, serve the contents of **GFM-Installable.zip** together from an HTTPS origin. Open the address and wait for **Ready offline**. See [installation and backups](docs/guide.md#installation-and-backups).

## What you can do

| Task | Tools |
| --- | --- |
| Capture handwriting | Print worksheets, scan the whole page and review the detected letters before applying them. |
| Draw and refine | Use pressure-sensitive nibs, adjust a curve or draw with square and triangular pixels. Four ink levels include a solid fallback. |
| Set proportions | Align to the ascender, body, baseline and descender guides. Tune side bearings and kerning in words and sentences. |
| Vary repeated letters | Draw up to ten forms per letter. Worksheets start at five passes. Use contextual alternates where the reading app supports them. |
| Combine projects | Copy a drawing or one letter with all its forms between tabs. Each project has independent undo and redo. |
| Work with existing fonts | Open supported OTF and TTF fonts. The available editing options depend on the imported font’s layout. |
| Credit the designer | Open **Font info** to set copyright, designer, website, license text and license URL. Review source notices before combining or selling fonts. |

GFM keeps projects in the current browser profile. Use **Save project** for backups and before changing devices. An imported font can be embedded in a project. Keep your project files, scans and source fonts separate from this repository.

## Build from source

From the repository root with Node.js 24, build the single-file editor using only Node’s built-in modules.

```sh
node src/build.cjs
```

To build the installable app and run all checks, use the locked development dependencies.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
```

| Command | Result |
| --- | --- |
| `npm run build` | Writes `GFM.html` with the editor, reference font and license notices embedded. |
| `npm run build:pwa` | Builds the standalone file and the web app in `gfm-install/dist/`, including the manifest, icons and service worker. |
| `npm test` | Checks OTF and TTF round trips, opacity, kerning and alternate forms. |
| `npm run test:browser` | Tests the built files with Playwright. Set `GFM_BROWSER=msedge` to use an installed copy of Edge. |

GitHub Actions builds and tests on pushes to `main` and pull requests. It saves both packages as short-lived artifacts. Deployment is a separate step. Tests use generated inputs, the sample project and the bundled reference font.

## Roadmap

The next planned editing feature is selecting multiple letters or a whole Georgian alphabet and transferring them with all their forms and related kerning pairs. The destination’s Latin kerning must survive export and reopening. The current clipboard handles one character at a time.

## Licensing

The original GFM code and artwork are released under [GNU GPL version 3 only](LICENSE) (`GPL-3.0-only`), with [additional permission for font and artwork output](FONT-OWNERSHIP.md). See [notices](NOTICE) and [branding guidelines](BRANDING.md). The bundled [opentype.js 1.3.4](src/LICENSE-opentype.txt) and [Noto Sans Georgian](src/OFL.txt) retain their MIT and SIL Open Font License 1.1 terms respectively.

GFM does not add a GPL license or a GFM ownership claim to new fonts. The editor checks the license description and URL embedded in imported fonts. These hints can be incomplete or wrong. Confirm the original terms and any reserved names before sharing or selling a font. The [Open Font License FAQ](https://openfontlicense.org/ofl-faq/) covers mixing and extending OFL fonts.

Contributions should use original or clearly licensed test data. Keep customer projects, private fonts, scans and browser storage out of commits and bug reports. Run `npm run check` before submitting a pull request.
