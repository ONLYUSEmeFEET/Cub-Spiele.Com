import { useState, useEffect, useCallback, useRef } from 'react';
import { Power } from 'lucide-react';
import { GameComSystem } from './emulator/gamecomSystem';
import { TopBar } from './components/TopBar';
import { TouchView } from './components/GameComConsole';
import { ScreenOnlyView } from './components/ScreenOnlyView';
import { AccuracyFixesModal } from './components/AccuracyFixesModal';
import { RomLibraryModal } from './components/RomLibraryModal';
import { DebuggerModal } from './components/DebuggerModal';
import { KeybindsModal } from './components/KeybindsModal';
import { HighScoreVaultModal } from './components/HighScoreVaultModal';
import { PhoneBookModal } from './components/PhoneBookModal';
import { BiosManagerModal } from './components/BiosManagerModal';
import { WindowsReleaseModal } from './components/WindowsReleaseModal';
import { ColorCustomizerModal } from './components/ColorCustomizerModal';
import { CompeteLinkModal } from './components/CompeteLinkModal';
import { VirtualModemModal } from './components/VirtualModemModal';
import { AboutModal } from './components/AboutModal';
import { SaveStatesModal } from './components/SaveStatesModal';
import { OverlayMenu } from './components/OverlayMenu';
import { GameComButtons, ScreenshotOptions } from './emulator/types';
import { parseRecompLaunchContext, RecompLaunchContext } from './emulator/recompLauncher';

export function App() {
  const [system] = useState<GameComSystem>(() => new GameComSystem());
  const [, setTick] = useState(0);

  // Modals state
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isAccuracyOpen, setIsAccuracyOpen] = useState(false);
  const [isDebuggerOpen, setIsDebuggerOpen] = useState(false);
  const [isKeybindsOpen, setIsKeybindsOpen] = useState(false);
  const [isHighScoresOpen, setIsHighScoresOpen] = useState(false);
  const [highScoresInitialTab, setHighScoresInitialTab] = useState<
    'leaderboard' | 'profiles' | 'nvram' | 'retroachievements'
  >('leaderboard');
  const [isPhoneBookOpen, setIsPhoneBookOpen] = useState(false);
  const [isBiosOpen, setIsBiosOpen] = useState(false);
  const [isWindowsReleaseOpen, setIsWindowsReleaseOpen] = useState(false);
  const [isColorCustomizerOpen, setIsColorCustomizerOpen] = useState(false);
  const [isLinkCableOpen, setIsLinkCableOpen] = useState(false);
  const [isVirtualModemOpen, setIsVirtualModemOpen] = useState(false);
  const [isSaveStatesOpen, setIsSaveStatesOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isOverlayMenuOpen, setIsOverlayMenuOpen] = useState(false);
  const [isFullscreenActive, setIsFullscreenActive] = useState(false);
  const preOverlayPausedRef = useRef<boolean>(false);
  const isOverlayOpenRef = useRef<boolean>(false);
  const hasBlockingModalRef = useRef<boolean>(false);

  // Drag & Drop ROM overlay state
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const forceUpdate = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const handleTakeScreenshot = useCallback(
    (override?: Partial<ScreenshotOptions>) => {
      const snap = system.captureScreenshot(override);
      showToast(
        `Screenshot saved: ${snap.filename} (${snap.width}x${snap.height} ${snap.format.toUpperCase()})`
      );
      forceUpdate();
    },
    [system, showToast, forceUpdate]
  );

  const openOverlayMenu = useCallback(() => {
    if (isOverlayOpenRef.current) return;
    preOverlayPausedRef.current = system.isPaused;
    system.isPaused = true;
    isOverlayOpenRef.current = true;
    setIsOverlayMenuOpen(true);
    forceUpdate();
  }, [system, forceUpdate]);

  const closeOverlayMenu = useCallback(() => {
    if (!isOverlayOpenRef.current) return;
    isOverlayOpenRef.current = false;
    setIsOverlayMenuOpen(false);
    system.isPaused = preOverlayPausedRef.current;
    forceUpdate();
  }, [system, forceUpdate]);

  useEffect(() => {
    hasBlockingModalRef.current =
      isLibraryOpen ||
      isAccuracyOpen ||
      isDebuggerOpen ||
      isKeybindsOpen ||
      isHighScoresOpen ||
      isPhoneBookOpen ||
      isBiosOpen ||
      isWindowsReleaseOpen ||
      isColorCustomizerOpen ||
      isLinkCableOpen ||
      isVirtualModemOpen ||
      isSaveStatesOpen ||
      isAboutOpen;
  }, [
    isLibraryOpen,
    isAccuracyOpen,
    isDebuggerOpen,
    isKeybindsOpen,
    isHighScoresOpen,
    isPhoneBookOpen,
    isBiosOpen,
    isWindowsReleaseOpen,
    isColorCustomizerOpen,
    isLinkCableOpen,
    isVirtualModemOpen,
    isSaveStatesOpen,
    isAboutOpen
  ]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreenActive(Boolean(document.fullscreenElement));
      forceUpdate();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [forceUpdate]);

  // Periodic UI refresh for FPS and status bar + Electron menu bridge + Competitive callbacks
  useEffect(() => {
    system.applyThemeToDom();
    const interval = setInterval(() => {
      forceUpdate();
    }, 500);

    system.onHardcoreViolation = (reason) => {
      showToast(reason);
    };

    system.onScoreRecorded = (entry, meta) => {
      forceUpdate();
      if (!system.settings.highScoreNotifications || !meta?.scoreBroken) {
        return;
      }
      const loadedCart = system.getActiveCartridge();
      const matchesLoadedGame =
        Boolean(loadedCart) &&
        (loadedCart?.headerGameId === entry.gameId ||
          (loadedCart?.title &&
            entry.gameTitle &&
            loadedCart.title.toLowerCase() === entry.gameTitle.toLowerCase()));
      if (!matchesLoadedGame) {
        return;
      }
      showToast(
        `New High Score! ${entry.playerName}: ${entry.scoreText} in ${entry.gameTitle} (${
          entry.verification?.hardcoreVerified ? 'HARDCORE VERIFIED' : 'Softcore'
        })`
      );
    };

    system.retroAchievements.setNotificationHandler((title, subtitle) => {
      if (
        !system.settings.advancedMode ||
        !system.settings.enableRetroAchievements ||
        !system.retroAchievements.isLoggedIn()
      ) {
        return;
      }
      showToast(`${title} — ${subtitle}`);
      forceUpdate();
    });

    system.onScreenSettingsSynced = () => {
      forceUpdate();
    };

    const desktop = (window as any).gamecomDesktop;
    if (desktop && typeof desktop.onMenuAction === 'function') {
      desktop.onMenuAction((action: string) => {
        if (action === 'open-link-cable') {
          setIsLinkCableOpen(true);
        } else if (action === 'launch-second-instance') {
          system.linkCable.launchSecondInstanceWindow();
          forceUpdate();
        } else if (action === 'toggle-background-input') {
          system.settings.backgroundInput = !system.settings.backgroundInput;
          system.saveInputSettingsToStorage();
          showToast(
            `Background Input: ${system.settings.backgroundInput ? 'Enabled (60Hz)' : 'Focused Only'}`
          );
          forceUpdate();
        } else if (action === 'open-library') {
          setIsLibraryOpen(true);
        } else if (action === 'open-high-scores' || action === 'open-vault') {
          setHighScoresInitialTab('leaderboard');
          setIsHighScoresOpen(true);
        } else if (action === 'open-achievements') {
          setHighScoresInitialTab(
            system.settings.advancedMode && system.settings.enableRetroAchievements
              ? 'retroachievements'
              : 'leaderboard'
          );
          setIsHighScoresOpen(true);
        } else if (action === 'open-debugger') {
          setIsDebuggerOpen(true);
        } else if (action === 'open-keybinds') {
          setIsKeybindsOpen(true);
        } else if (action === 'open-accuracy') {
          setIsAccuracyOpen(true);
        } else if (action === 'open-bios') {
          setIsBiosOpen(true);
        } else if (action === 'open-about') {
          setIsAboutOpen(true);
        }
      });
    }

    let unsubscribeRomLoaded: (() => void) | undefined;
    if (desktop && typeof desktop.onRomLoaded === 'function') {
      unsubscribeRomLoaded = desktop.onRomLoaded(
        async (payload: { name: string; slot?: 1 | 2; bytes: number[] }) => {
          try {
            const bytes = new Uint8Array(payload.bytes);
            const file = new File([bytes], payload.name);
            const slot: 1 | 2 = payload.slot === 2 ? 2 : 1;
            const cart = await system.loadRomFromFile(file, slot);
            showToast(`Loaded "${cart.title}" into Slot ${slot}`);
            forceUpdate();
          } catch (err) {
            showToast(`ROM Error: ${(err as Error).message}`);
          }
        }
      );
    }

    return () => {
      clearInterval(interval);
      unsubscribeRomLoaded?.();
    };
  }, [system, forceUpdate, showToast]);

  // RecompLauncher runtime integration (CLI flags, Big Picture mode, and ROM auto-loading)
  useEffect(() => {
    let cancelled = false;

    const applyLaunchContext = async (ctx: RecompLaunchContext) => {
      if (cancelled) return;

      if (ctx.viewMode) {
        system.setViewMode(ctx.viewMode);
      }
      if (ctx.screenScale === 'full') {
        system.setScreenFitMode('full');
      } else if (typeof ctx.screenScale === 'number') {
        system.setScreenScale(ctx.screenScale);
      }
      if (ctx.palette) {
        system.applyScreenPreset(ctx.palette, false);
      }
      if (ctx.pixelGrid !== null) {
        system.settings.pixelGrid = ctx.pixelGrid;
      }
      if (ctx.vsync !== null && system.settings.vsync !== ctx.vsync) {
        system.toggleVsync();
      }
      if (ctx.volume !== null) {
        const vol = Math.max(0, Math.min(1, ctx.volume / 100));
        system.settings.volume = vol;
        system.sound.setVolume(vol);
      }
      if (ctx.hardcore !== null && system.retroAchievements.config.hardcoreMode !== ctx.hardcore) {
        system.toggleHardcoreMode();
      }
      if (ctx.fastBoot !== null && system.settings.fastBoot !== ctx.fastBoot) {
        system.toggleFastBoot();
      }
      if (ctx.isRecompLauncher && ctx.mode === 'bigpicture') {
        system.settings.backgroundInput = false;
        system.settings.showBottomBar = false;
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (ctx.fullscreen === true && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }

      const loadRomFromUrl = async (romUrl: string, slot: 1 | 2) => {
        try {
          const resp = await fetch(romUrl);
          if (!resp.ok) return;
          const buf = new Uint8Array(await resp.arrayBuffer());
          const urlPath = decodeURIComponent(romUrl.split('?')[0]);
          const fileName = urlPath.split(/[\\/]/).pop() || `cart${slot}.tgc`;
          const file = new File([buf], fileName);
          const cart = await system.loadRomFromFile(file, slot);
          if (!cancelled) {
            showToast(`Loaded "${cart.title}" into Slot ${slot}`);
          }
        } catch {
          // Ignore unreachable local file URLs
        }
      };

      if (ctx.romUrl) {
        await loadRomFromUrl(ctx.romUrl, 1);
      }
      if (ctx.rom2Url) {
        await loadRomFromUrl(ctx.rom2Url, 2);
      }

      if (!cancelled) {
        forceUpdate();
      }
    };

    const desktop = (window as any).gamecomDesktop;
    if (desktop && typeof desktop.getInfo === 'function') {
      desktop
        .getInfo()
        .then((info: any) => applyLaunchContext(parseRecompLaunchContext(info)))
        .catch(() => applyLaunchContext(parseRecompLaunchContext()));
    } else {
      applyLaunchContext(parseRecompLaunchContext());
    }

    return () => {
      cancelled = true;
    };
  }, [system, forceUpdate, showToast]);

  // Global Keyboard Controls, Virtual Stylus & Gamepad Polling
  useEffect(() => {
    const heldStylusDirs = {
      up: false,
      down: false,
      left: false,
      right: false
    };
    const heldKeyboardButtons = new Set<keyof GameComButtons>();
    const forwardedP2Keys = new Map<string, keyof GameComButtons>();

    const hasKey = (
      action: keyof typeof system.settings.inputBindings.keyboard,
      code: string
    ) => system.settings.inputBindings.keyboard[action]?.includes(code) ?? false;

    const getDpadDirForCode = (
      code: string
    ): 'up' | 'down' | 'left' | 'right' | null => {
      if (hasKey('dpadUp', code)) return 'up';
      if (hasKey('dpadDown', code)) return 'down';
      if (hasKey('dpadLeft', code)) return 'left';
      if (hasKey('dpadRight', code)) return 'right';
      return null;
    };

    const getStylusDirForCode = (
      code: string
    ): 'up' | 'down' | 'left' | 'right' | null => {
      if (hasKey('stylusUp', code)) return 'up';
      if (hasKey('stylusDown', code)) return 'down';
      if (hasKey('stylusLeft', code)) return 'left';
      if (hasKey('stylusRight', code)) return 'right';
      return null;
    };

    const getActionButtonForCode = (
      code: string
    ): keyof GameComButtons | null => {
      if (hasKey('buttonA', code)) return 'a';
      if (hasKey('buttonB', code)) return 'b';
      if (hasKey('buttonC', code)) return 'c';
      if (hasKey('buttonD', code)) return 'd';
      if (hasKey('menu', code)) return 'menu';
      if (hasKey('pause', code)) return 'pause';
      if (hasKey('sound', code)) return 'sound';
      return null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (
        e.code === 'Escape' &&
        !isOverlayOpenRef.current &&
        !hasBlockingModalRef.current &&
        !document.querySelector('[data-topbar-dropdown]')
      ) {
        e.preventDefault();
        openOverlayMenu();
        return;
      }

      if (isOverlayOpenRef.current) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyO') {
        e.preventDefault();
        setIsLibraryOpen(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyR') {
        e.preventDefault();
        system.resetSystem(system.settings.fastBoot ? 'MAIN_MENU' : 'NONE');
        showToast('System Reset');
        forceUpdate();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyB') {
        e.preventDefault();
        const visible = system.toggleBottomBar();
        showToast(visible ? 'Status Bar Shown' : 'Status Bar Hidden (Ctrl+B to show)');
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('toggleStylusMode', e.code)) {
        e.preventDefault();
        const active = system.toggleDpadStylusMode();
        showToast(
          active
            ? 'Virtual Stylus Mode ON (D-Pad moves Stylus)'
            : 'Virtual Stylus Mode OFF (D-Pad controls D-Pad)'
        );
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('saveState', e.code)) {
        e.preventDefault();
        const res = system.saveState(system.activeSaveSlot);
        showToast(res.message);
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('loadState', e.code)) {
        e.preventDefault();
        const res = system.loadState(system.activeSaveSlot);
        if (!system.retroAchievements.config.hardcoreMode || res.ok) {
          showToast(res.message);
        }
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('screenshot', e.code)) {
        e.preventDefault();
        handleTakeScreenshot();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('powerToggle', e.code)) {
        e.preventDefault();
        system.powerToggle();
        showToast(system.isPoweredOn ? 'Power On' : 'Power Off');
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('fullscreen', e.code)) {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
        return;
      }

      if (
        (e.altKey && e.code === 'KeyM') ||
        (!e.ctrlKey && !e.metaKey && !e.altKey && hasKey('toggleMenuBar', e.code))
      ) {
        e.preventDefault();
        const hidden = system.toggleMenuBar();
        showToast(hidden ? 'Menu Bar Hidden (F4 or Esc to restore)' : 'Menu Bar Shown');
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('cycleScaling', e.code)) {
        e.preventDefault();
        const label = system.cycleScreenScaling();
        showToast(`Screen Scaling: ${label}`);
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('cyclePalette', e.code)) {
        e.preventDefault();
        const name = system.cycleScreenPreset(1);
        showToast(`Display Preset: ${name}`);
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('frameAdvance', e.code)) {
        e.preventDefault();
        const stepped = system.frameAdvance();
        if (stepped) {
          showToast('Frame Advance (+1 Frame)');
        }
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('rewind', e.code)) {
        e.preventDefault();
        const rewound = system.rewindStep();
        if (rewound) {
          showToast(`Rewound (-15 Frames, ${system.getRewindSnapshotsCount()} left)`);
        } else if (!system.retroAchievements.config.hardcoreMode) {
          showToast('Rewind Buffer Empty');
        }
        forceUpdate();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && hasKey('reset', e.code)) {
        e.preventDefault();
        system.resetSystem(system.settings.fastBoot ? 'MAIN_MENU' : 'NONE');
        forceUpdate();
        return;
      }

      // Stylus Touch / Tap Keys
      const p2NumpadMap: Record<string, keyof GameComButtons> = {
        Numpad8: 'up',
        Numpad2: 'down',
        Numpad5: 'down',
        Numpad4: 'left',
        Numpad6: 'right',
        Numpad7: 'a',
        Numpad9: 'b',
        Numpad1: 'c',
        Numpad3: 'd',
        NumpadEnter: 'pause'
      };
      const canForwardP2 = () =>
        system.linkCable.mode === 'same-pc' &&
        system.linkCable.status === 'connected' &&
        system.linkCable.instanceNumber === 1 &&
        system.linkCable.forwardP2Input;

      if (canForwardP2() && p2NumpadMap[e.code]) {
        e.preventDefault();
        if (!e.repeat) {
          const p2Btn = p2NumpadMap[e.code];
          forwardedP2Keys.set(e.code, p2Btn);
          system.linkCable.sendP2Input({ [p2Btn]: true });
        }
        return;
      }

      if (hasKey('stylusTouch', e.code)) {
        e.preventDefault();
        if (!e.repeat) {
          system.setVirtualStylusTouch(true);
          forceUpdate();
        }
        return;
      }

      // Dedicated Stylus Movement Keys
      const stylusDir = getStylusDirForCode(e.code);
      if (stylusDir) {
        e.preventDefault();
        if (system.virtualStylus.snapToGrid) {
          if (!e.repeat) {
            system.stepVirtualStylusGridCell(
              stylusDir === 'left' ? -1 : stylusDir === 'right' ? 1 : 0,
              stylusDir === 'up' ? -1 : stylusDir === 'down' ? 1 : 0
            );
            forceUpdate();
          }
        } else {
          heldStylusDirs[stylusDir] = true;
          system.virtualStylus.visible = true;
        }
        return;
      }

      // D-Pad or D-Pad-Stylus-Mode Keys
      const dpadDir = getDpadDirForCode(e.code);
      if (dpadDir) {
        e.preventDefault();
        if (system.virtualStylus.dpadStylusMode) {
          if (system.virtualStylus.snapToGrid) {
            if (!e.repeat) {
              system.stepVirtualStylusGridCell(
                dpadDir === 'left' ? -1 : dpadDir === 'right' ? 1 : 0,
                dpadDir === 'up' ? -1 : dpadDir === 'down' ? 1 : 0
              );
              forceUpdate();
            }
          } else {
            heldStylusDirs[dpadDir] = true;
            system.virtualStylus.visible = true;
          }
        } else {
          heldKeyboardButtons.add(dpadDir);
          system.setButton(dpadDir, true);
          forceUpdate();
        }
        return;
      }

      const mapped = getActionButtonForCode(e.code);
      if (mapped) {
        e.preventDefault();
        heldKeyboardButtons.add(mapped);
        system.setButton(mapped, true);
        forceUpdate();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const p2NumpadMap: Record<string, keyof GameComButtons> = {
        Numpad8: 'up',
        Numpad2: 'down',
        Numpad5: 'down',
        Numpad4: 'left',
        Numpad6: 'right',
        Numpad7: 'a',
        Numpad9: 'b',
        Numpad1: 'c',
        Numpad3: 'd',
        NumpadEnter: 'pause'
      };
      const canForwardP2 = () =>
        system.linkCable.mode === 'same-pc' &&
        system.linkCable.status === 'connected' &&
        system.linkCable.instanceNumber === 1 &&
        system.linkCable.forwardP2Input;

      const forwardedBtn = forwardedP2Keys.get(e.code);
      if (forwardedBtn) {
        e.preventDefault();
        forwardedP2Keys.delete(e.code);
        system.linkCable.sendP2Input({ [forwardedBtn]: false });
        return;
      }
      if (canForwardP2() && p2NumpadMap[e.code]) {
        e.preventDefault();
        system.linkCable.sendP2Input({ [p2NumpadMap[e.code]]: false });
        return;
      }

      if (hasKey('stylusTouch', e.code)) {
        e.preventDefault();
        system.setVirtualStylusTouch(false);
        forceUpdate();
        return;
      }

      const stylusDir = getStylusDirForCode(e.code);
      if (stylusDir) {
        e.preventDefault();
        heldStylusDirs[stylusDir] = false;
        return;
      }

      const dpadDir = getDpadDirForCode(e.code);
      if (dpadDir) {
        e.preventDefault();
        heldStylusDirs[dpadDir] = false;
        heldKeyboardButtons.delete(dpadDir);
        system.setButton(dpadDir, false);
        forceUpdate();
        return;
      }

      const mapped = getActionButtonForCode(e.code);
      if (mapped) {
        e.preventDefault();
        heldKeyboardButtons.delete(mapped);
        system.setButton(mapped, false);
        forceUpdate();
      }
    };

    // Track previous gamepad button states so Keyboard & Gamepad coexist cleanly
    const prevPadButtons: Record<keyof GameComButtons, boolean> = {
      up: false,
      down: false,
      left: false,
      right: false,
      a: false,
      b: false,
      c: false,
      d: false,
      menu: false,
      pause: false,
      sound: false,
      power: false,
      reset: false
    };
    let prevPadStylusTouch = false;
    let prevPadL3 = false;
    let prevPadOverlayCombo = false;
    const prevP2PadButtons: Partial<Record<keyof GameComButtons, boolean>> = {};

    const releasePadButtons = () => {
      let changed = false;
      (Object.keys(prevPadButtons) as (keyof GameComButtons)[]).forEach((k) => {
        if (prevPadButtons[k]) {
          prevPadButtons[k] = false;
          system.setButton(k, false);
          changed = true;
        }
      });
      if (prevPadStylusTouch) {
        prevPadStylusTouch = false;
        system.setVirtualStylusTouch(false);
        changed = true;
      }
      prevPadL3 = false;

      const p2Release: Partial<Record<keyof GameComButtons, boolean>> = {};
      let hasP2Release = false;
      (Object.keys(prevP2PadButtons) as (keyof GameComButtons)[]).forEach((k) => {
        if (prevP2PadButtons[k]) {
          prevP2PadButtons[k] = false;
          p2Release[k] = false;
          hasP2Release = true;
        }
      });
      if (hasP2Release) {
        system.linkCable.sendP2Input(p2Release);
      }
      if (changed) forceUpdate();
    };

    const releaseAllActiveInputs = () => {
      heldStylusDirs.up = false;
      heldStylusDirs.down = false;
      heldStylusDirs.left = false;
      heldStylusDirs.right = false;

      let changed = false;
      if (heldKeyboardButtons.size > 0) {
        for (const btn of heldKeyboardButtons) {
          system.setButton(btn, false);
        }
        heldKeyboardButtons.clear();
        changed = true;
      }
      if (forwardedP2Keys.size > 0) {
        const p2Release: Partial<Record<keyof GameComButtons, boolean>> = {};
        for (const btn of forwardedP2Keys.values()) {
          p2Release[btn] = false;
        }
        forwardedP2Keys.clear();
        system.linkCable.sendP2Input(p2Release);
      }
      system.setVirtualStylusTouch(false);
      releasePadButtons();
      if (changed) forceUpdate();
    };

    const pollInputTick = () => {
      // 1. Apply continuous keyboard stylus movement
      const kDx = (heldStylusDirs.right ? 1 : 0) - (heldStylusDirs.left ? 1 : 0);
      const kDy = (heldStylusDirs.down ? 1 : 0) - (heldStylusDirs.up ? 1 : 0);
      if (kDx !== 0 || kDy !== 0) {
        const spd = system.settings.stylusSpeed;
        const norm = kDx !== 0 && kDy !== 0 ? 0.7071 : 1;
        system.moveVirtualStylus(kDx * spd * norm, kDy * spd * norm);
      }

      // 2. Poll HTML5 Gamepad API (respecting Background Input setting)
      const isFocused = document.hasFocus();
      if (!isFocused && !system.settings.backgroundInput) {
        releasePadButtons();
        return;
      }

      const rawPads = navigator.getGamepads ? navigator.getGamepads() : [];
      const connectedPads: Gamepad[] = [];
      for (let i = 0; i < rawPads.length; i++) {
        const p = rawPads[i];
        if (p && p.connected) connectedPads.push(p);
      }
      if (connectedPads.length === 0) {
        releasePadButtons();
        return;
      }

      let activePad: Gamepad | null = null;
      if (system.settings.gamepadIndex >= 0) {
        activePad = rawPads[system.settings.gamepadIndex] || null;
      } else {
        // Auto-select controller for single or dual-instance play
        if (connectedPads.length >= 2 && system.linkCable.instanceNumber === 2) {
          activePad = connectedPads[1];
        } else if (
          connectedPads.length === 1 &&
          system.linkCable.mode === 'same-pc' &&
          system.linkCable.status === 'connected'
        ) {
          // When 1 controller is shared across 2 windows on 1 PC:
          // let Instance #2 (usually the background/controller player) or the focused window use it
          if (system.linkCable.instanceNumber === 2 || isFocused) {
            activePad = connectedPads[0];
          }
        } else {
          activePad = connectedPads[0];
        }
      }

      if (!activePad) {
        releasePadButtons();
        return;
      }

      const dz = system.settings.gamepadDeadzone || 0.15;
      const applyDeadzone = (v: number) => (Math.abs(v) < dz ? 0 : v);

      const lx = applyDeadzone(activePad.axes[0] || 0);
      const ly = applyDeadzone(activePad.axes[1] || 0);
      const rx = applyDeadzone(activePad.axes[2] || 0);
      const ry = applyDeadzone(activePad.axes[3] || 0);

      const btnPressed = (idx: number) => Boolean(activePad!.buttons[idx]?.pressed);
      const padBindings = system.settings.inputBindings.gamepad;
      const anyPadAction = (action: keyof typeof padBindings) =>
        (padBindings[action] || []).some((idx) => btnPressed(idx));

      // Open/close Quick Overlay Menu via Start+Select, L1+R1, or Guide button
      const overlayComboNow =
        (btnPressed(8) && btnPressed(9)) ||
        (btnPressed(4) && btnPressed(5)) ||
        btnPressed(16);
      if (overlayComboNow && !prevPadOverlayCombo && !hasBlockingModalRef.current) {
        if (isOverlayOpenRef.current) {
          closeOverlayMenu();
        } else {
          releaseAllActiveInputs();
          openOverlayMenu();
        }
      }
      prevPadOverlayCombo = overlayComboNow;

      if (isOverlayOpenRef.current) {
        return;
      }

      // Toggle D-Pad Stylus Mode
      const l3Now = anyPadAction('toggleStylusMode');
      if (l3Now && !prevPadL3) {
        system.toggleDpadStylusMode();
      }
      prevPadL3 = l3Now;

      // Stylus Shift modifier for Left Stick / D-Pad
      const l2StylusShift =
        anyPadAction('gamepadStylusShift') || system.virtualStylus.dpadStylusMode;

      const dpadUp = anyPadAction('dpadUp') || ly < -0.45;
      const dpadDown = anyPadAction('dpadDown') || ly > 0.45;
      const dpadLeft = anyPadAction('dpadLeft') || lx < -0.45;
      const dpadRight = anyPadAction('dpadRight') || lx > 0.45;

      // Move Virtual Stylus with Right Stick OR (when Shift/StylusMode active) Left Stick / D-Pad
      const spd = system.settings.stylusSpeed * 1.4;
      let sDx = rx * spd;
      let sDy = ry * spd;
      if (l2StylusShift) {
        if (lx !== 0 || ly !== 0) {
          sDx += lx * spd;
          sDy += ly * spd;
        } else {
          sDx += ((dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0)) * system.settings.stylusSpeed;
          sDy += ((dpadDown ? 1 : 0) - (dpadUp ? 1 : 0)) * system.settings.stylusSpeed;
        }
      }
      if (sDx !== 0 || sDy !== 0) {
        system.moveVirtualStylus(sDx, sDy);
      }

      // Stylus Touch
      const padTouchNow = anyPadAction('stylusTouch');
      if (padTouchNow !== prevPadStylusTouch) {
        system.setVirtualStylusTouch(padTouchNow);
        prevPadStylusTouch = padTouchNow;
      }

      // Physical Game.Com Buttons from Gamepad
      const nextPadButtons: Partial<Record<keyof GameComButtons, boolean>> = {
        up: l2StylusShift ? false : dpadUp,
        down: l2StylusShift ? false : dpadDown,
        left: l2StylusShift ? false : dpadLeft,
        right: l2StylusShift ? false : dpadRight,
        a: anyPadAction('buttonA'),
        b: anyPadAction('buttonB'),
        c: anyPadAction('buttonC'),
        d: anyPadAction('buttonD'),
        sound: anyPadAction('sound'),
        menu: anyPadAction('menu'),
        pause: anyPadAction('pause')
      };

      (Object.keys(nextPadButtons) as (keyof GameComButtons)[]).forEach((k) => {
        const nowVal = Boolean(nextPadButtons[k]);
        if (nowVal !== prevPadButtons[k]) {
          prevPadButtons[k] = nowVal;
          system.setButton(k, nowVal);
        }
      });

      // Forward Gamepad #2 to Linked Instance #2 when Same-PC P2 Input Forwarding is enabled
      if (
        connectedPads.length >= 2 &&
        system.linkCable.mode === 'same-pc' &&
        system.linkCable.status === 'connected' &&
        system.linkCable.instanceNumber === 1 &&
        system.linkCable.forwardP2Input
      ) {
        const pad2 = connectedPads[1];
        const p2Pressed = (idx: number) => Boolean(pad2.buttons[idx]?.pressed);
        const anyP2Action = (action: keyof typeof padBindings) =>
          (padBindings[action] || []).some((idx) => p2Pressed(idx));
        const p2lx = applyDeadzone(pad2.axes[0] || 0);
        const p2ly = applyDeadzone(pad2.axes[1] || 0);
        const nextP2: Partial<Record<keyof GameComButtons, boolean>> = {
          up: anyP2Action('dpadUp') || p2ly < -0.45,
          down: anyP2Action('dpadDown') || p2ly > 0.45,
          left: anyP2Action('dpadLeft') || p2lx < -0.45,
          right: anyP2Action('dpadRight') || p2lx > 0.45,
          a: anyP2Action('buttonA'),
          b: anyP2Action('buttonB'),
          c: anyP2Action('buttonC'),
          d: anyP2Action('buttonD'),
          pause: anyP2Action('pause')
        };
        const delta: Partial<Record<keyof GameComButtons, boolean>> = {};
        let hasDelta = false;
        (Object.keys(nextP2) as (keyof GameComButtons)[]).forEach((k) => {
          const v = Boolean(nextP2[k]);
          if (v !== Boolean(prevP2PadButtons[k])) {
            prevP2PadButtons[k] = v;
            delta[k] = v;
            hasDelta = true;
          }
        });
        if (hasDelta) {
          system.linkCable.sendP2Input(delta);
        }
      }
    };

    const pollInterval = window.setInterval(pollInputTick, 16);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        releaseAllActiveInputs();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAllActiveInputs);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAllActiveInputs);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [system, forceUpdate, showToast, handleTakeScreenshot, openOverlayMenu, closeOverlayMenu]);

  // Global Drag-and-Drop ROM handler
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = () => {
    setIsDraggingOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    try {
      const cart = await system.loadRomFromFile(file, 1);
      showToast(`Loaded "${cart.title}"`);
      forceUpdate();
    } catch (err) {
      showToast(`ROM Error: ${(err as Error).message}`);
    }
  };

  const activeCart = system.activeSlot === 1 ? system.slot1 : system.slot2;
  const touchGridPercent = Math.round((system.settings.touchGridOpacity || 0) * 100);

  return (
    <div
      className="h-screen w-screen bg-[#f2f3ef] text-zinc-900 dark:bg-black dark:text-zinc-100 flex flex-col overflow-hidden select-none transition-colors"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag & Drop ROM Overlay */}
      {isDraggingOver && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm border-2 border-dashed border-[#7a1f5c] m-3 rounded-xl flex flex-col items-center justify-center pointer-events-none">
          <p className="text-lg font-bold text-white">Drop Game ROM (.bin, .tgc, .zip) to Play</p>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-9 right-4 z-50 bg-white/95 dark:bg-zinc-900/95 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 px-3.5 py-2 rounded-lg shadow-xl flex items-center gap-2 text-xs font-medium">
          <span className="w-2 h-2 rounded-full bg-[#7a1f5c] dark:bg-[#b9c48a]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Single Native Desktop Menu Bar (auto-hidden in Fullscreen or when Hide Menu Bar is active) */}
      {!system.settings.hideMenuBar && !isFullscreenActive && (
      <TopBar
        system={system}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        onOpenAccuracy={() => setIsAccuracyOpen(true)}
        onOpenDebugger={() => setIsDebuggerOpen(true)}
        onOpenKeybinds={() => setIsKeybindsOpen(true)}
        onOpenHighScores={() => {
          setHighScoresInitialTab('leaderboard');
          setIsHighScoresOpen(true);
        }}
        onOpenAchievements={() => {
          setHighScoresInitialTab(
            system.settings.advancedMode && system.settings.enableRetroAchievements
              ? 'retroachievements'
              : 'leaderboard'
          );
          setIsHighScoresOpen(true);
        }}
        onOpenPhoneBook={() => setIsPhoneBookOpen(true)}
        onOpenLinkCable={() => setIsLinkCableOpen(true)}
        onWebLinkSync={() => {
          showToast('Connecting to Tiger Web Link...');
          void system.webLink.pullHighScores().then((res) => {
            showToast(
              res.ok
                ? `${res.message} Viewable in Tools → High Scores & Leaderboards.`
                : res.message
            );
            forceUpdate();
          });
        }}
        onOpenVirtualModem={() => setIsVirtualModemOpen(true)}
        onOpenBios={() => setIsBiosOpen(true)}
        onOpenWindowsRelease={() => setIsWindowsReleaseOpen(true)}
        onOpenColorCustomizer={() => setIsColorCustomizerOpen(true)}
        onOpenSaveStates={() => setIsSaveStatesOpen(true)}
        onOpenOverlayMenu={openOverlayMenu}
        onShowToast={showToast}
        onOpenAbout={() => setIsAboutOpen(true)}
        onTakeScreenshot={handleTakeScreenshot}
        onUpdate={forceUpdate}
      />
      )}

      {/* Clean Central Emulator Viewport */}
      <main
        className={`flex-1 flex items-center justify-center p-2 ${
          system.settings.viewMode === 'screen-only' ? 'overflow-hidden' : 'overflow-auto sm:p-3'
        }`}
      >
        {system.settings.viewMode === 'screen-only' ? (
          <ScreenOnlyView system={system} />
        ) : (
          <TouchView
            system={system}
            onOpenLibrary={() => setIsLibraryOpen(true)}
            onStateChange={forceUpdate}
          />
        )}
      </main>

      {/* Minimal Standalone Emulator Status Bar (Toggleable via Ctrl+B or View -> Status Bar) */}
      {system.settings.showBottomBar && (
      <footer className="h-6 bg-[#e8eae3] dark:bg-black border-t border-zinc-300 dark:border-zinc-900 px-3 flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400 font-mono tabular-nums shrink-0 transition-colors">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              system.powerToggle();
              forceUpdate();
            }}
            className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded transition cursor-pointer ${
              system.isPoweredOn
                ? 'hover:bg-zinc-300/70 dark:hover:bg-zinc-900 text-zinc-800 dark:text-zinc-200'
                : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-400'
            }`}
            title={system.isPoweredOn ? 'Power Off (F10)' : 'Power On (F10)'}
          >
            <Power className="w-3 h-3 shrink-0" />
            <span>{system.isPoweredOn ? 'Power' : 'Off'}</span>
          </button>

          <span className="text-zinc-400 dark:text-zinc-800" aria-hidden="true">·</span>

          <span className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                !system.isPoweredOn
                  ? 'bg-zinc-400 dark:bg-zinc-600'
                  : system.isPaused
                  ? 'bg-amber-600 dark:bg-amber-400'
                  : 'bg-[#4c5931] dark:bg-[#b9c48a]'
              }`}
            />
            <span className="text-zinc-800 dark:text-zinc-300">
              {!system.isPoweredOn ? 'Off' : system.isPaused ? 'Paused' : 'Ready'}
            </span>
          </span>

          <span className="text-zinc-400 dark:text-zinc-800" aria-hidden="true">·</span>

          <span className="truncate text-zinc-800 dark:text-zinc-300">
            {system.activeApp === 'CARTRIDGE' && activeCart
              ? system.settings.advancedMode
                ? `Slot ${system.activeSlot}: ${activeCart.title}${
                    activeCart.headerTitle ? ` [${activeCart.headerTitle}]` : ''
                  }`
                : activeCart.title
              : 'System Menu'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {system.linkCable.mode !== 'off' && (
            <>
              <span
                className={
                  system.linkCable.status === 'connected'
                    ? 'text-[#4c5931] dark:text-[#b9c48a]'
                    : 'text-amber-700 dark:text-amber-400'
                }
              >
                Link: {system.linkCable.status === 'connected' ? 'Connected' : 'Waiting'}
                {system.settings.advancedMode
                  ? ` (TX:${system.linkCable.txBytes}/RX:${system.linkCable.rxBytes})`
                  : ''}
              </span>
              <span className="text-zinc-400 dark:text-zinc-800" aria-hidden="true">·</span>
            </>
          )}
          {touchGridPercent > 0 && (
            <>
              <span className="text-[#7a1f5c] dark:text-[#d974b8]">Grid: {touchGridPercent}%</span>
              <span className="text-zinc-400 dark:text-zinc-800" aria-hidden="true">·</span>
            </>
          )}
          {system.settings.advancedMode && (
            <>
              <span className="hidden sm:inline">
                Ghosting: {Math.round(system.settings.ghosting * 100)}%
              </span>
              <span className="hidden sm:inline text-zinc-400 dark:text-zinc-800" aria-hidden="true">·</span>
              <span>
                Vol: {system.settings.muted ? 'Mute' : `${Math.round(system.settings.volume * 100)}%`}
              </span>
              <span className="text-zinc-400 dark:text-zinc-800" aria-hidden="true">·</span>
            </>
          )}
          <span className="text-[#4c5931] dark:text-[#b9c48a] font-semibold">{system.fps} FPS</span>
        </div>
      </footer>
      )}

      {/* Modals */}
      <RomLibraryModal
        system={system}
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        onLoadRomFile={async (file, slot) => {
          try {
            const cart = await system.loadRomFromFile(file, slot);
            showToast(`Loaded "${cart.title}" into Slot ${slot}`);
            forceUpdate();
          } catch (err) {
            showToast(`ROM Error: ${(err as Error).message}`);
          }
        }}
      />

      {isAccuracyOpen && (
        <AccuracyFixesModal
          system={system}
          onClose={() => setIsAccuracyOpen(false)}
          onUpdate={forceUpdate}
        />
      )}

      <DebuggerModal
        system={system}
        isOpen={isDebuggerOpen}
        onClose={() => setIsDebuggerOpen(false)}
      />

      <KeybindsModal
        isOpen={isKeybindsOpen}
        onClose={() => setIsKeybindsOpen(false)}
        system={system}
        onUpdate={forceUpdate}
      />

      {isLinkCableOpen && (
        <CompeteLinkModal
          system={system}
          onClose={() => setIsLinkCableOpen(false)}
          onUpdate={forceUpdate}
        />
      )}

      {isVirtualModemOpen && (
        <VirtualModemModal
          system={system}
          onClose={() => setIsVirtualModemOpen(false)}
          onUpdate={forceUpdate}
        />
      )}

      <HighScoreVaultModal
        system={system}
        isOpen={isHighScoresOpen}
        initialTab={highScoresInitialTab}
        onClose={() => setIsHighScoresOpen(false)}
        onOpenInBios={() => {
          setIsHighScoresOpen(false);
          system.openBiosHighScoreScreen();
          forceUpdate();
        }}
        onOpenPhoneBook={() => setIsPhoneBookOpen(true)}
        onUpdated={forceUpdate}
        onNotify={(msg) => showToast(msg)}
      />

      <PhoneBookModal
        system={system}
        isOpen={isPhoneBookOpen}
        onClose={() => setIsPhoneBookOpen(false)}
        onOpenInBios={() => {
          setIsPhoneBookOpen(false);
          system.openBiosPhoneBookScreen();
          forceUpdate();
        }}
        onUpdated={forceUpdate}
        onNotify={(msg) => showToast(msg)}
      />

      <BiosManagerModal
        system={system}
        isOpen={isBiosOpen}
        onClose={() => setIsBiosOpen(false)}
        onBiosUpdated={forceUpdate}
      />

      {isWindowsReleaseOpen && (
        <WindowsReleaseModal onClose={() => setIsWindowsReleaseOpen(false)} />
      )}

      {isColorCustomizerOpen && (
        <ColorCustomizerModal
          system={system}
          onClose={() => setIsColorCustomizerOpen(false)}
          onUpdate={forceUpdate}
        />
      )}

      <SaveStatesModal
        isOpen={isSaveStatesOpen}
        onClose={() => setIsSaveStatesOpen(false)}
        system={system}
        onUpdate={forceUpdate}
        onShowToast={showToast}
      />

      <OverlayMenu
        isOpen={isOverlayMenuOpen}
        system={system}
        onClose={closeOverlayMenu}
        onTakeScreenshot={handleTakeScreenshot}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        onShowToast={showToast}
        onUpdate={forceUpdate}
      />

      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
    </div>
  );
}

export default App;
