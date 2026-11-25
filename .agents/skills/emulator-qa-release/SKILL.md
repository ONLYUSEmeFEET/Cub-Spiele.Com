---
name: emulator-qa-release
description: >-
  Use this skill when running typechecks, verifying SM8521 hardware invariants,
  checking audio/UI/NVRAM regressions, or building and verifying Cub Spiele.Com
  web and Windows x64 release artifacts.
---

# Emulator QA & Release Manager

Verify Cub Spiele.Com builds cleanly, passes all hardware and UX invariants, and produces verified release artifacts.

## Procedure

1. **Run Automated Typecheck**
   - Run `npm run lint` (`tsc --noEmit`) and fix all TypeScript errors before building releases.
   - Never weaken types, silence errors with unsafe casts, or skip `npm run lint`.

2. **Verify Hardware & UX Invariants Checklist**
   - **Branding:** Confirm **Cub Spiele.Com** (`CubSpieleCom.exe`) branding is consistent across UI and release outputs.
   - **SM8521 Core (`src/emulator/sm8521.ts`):** Confirm `w(r)` 16-bit masking, ALU `FLAG_V`/`FLAG_S` logic, and `PS0`/`$001E` mirror sync remain intact.
   - **NVRAM Vault (`src/emulator/nvramHighScores.ts`):** Confirm 64-byte `rawSlot` preservation and `0x00` padding (never `0xFF`) for *Lights Out* (`$0917`) and binary save slots.
   - **Audio (`src/emulator/sound.ts`):** Confirm initial volume is `20%` (`0.2`) and zero synthetic frontend UI sounds were introduced.
   - **Touch & Layout:** Confirm no touch ripple/pulse animations, continuous `0%–100%` Touch Grid slider intact, and Screen-Only desktop default preserved.

3. **Build & Verify Release Artifacts**
   - Run `npm run release:win` to build the production web bundle, `CubSpieleCom.exe`, portable Win64 ZIP, and `public/releases/releases-manifest.json`.
   - Confirm `git status` is clean of temporary scratch files, `.tgc`/`.bin` ROMs, or unintended artifacts.
   - When cutting a version bump, use `npm run version:bump` so `package.json`, `public/sw.js`, and docs stay synchronized.
