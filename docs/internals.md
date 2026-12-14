# Cub Spiele.Com: Technical Internals

This document covers the emulated Tiger Game.Com hardware architecture, memory/NVRAM layouts, Hardcore Mode cryptographic verification, and packaging scripts for `Cub-Spiele.Com`.

## Emulated Hardware Architecture

- **CPU Core:** Cycle-accurate Sharp **SM8521** 8/16-bit microcontroller running at 4.9152 MHz.
- **Video:** Hardware DMA blitter and 16 KB 2-bpp STN passive-matrix LCD scanline renderer (`200x160`) with calibrated hardware palettes: 1997 Original Olive Green (`#71-500`), 1999 Pocket Pro Backlit Green (`#71-520`), Silver Grey (`#71-530`), Warm Amber Compact (`#71-510`), Crisp High Contrast, and custom 2-shade blending.
- **Audio:** 8-bit `SGDA ($004E)` DAC plus SG0/SG1 wavetable and SG2 noise channels.
- **Cartridge & Peripherals:** Dual cartridge bays with hardware `P3` chip-select isolation, `MMU1..MMU4` cartridge detection, Tiger Web Link (`gclink`), Virtual Hayes AT Modem (`Internet`), and 13x10 resistive touchscreen matrix.
- **Prototype Compatibility:** Supports the unreleased *Castlevania: Symphony of the Night* (`$0448`) prototype with double-buffered VRAM page-flip synchronization.
- **BIOS:** Ships with the original Tiger Game.Com internal and external BIOS (`public/bios/internal.bin`, `public/bios/external.bin`, `src/emulator/officialBiosData.ts`) by design.

## High Score Vault & Hardcore Mode

- **NVRAM High Score Vault (`$FC60-$FEDF`):** Tracks per-profile NVRAM score entries and supports `.json` and `.nvram` import/export.
- **Hardcore Mode Integrity:** Locks save state loading (`F8`), enforces `>= 1.0x` native 4.9152 MHz clock speed, disables CPU debugger stepping, and signs NVRAM score writes using a rolling input entropy hash (`FNV-1a` + `MD5` seal) exported as portable Signed Score Certificates (`CSC1-...`) synced with `/api/leaderboards`.

## Packaging & Version Sync Scripts

- `npm run lint`: Runs `node scripts/verify-version.mjs && tsc --noEmit`.
- `npm run dist:win`: Builds Windows x64 Electron installer/portable bundles.
- `npm run dist:mac`: Builds Universal macOS (`ARM64` + `x86_64`) app bundle.
- `npm run release:win`: Builds single-file self-contained `CubSpieleCom.exe` and release manifests.
- `capacitor.config.json`, `manifest.webmanifest`, and `public/sw.js`: Power Android APK and offline PWA builds.
