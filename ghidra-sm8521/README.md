# GhidraSM8521 – Sharp SM8521 & Tiger Game.Com Extension for Ghidra

A complete **Sharp SM8521 / SM8500** SLEIGH processor module and automatic **Tiger Game.Com** ROM & BIOS loader for **Ghidra 12+**.

Built and verified against the cycle-accurate SM8521 CPU core in **Cub Spiele.Com** and tested on real Tiger Game.Com hardware firmware (`internal.bin`, `external.bin`) and retail/prototype `.tgc` cartridges.

*AI Disclosure: Developed with AI assistance from Gemini 4 (Gemini 4 Neon) in Google Antigravity.*

---

## Features

- **Sharp SM8521 SLEIGH Processor Module** (`data/languages/sm8521.slaspec` / `sm8521.sinc`)
  - Complete big-endian 16-bit instruction set (`0x00–0xFF`) with P-code semantics for Ghidra's disassembler and decompiler.
  - Models the SM8521's zero-page memory-mapped register file (`R0–R15` and `RR0–RR14` using the hardware `b2w` table `[0, 8, 2, 10, 4, 12, 6, 14]`) directly in `ram` space so every SFR/MMIO access automatically generates cross-references.
  - Full ALU flag modeling (`C`, `Z`, `S`, `V`, `D`, `H`, `B`, `I`), `CALS` internal BIOS short calls (`$1000–$1FFF`), bit operations (`BCLR`, `BSET`, `BBC`, `BBS`, `BTST`, `BMOV`, `BCMP/BAND/BOR/BXOR`), `MULT`/`DIV`, `DBNZ`, `MOVM`, and 8/16-bit indirect/indexed addressing.
- **Automatic Tiger Game.Com ROM & BIOS Loader** (`src/main/java/ghidrasm8521/GameComRomLoader.java`)
  - **1-Click Auto-Detection** for:
    - **Cartridge ROMs** (`.tgc`, `.bin`, `.rom` via the `"TigerDMGC"` signature): parses Title, Game ID, Boot MMU Bank, and Entry Point; maps the boot bank, creates `TIGER_DMGC_HEADER` & `CART_ENTRY`, and loads all remaining non-blank 8KB banks as Ghidra **overlay blocks** (`CART_BANK_XX`).
    - **External System ROM** (`external.bin`, 256KB): maps boot banks 2, 4, and 3 into `$2000`, `$4000`, and `$8000` (matching the internal BIOS boot setup) plus all remaining banks as overlays, with entry point `EXT_BIOS_ENTRY` (`$2054`).
    - **Internal BIOS** (`internal.bin`, 4KB): maps `$1000–$1FFF` with `RESET_ENTRY` (`$1020`) and interrupt vectors (`$1000–$101E`).
- **Pre-Labeled SM8521 Hardware Registers & Memory Map** (`sm8521.pspec` & `sm8521.cspec`)
  - Labels all SM8521 SFRs (`IE0/IE1`, `IR0/IR1`, `P0–P3`, `SYS`, `CKC`, `PS0/PS1`, `SPH/SPL`, `MMU0–MMU4`, `URTT–URTB`, `LCDC/LCH/LCV`, `DMC–DMVP`, `SGC/SG0–SG2/SGDA`, `TM0/TM1`, `WDTC`).
  - Pre-creates `SFR_IRAM` (`$0000–$03FF`), `VRAM` (`$A000–$DFFF`), and `NVRAM` (`$E000–$FFFF`).
- **Helper Script** (`scripts/GameComMapSetup.py`)
  - Annotates BIOS RAM variables (`$00A0–$0129`), RTC fields, and the 10-slot NVRAM high-score vault (`$FC60–$FEDF`).

---

## Installation (Pre-Built Release)

1. Download `GhidraSM8521.zip` from Releases (or build it yourself below).
2. Open Ghidra → **File → Install Extensions…**
3. Click **`+`**, select `GhidraSM8521.zip`, check **GhidraSM8521**, click **OK**, and restart Ghidra.
4. Drag & drop any Tiger Game.Com `.tgc`, `.bin`, `internal.bin`, or `external.bin` file into your Ghidra project – **Tiger Game.Com ROM / BIOS (SM8521)** and **`SM8521:BE:16:default`** will be selected automatically!

---

## Building From Source (Windows / PowerShell)

Requires **Ghidra 12.1+** and **JDK 21** (no Gradle required):

```powershell
.\build-extension.ps1 -GhidraDir "C:\path\to\ghidra_12.1.4_PUBLIC" -JavaHome "C:\path\to\jdk-21"
```

This compiles `sm8521.slaspec` → `sm8521.sla`, compiles `GameComRomLoader.java` → `lib/GhidraSM8521.jar`, and outputs `dist\GhidraSM8521.zip`.

---

## Roadmap & Contributions
- [x] Complete Sharp SM8521 SLEIGH processor specification (`sm8521.slaspec` / `sm8521.sinc`)
- [x] Tiger Game.Com MMIO SFRs, interrupt vectors, and base memory map (`sm8521.pspec` / `sm8521.cspec`)
- [x] Java `GameComRomLoader` for automatic multi-bank `.tgc`/`.bin` & BIOS loading
- [ ] Shared External BIOS syscall (`$20F1`) symbol/signature database
- [ ] DMA blit structure & 2-bpp dual-plane sprite analyzer

## License
MIT License. See [LICENSE](./LICENSE).

---

Created by [ONLYUSEmeFEET](https://github.com/ONLYUSEmeFEET) with AI assistance from Gemini 4 (Gemini 4 Neon) in Google Antigravity.
