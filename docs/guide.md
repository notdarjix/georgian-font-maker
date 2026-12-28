# Using Georgian Font Maker

[Back to GFM](../README.md)

## Installation and backups

For a single-file editor, extract **GFM-Offline.zip** and open **GFM.html**. For an installable web app, extract **GFM-Installable.zip** to an HTTPS web server or localhost. Keep all files together. Open the hosted address in a browser while online and wait for **Ready offline**. Reopen the app online after updates, save your projects, then close every GFM window and browser tab before starting it again.

* **Windows** — In Edge, choose the Install icon in the address bar and confirm. With the installed GFM window open, right-click its taskbar icon and choose **Pin to taskbar**.
* **Android** — In Chrome, open the menu, choose **Add to Home screen**, then **Install**. Some devices show **Install app**.
* **iPhone and iPad** — In Safari, choose **Share**, then **Add to Home Screen**. Enable **Open as Web App** if shown, then tap **Add**.
* **Other computers** — Use the Install icon in Chrome or Edge where available.

On a phone use **Tools → Install & offline access** to check for **Ready offline**. On wider screens use the monitor icon next to Help. You can see current letters under **Glyphs** and change spacing, transformations and writing lines under **Adjust**. Choose **Canvas** for the large editing surface.

Projects do not sync. Download a .gfm copy before changing devices, switching between browser and installed app, clearing browser storage or removing the app. An earlier local HTML copy and the installed app use separate storage. To move a project, save it in the earlier copy, transfer the .gfm file, then use **Open** in the new app.

## Make a font

1. Start with the sample project or select **New font**.
2. Select a character. Use **Calligraphy**, **Pixel grid**, or **Crop one** to draw or import its shape. Pixel grid supports 8, 12, 16, 24, 32, 48 and 64 cells per side. Use **Load font** to trace a local TTF or OTF. Sample opacity controls the guide. Set **Ink opacity** to 25%, 50%, 75% or 100% and paint squares or triangles. Repaint a cell to change its level. Zoom and Pan help when the cells get small.
3. For a whole alphabet, choose **Print worksheet** and fill the boxes with dark ink. Keep all four targets and the code strip in your scan. Choose **Import worksheet**, review the assignments and apply.
4. Adjust placement and writing lines. Open **Bézier** to refine the vector outline. Editing the original strokes again regenerates that outline. To keep both, duplicate the form first.
5. Use **Forms** for up to nine additional drawings of a letter. **Print worksheet** starts at five passes, with a maximum of ten including the base. Set the first pass to continue an existing series. Import numbered sheets in order with **Keep existing**. Enable **Vary forms** for contextual variation across letters and words in apps that support OpenType `calt` and shape across spaces. Choose **Kerning** to adjust ordered pairs in words and sentences.
6. **Save project** downloads an editable .gfm file. Keep this file for future revisions. **Export font** creates an .otf for new projects and CFF imports, or a .ttf for TrueType imports. Support for kerning and contextual alternates varies by application.

## Font info and ownership

Select **Font info** in the sidebar or under **Tools** on a phone. You can also click the family name. Choose **Apply** to save your edits in the active project. Undo and redo treat the change as one step. The designer, designer website, copyright, license description and license URL are stored in OpenType name records 9, 12, 0, 13 and 14. The fields are optional. The editor uses the English or first available values on import. Review localized names separately when preparing a multilingual release.

**Font rights & GPL** displays the [ownership policy](../FONT-OWNERSHIP.md), editor license and third-party notices offline. The license for the editor does not become the license for your original typeface.

Check **Original source notices** for imported fonts and copied drawings. When you paste between projects, GFM keeps a project-level record of source terms for review. It can include sources from drawings you later replace. The record travels in the editable project. Exported fonts carry the metadata you set. Verify the notices and include required licenses when sharing files.

GFM flags missing, different or potentially restrictive terms at import, paste and export. The check reads metadata without contacting a server. It cannot detect a separate contract, establish ownership, verify permissions for traced work or decide whether two licenses are compatible. Renaming a font or editing its notice does not remove the original obligations.

## Copy letters between projects

**Open** adds a project or font in its own tab. Use **+** for a blank project. Keep both projects in the same GFM window.

1. Select a letter and use **Forms** to choose the drawing. Choose **Copy drawing** (Ctrl+C) for that form or **Copy all forms** (Ctrl+Shift+C) for the base letter and all its alternates.
2. Switch to the destination tab and choose **Paste** (Ctrl+V). On Mac use Command in place of Ctrl. On touchscreens use the buttons next to the tabs.
3. Check the preview and choose the original character or the selected character. Replace the drawing, add alternates, or replace the full set where available. The destination keeps its kerning. A paste counts as one undo step.

Each open project has its own undo and redo history, with up to 60 undo steps. Switching tabs keeps those histories. Closing a project clears its history. Reloading restores locally autosaved tabs and clears the histories and GFM clipboard. Use **Save project** in each tab for a separate .gfm backup.

## Edit an existing font

Choose **Open** or drag an OTF or TTF into the window. Review the counts, then import. Use **Forms** to select an alternate, **Bézier** to edit the vector outline and **Kerning** to change spacing. Applying a **Repair** converts that form to a traced ink drawing. Save the project and the exported font separately.

GFM checks whether it can reconstruct the layout of a GFM-created font. When that succeeds, all drawing and alternate tools are available. Otherwise the project embeds the source font and preserves its existing glyph IDs. Compatible static fonts also accept new characters and alternates. Some imported fonts only allow replacement of existing forms. The paste preview shows the available choices. A source glyph used in more than one place will change wherever that glyph is referenced. Use a different family name to install a test copy alongside the original.

The regular preview of a third-party font shows the base forms with common horizontal pair values. Original substitution rules, class kerning and language-specific positioning remain in the exported file even when the editor cannot display them. Check complex shaping in the intended application. GFM uses 1,000 units per em in its controls and converts edits back to the source scale. Original hinting can change on rebuilt outlines. Editing the outlines of a variable TrueType font exports a static default instance. CFF2, collections and web fonts are unsupported. Files are limited to 32 MB and 25,000 mapped characters.

## Try calligraphy

Select ა and choose **Calligraphy** or press **C**. Choose **Try ა** to load a practice stroke. Switch between broad, oval, round and brush nibs. Set the width, angle, pressure, taper and smoothing. Use **Apply to** for the whole drawing, a single stroke or new strokes. The pale reference is excluded from export.

- **Fixed** gives a constant pressure. **Speed** creates thinner strokes as the pointer speeds up.
- **Stylus** uses pressure data provided by the device and browser. Mouse and finger strokes in this mode use speed.
- **Pen only** ignores drawing touches. Use two fingers to pan and zoom on the calligraphy pad.
- **Use letter** adds the result to the project. When drawing over an existing letter, check the destination to choose between a new alternate and replacing the current form.

## Shaded pixels

Shaded letters include an automatic solid outline for monochrome apps. **Preview solid fallback** shows this without changing the saved grid. The [OpenType COLR format](https://learn.microsoft.com/en-us/typography/opentype/spec/colr) supports foreground alpha with version 1. GFM also includes version 0 layers with a black palette for partial ink. Plain opaque drawings keep their usual outlines. Use an outline font as the starting point for shaded pixel edits. Existing third-party color tables cannot be merged. Applying Bézier edits to a shaded drawing produces a solid outline until you restore the grid. Keep the editable .gfm project because other font tools may strip the GFM grid data.
