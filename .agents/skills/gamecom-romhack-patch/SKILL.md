---
name: gamecom-romhack-patch
description: >-
  Use this skill when developing, editing, or verifying Tiger Game.Com / Sharp SM8521
  ROM patches ("Reborn" editions), hand-assembling SM8521 patches, converting 2-bpp
  dual-plane sprites, creating Reborn cartridge labels, or running headless harness QA.
---

# Game.Com / SM8521 ROM Patching ("Reborn" Workflow)

Build, verify, and package hardware-compatible Sharp SM8521 ROM patches (`.bps` / `.ips`) without emulator-only hooks.

## 1. SM8521 Hand-Assembly & Patch Builder Safety
- **Verify Opcodes Against `src/emulator/sm8521.ts`:** Never guess SM8521 encodings from memory.
  - Word register pair mapping is non-sequential: `sm8500_b2w = [0, 8, 2, 10, 4, 12, 6, 14]` (`0=RR0, 1=RR8, 2=RR2, 3=RR10, 4=RR4, 5=RR12, 6=RR6, 7=RR14`).
  - Example: `7C xx xx` is `MOVW RR4, #imm16` (not `RR8`); `3A a2 ww` is `MOVW RR4, ww(RR2)`; `3A 8a ww` is `MOVW RR8, ww(RR2)`.
  - `3A` addressing modes (`r1 & 0xC0`): `0x00=@rr`, `0x40=(rr)+`, `0x80=ww(rr)`, `0xC0=-(rr)`.
- **Guard Every Patch Site:** Always `assert` the original bytes before overwriting, `assert` target caves are `0x00`/`0xFF`, and ensure every replacement slice has the exact same length as the target range (`len(dst) == b - a`) so ROM offsets never shift.
- **Check Optimization Side Effects:** When adding an early-out hook (e.g., bounding-box skip), verify no downstream routine relies on registers populated by the skipped code (e.g., `RF2/RF4` player coordinates in *Sonic Jam*'s `62D9h`).

## 2. 2-bpp Dual-Plane Sprite Conversion
- **Sample In-ROM Sprites First:** Before encoding a new character sprite, dump an existing sprite of that character (e.g., Idle `st 00`) from the ROM across both DMA planes (`dmbr` and `dmbr + 1`) to match its exact shade distribution (`W` opaque white in `dmbr + 1`, `1` light gray, `2` dark gray, `3` black).
- **Verify Sprite Header Layout:** Check the engine's exact header byte order (e.g., *Sonic Jam* `62C0h` uses `[w, h, sy_row, sx_col, dmbr]`, where byte 2 is the 64-byte row index and byte 3 is the pixel column).

## 3. Reborn Cartridge Labels
- **Edit Original Label Art Directly:** Unless the user explicitly asks for brand-new artwork, derive Reborn labels directly from the original label image (`public/assets/labels/<game>.jpg`) using clean tonal adjustments (e.g., darkened night-blue sky) and a crisp `REBORN` badge.
- Visually inspect the generated `.jpg` with `read_file` before committing.

## 4. Headless Harness Verification (Full-Cycle QA)
- Run the emulator harness with the exact argument order:
  `npx.cmd tsx tools/cv_patch/harness.ts "<rom.tgc>" "<script.json>" "<outDir>"`
- **Test Full Cycles & Both Directions:** For bidirectional moves or multi-stage behaviors (e.g., Right → Turn → Left → Turn → Right, or Hit → Burst → Bounce → Collect), capture screenshots and RAM watches (`watch`/`log`) across the entire cycle and visually inspect every keyframe PNG with `read_file`.

## 5. Documentation & Release Sync
- Update `patches/README-<GAME>-REBORN.md` and `src/emulator/cartridge.ts` metadata to match the shipped patch features.
- Rebuild both `.bps` and `.ips` patches (`patches/` and `public/patches/`) and run `npm.cmd run lint` and `npm.cmd run release:win` before pushing.
