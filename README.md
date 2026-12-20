# Cub Spiele.Com

**Cub Spiele.Com** (`v0.2.8`) is a cycle-accurate Tiger Game.Com handheld emulator for Web, Windows, macOS, and Android. Play the full 1997 retail library and prototypes with authentic screen presets, touchscreen support, a multi-player high score vault, and Hardcore Mode leaderboards.

*AI Disclosure: Developed with AI assistance from Gemini 4 (Gemini 4 Neon) in Google Antigravity.*

*AI Disclosure: Developed with AI assistance from Gemini 4 (Gemini 4 Neon) in Google Antigravity.*

<p align="center">
  <img src="docs/screenshots/hero_handheld.png" alt="Cub Spiele.Com Tiger Game.Com Handheld View">
</p>

## Screenshots

| Classic Olive Green LCD (Sonic Jam) | Pocket Monochrome LCD (Castlevania Prototype) |
| :---: | :---: |
| ![Olive Green LCD](docs/screenshots/sonic_olive.png) | ![Pocket Monochrome LCD](docs/screenshots/castlevania_pocket.png) |

| Game.Com OS Menu with 13x10 Touch Grid | High Contrast LCD Mode |
| :---: | :---: |
| ![Game.Com OS Menu](docs/screenshots/bios_touch_grid.png) | ![High Contrast LCD](docs/screenshots/bios_high_contrast.png) |

## What's Included

- **Play Anywhere:** Launch the latest version straight in your browser at [onlyusemefeet.github.io/Cub-Spiele.Com](https://onlyusemefeet.github.io/Cub-Spiele.Com/). Native builds also ship for Windows 10/11 (`CubSpieleCom.exe` and `CubSpieleCom-v0.2.8-win64.zip`), macOS 11+ Universal (`CubSpieleCom-v0.2.8-macos-universal.zip`), and Android 8.0+ (`CubSpieleCom-v0.2.8-android.apk` plus offline PWA).
- **Full Retail and Prototype Compatibility:** Load `.bin`, `.tgc`, `.rom`, and `.zip` cartridge files across the Game.Com library (*Sonic Jam*, *Resident Evil 2*, *Fighters Megamix*, *Duke Nukem 3D*, *Lights Out*) plus the unreleased *Castlevania: Symphony of the Night* prototype. Supports dual cartridge slots, Tiger Web Link, and a virtual modem.
- **Screen-Only, Overlay Menu, and Handheld Touch Views:** Desktop builds open in clean Screen-Only view with 1x-8x integer scaling or fullscreen (`F4` toggles the menu bar, `F6` cycles scaling, `F7` cycles display presets, and `Esc` or gamepad `Start+Select` opens the controller-navigable Quick Overlay Menu). Mobile devices open in Touch View with multi-touch buttons and a responsive 13x10 touchscreen.
- **Authentic LCD Presets and Native Screenshots:** Open the **Display** menu for calibrated 1997 Olive Green, Survival Contrast (Crisp Olive), 1999 Pocket Pro Backlit Green, Silver Grey, Warm Amber, High Contrast, or custom 2-shade color palettes, plus live Contrast, LCD Ghosting (0%-100%), and Pixel Grid controls. Press `F9` / `F12` to capture native 200x160 PNG or 24-bit BMP screenshots (palette-applied or raw 4-shade).
- **Multi-Player High Score Vault:** Create and switch player profiles so everyone's high scores stay saved side-by-side. Import `.json` or `.nvram` high score files from other players.
- **Hardcore Mode and Verified Score Vault:** Enable Hardcore Mode to lock save state loading and enforce 1.0x native clock speed for verified runs. Share verifiable Signed Score Certificates (`CSC1`) locally or connect a custom relay server in Advanced Mode.

## How to Play

*Note: No retail game cartridges are included here. Supply your own legally owned Tiger Game.Com cartridge files (`.tgc`, `.bin`, `.rom`, or `.zip`).*

1. Open the [Web Emulator](https://onlyusemefeet.github.io/Cub-Spiele.Com/) or download the Windows, macOS, or Android package from the Releases page.
2. Load a Game.Com cartridge file or launch into the built-in Game.Com OS menu (including Solitaire).
3. Use the **View** and **Display** menus to adjust scaling, touch controls, color presets, contrast, and LCD ghosting.
4. Press `Ctrl + B` anytime on desktop to toggle the optional Status Bar, or open **Tools -> Advanced Mode** for debugger tools.

## Building from Source

Requires Node.js 20+ (and Python 3 for Windows release packaging).

```powershell
npm install
npm run dev
npm run build
```

## Technical Details

For Sharp SM8521 hardware accuracy, memory and NVRAM high score layouts, Hardcore Mode signing, and release build scripts, read [`docs/internals.md`](docs/internals.md).

---

Created by [ONLYUSEmeFEET](https://github.com/ONLYUSEmeFEET) with AI assistance from Gemini 4 (Gemini 4 Neon) in Google Antigravity, with thanks to Tiger Electronics, the MiSTer FPGA Game.Com core team, Diskman ([diskman.com](https://www.diskman.com/)), MAME, and mGBA. Licensed under [LICENSE](LICENSE); see [credits.txt](credits.txt) for full attributions.
