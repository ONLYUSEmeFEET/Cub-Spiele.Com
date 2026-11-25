---
name: sm8521-hardware-recon
description: >-
  Use this skill when investigating Sharp SM8521 CPU opcodes, ALU flags, MMU banking,
  DMA blitter behavior, 16KB VRAM, 8KB NVRAM save slots, audio registers, or game compatibility
  bugs before editing emulator core files.
---

# SM8521 Hardware Recon & Subsystem Tracer (Read-Only)

Perform disciplined, read-only reconnaissance on Cub Spiele.Com's Sharp SM8521 emulator core before proposing or writing fixes so every change is grounded in verified hardware behavior.

## Procedure

1. **Load Hardware Ground Truth First**
   - Read `GEMINI.md` and `.agents/rules/sm8521-hardware-accuracy.md` before modifying any emulator core file.
   - Note the active hardware invariants that must never be broken:
     - `w(r)` indexed internal RAM addressing (`0x5A`/`0x5B`, `case 0x80` in `src/emulator/sm8521.ts`) must keep 16-bit masking (`& 0xFFFF`) so `$0100–$03FF` accesses never wrap into `$0000–$00FF` SFRs.
     - 8-bit `ADC` and 16-bit `ADDW`/`ADCW` signed overflow (`FLAG_V`) and 16-bit logical (`ANDW`/`ORW`/`XORW`) `FLAG_S`/`FLAG_V` rules.
     - `PS0` (`$001B`) and `PS0_MIRROR` (`$001E`) synchronization.
     - Full 64-byte hardware NVRAM slot preservation (`$FC60–$FEDF`), padded with `0x00` (never `0xFF`) so *Lights Out* (`$0917`) binary level progress bytes (`+0x12..+0x17`) stay intact.
     - Pure hardware audio only (`SGDA $004E` DAC, `SG0`/`SG1`/`SG2`, BIOS clips) at `20%` (`0.2`) default volume.

2. **Trace Before Proposing Changes**
   - Inspect the exact subsystem implementation:
     - CPU, MMU (`$0010–$0013`), DMA Blitter (`$0020–$002D`), P3 bit 6 dual cartridge isolation: `src/emulator/sm8521.ts`
     - LCD 200×160 2-bpp renderer: `src/emulator/lcd.ts`
     - Audio engine: `src/emulator/sound.ts`
     - NVRAM Vault & binary saves: `src/emulator/nvramHighScores.ts`
     - System coordinator & cartridge slots: `src/emulator/gamecomSystem.ts`, `src/emulator/cartridge.ts`
   - Record exact register addresses, bank mappings, bit masks, and cycle/timing assumptions.

3. **Separate Verified Facts from Hypotheses**
   - Present findings in two clear sections:
     - **Verified** (cited directly from `src/emulator/*.ts`, SM8521 register map, or confirmed execution trace).
     - **Hypotheses to Verify** (suspected timing, flag, DMA, or banking issues to confirm before editing).

4. **Check Side Effects Across Games & BIOS**
   - Before proposing a CPU, MMU, DMA, or NVRAM change, check how it affects the official BIOS (`internal.bin` / `external.bin`), dual-cartridge switching, and existing compatibility workarounds (e.g., *Lights Out* `$0917`, *Castlevania* `$0448/$0449`, *CV REBORN* `$B745/$B746`, *SONIC REB* `$B73F`).
