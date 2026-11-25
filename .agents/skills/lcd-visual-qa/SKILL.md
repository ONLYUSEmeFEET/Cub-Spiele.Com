---
name: lcd-visual-qa
description: >-
  Use this skill when modifying the 200x160 2-bpp STN LCD renderer, color presets,
  LCD contrast/ghosting/pixel grid, Touch Grid overlay, Screen-Only View, Touch View,
  or Light/Dark desktop styling in Cub Spiele.Com.
---

# LCD & Emulator UI Visual QA (Zero-Blind-Edits Protocol)

Ensure all rendering, display preset, and UI layout changes in Cub Spiele.Com match the authentic 200×160 2-bpp Game.Com STN LCD and standalone desktop/touch UX standards.

## Mandatory Protocol

1. **Verify Hardware Display & UX Invariants First**
   - **LCD Geometry & Format:** 200×160 passive-matrix STN LCD, 2-bpp (4 shades), calibrated reflective olive-green default palette (`#b9c48a`) in `src/emulator/lcd.ts`.
   - **Display Controls:** Keep Screen Color Presets, Custom Screen Colors, LCD Contrast (`0%–100%`), LCD Ghosting (`0%–100%`), and LCD Pixel Grid working cleanly across integer (`1×–8×`) and `Full` scaling.
   - **Touch Screen Rules:** Never add touch pulse/ripple animations to `LCDScreen.tsx`. Preserve the continuous Touch Grid Visibility Slider (`0%–100%`, `touchGridOpacity`).
   - **Layout Modes:** Preserve **Screen-Only Mode** as the desktop default (`src/components/ScreenOnlyView.tsx`) and **Touch View** (`src/components/GameComConsole.tsx`) with `Compact`/`Standard`/`Large` controls, plus Light/Dark appearance and hidden-by-default Status Bar (`Ctrl+B`).
   - **No Synthetic UI Audio:** Never add frontend click/tap beeps to buttons or touch targets.

2. **Check Pixel Scaling & Rendering Accuracy**
   - Verify crisp nearest-neighbor rendering for integer scaling modes and no subpixel blur, aspect distortion, or clipping at `1×`–`4×` and `Full` window sizes.
   - Verify overlay alignment (Touch Grid and LCD Pixel Grid) stays locked to the 200×160 framebuffer bounds across both Screen-Only and Touch Views.

3. **Visual Inspection Before Reporting Done (No Blind UI Commits)**
   - After modifying `src/emulator/lcd.ts`, `LCDScreen.tsx`, `TopBar.tsx`, `ScreenOnlyView.tsx`, or `GameComConsole.tsx`, capture or render the updated view (dev server screenshot or frame capture) and visually inspect it with `read_file` when feasible.
   - Check both **Light** and **Dark** themes, menu dropdown alignment, and readability before signing off.
