<p align="center">
  <img src="src/public/social-preview.png" width="100%" alt="MugDump — dump and develop your Game Boy Camera mug shots">
</p>

<p align="center">
  <img src="src/public/icon.png" width="120" alt="MugDump">
</p>

# MugDump

<!-- opening -->
> Rescue the photos trapped in a Game Boy Camera, straight from your browser.
>
> Analogue Pocket save-state support in the browser and in a desktop app, dated albums, direct SD-card access where the browser allows it.
>
> A small tool finished properly, for people who just want their photos back. Part of the work of [Guillain d’Erceville](https://github.com/Guillain-RDCDE), forward deployed engineer.
<!-- opening -->

**Dump and develop your Game Boy Camera mug shots.** Pull the photos off your
Game Boy Camera and turn them into PNGs and GIFs — palettes, effects, frames and all.

**[▶ Open the web app](https://guillain-rdcde.github.io/MugDump/)** — no install, runs in your browser. · **[Changelog](CHANGELOG.md)**

> **This is a fork.** The original web viewer is [dmg-darkroom](https://github.com/clickysteve/dmg-darkroom) by clickysteve.
>
> **What is mine here (38 commits):** Analogue Pocket `.sta` savestate support, in the browser and in a new Electron desktop app; dated albums with date search; delete-from-SD-card; a reworked effects and palette UI; and releases 0.6 through 0.10.

> ⚠️ **Reading the SD card directly (and deleting saves on it) only works in [Chrome](https://www.google.com/chrome/) or [Edge](https://www.microsoft.com/edge)** — it relies on the File System Access API, which Firefox and Safari don't support. In those browsers, just **drag a `.sav` / `.srm` file onto the window** instead, or grab the desktop app. Everything else (palettes, effects, export) works in every browser.

> *mug shot* (the portraits the Game Boy Camera was made for) + *memory dump*
> (pulling those photos out of the cartridge) = **MugDump**.

---

## 🟢 Beginner — "I just want my photos"

Four steps, nothing technical:

1. **On your Analogue Pocket:** open the Game Boy Camera, then create a **Save State** — *Memories › Create a Save State*.
2. **Pop the SD card** into your computer.
3. **Open MugDump** → click **Analogue Pocket…** → pick your save. *(In the web app, use **Chrome** or **Edge** — see the note above.)*
4. **Click a photo, choose a palette, hit Export.** 🎉

That's the whole thing. No files to hunt for, no settings to understand.

*No Analogue Pocket? You can also drag any `.sav` / `.srm` save straight onto the window.*

*Tidying up? In the SD-card picker, each save has an **✕** — one click (with a confirm) deletes it straight off the card.*

---

## 🔵 Pro — the full toolbox

Everything works **per-photo** or **globally** across your whole 30-photo roll, with undo and copy/paste of settings between photos.

**Loading**
- `.sav` / `.srm` (128 KB Game Boy Camera SRAM) — drag-and-drop or file picker
- **Analogue Pocket** SD detection (`Memories/Save States`, openFPGA `Saves/<core>`) — Chrome/Edge or desktop app
- Delete saves off the SD card from the picker (per-save **✕**, with confirm)
- Save & reload your work as a `.gbcp` project
- The grid follows the **camera's own album**, in its order. Photos deleted on the camera but still in the save sit in their own section, **Deleted, recoverable**

**Palettes**
- 100+ palettes — DMG, GBC, SGB and Lospec community packs, grouped by category
- Custom palette editor with `.pal` / `.gbp` import / export, favourites, random picker

**Effects & tone**
- CRT, LCD grid, halftone, dot-matrix, phosphor glow, chromatic aberration, vignette,
  noise, VHS ghosting, dithering, pixel-sort, glitch — each with its own controls
- Brightness, contrast, split toning

**Border frames**
- 21 authentic Game Boy Camera frames, recoloured to match your palette

**Export**
- Batch **PNG** at any scale · animated **GIF** builder (reorder, per-frame palette, loop/bounce) · 30-photo **contact sheet**
- Exports write the album; tick **Include deleted photos** to add the recoverable ones

### Keyboard shortcuts

| Key | Action | Key | Action |
|-----|--------|-----|--------|
| `←` / `→` | Prev / next photo | `R` / `L` | Rotate cw / ccw |
| `G` / `S` | Grid / solo view | `H` / `V` | Flip horizontal / vertical |
| `F` | Fullscreen presentation | `P` | Before/after preview |
| `Ctrl/Cmd+Z` | Undo | `Ctrl/Cmd+C` · `+V` | Copy / paste settings |
| `Ctrl/Cmd+A` | Select all | `-` / `+` | Prev / next favourite palette |

### Run it locally

```bash
npm install
npm run dev        # Electron + Vite dev server with hot reload
npm run dev:web    # browser only, at http://localhost:5173
npm start          # build docs/ then launch the desktop app on it
```

Build installers (output in `dist/`):

```bash
npm run dist:win     # Windows (NSIS)
npm run dist:mac     # macOS (dmg)
npm run dist:linux   # Linux (AppImage)
```

Quality checks: `npm run check` (ESLint + Prettier + unit tests), `npm run test:e2e`
(web smoke test with Playwright) and `npm run test:e2e:electron` (desktop smoke test).

### How it works

Game Boy Camera SRAM is exactly 128 KB. Photos start at offset `0x2000`, in 30 slots
of `0x1000` bytes; each is a 128×112 image stored as 2-bits-per-pixel Game Boy tiles
(16×14 tiles, 16 bytes each). Every pixel is a value 0–3 mapped onto the four colours
of your palette. The camera keeps a small index at `0x11B2`: one byte per slot, holding the
number it shows for that photo, or `0xFF` once the photo is deleted. MugDump checks its
checksums, falls back on the backup copy, and shows every filled slot in slot order when
neither is valid (`src/core/photo-index.js`). `.srm` files are the same SRAM under RetroArch's name. An Analogue
Pocket `.sta` savestate embeds that SRAM in a larger blob; MugDump finds it through the
camera's management block (`src/core/savestate.js`).

### Project layout

One source tree serves both targets. `npm run build` compiles `src/` into `docs/`
(build output, not committed): GitHub Actions builds and deploys it to GitHub Pages,
and the Electron shell loads that same output.

```
src/
  main.js          entry point: wires every module at startup
  index.html       the single page, shared by web and desktop
  core/            pure logic, no DOM — decoder, photo index, savestates, GIF, colours, palette files
  data/            static data — palettes, border frames, effect definitions
  app/             state, effective settings, undo, file loading, custom-palette store
  render/          canvas pipeline — photo + border, transforms, tone, effects/ (one file each)
  ui/              one module per panel or widget (grid, solo view, pickers, GIF builder…)
  features/        export (PNG, GIF, albums, contact sheet) and .gbcp project files
  platform/        `api` — browser implementation, or the Electron preload bridge
  styles/, public/ stylesheet partials and static assets (frames, icons)
electron/
  main.js          window, menu, security settings (sandboxed renderer)
  preload.cjs      the only bridge between renderer and main (`window.api`)
  ipc/             one file per concern: files, Pocket SD card, export, network
types/             platform API contract (checked with tsc from JSDoc)
tests/
  unit/            node:test suites for src/core, the project format, storage and data tables
  e2e/             Playwright scenarios (web build and Electron) + visual regression tools
  fixtures/        synthetic Game Boy Camera saves — no ROM or real photo needed
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow.

---

<sub>A fork of [DMG DarkRoom](https://github.com/clickysteve/dmg-darkroom) by clickysteve. SRAM format research: [AntonioND/gbcam2png](https://github.com/AntonioND/gbcam2png) & the [Game Boy Camera Club](https://gameboycameraclub.com). Photo index: [Raphaël Boichot](https://github.com/Raphael-Boichot/Inject-pictures-in-your-Game-Boy-Camera-saves). Palettes: [The Cutting Room Floor](https://tcrf.net/Notes:Game_Boy_Color_Bootstrap_ROM) and [Lospec](https://lospec.com). Border frames: [RomanObaraz/gb-cam-lab](https://github.com/RomanObaraz/gb-cam-lab).</sub>
