import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play,
  History,
  Save,
  FolderOpen,
  Camera,
  Palette,
  Monitor,
  Maximize2,
  PanelTop,
  Volume2,
  VolumeX,
  Crosshair,
  Grid,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Gamepad2
} from 'lucide-react';
import { GameComSystem } from '../emulator/gamecomSystem';
import { PALETTES, ScreenshotOptions } from '../emulator/types';

interface OverlayMenuProps {
  isOpen: boolean;
  system: GameComSystem;
  onClose: () => void;
  onTakeScreenshot: (override?: Partial<ScreenshotOptions>) => void;
  onOpenLibrary: () => void;
  onShowToast: (msg: string) => void;
  onUpdate: () => void;
}

type ScreenshotModeOption = {
  label: string;
  options: ScreenshotOptions;
};

const SCREENSHOT_MODES: ScreenshotModeOption[] = [
  {
    label: '200x160 PNG',
    options: { format: 'png', resolution: 'native', mode: 'palette' }
  },
  {
    label: '200x160 BMP',
    options: { format: 'bmp', resolution: 'native', mode: 'palette' }
  },
  {
    label: 'Raw 4-Shade PNG',
    options: { format: 'png', resolution: 'native', mode: 'raw' }
  },
  {
    label: 'Scaled PNG',
    options: { format: 'png', resolution: 'scaled', mode: 'palette' }
  }
];

function getScalingLabel(system: GameComSystem): string {
  if (system.settings.viewMode !== 'screen-only') {
    return 'Touch View';
  }
  if (system.settings.screenFitMode === 'full') {
    return system.settings.integerScaling ? 'Integer Fit' : 'Fit Full';
  }
  return `${system.settings.screenScale}x Integer`;
}

export const OverlayMenu: React.FC<OverlayMenuProps> = ({
  isOpen,
  system,
  onClose,
  onTakeScreenshot,
  onOpenLibrary,
  onShowToast,
  onUpdate
}) => {
  const [subView, setSubView] = useState<'main' | 'recent'>('main');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [screenshotModeIdx, setScreenshotModeIdx] = useState(0);
  const [, setLocalTick] = useState(0);
  const refresh = useCallback(() => {
    setLocalTick((t) => t + 1);
    onUpdate();
  }, [onUpdate]);

  // Reset cursor when opening
  useEffect(() => {
    if (isOpen) {
      setSubView('main');
      setSelectedIndex(0);
      const currentIdx = SCREENSHOT_MODES.findIndex(
        (m) =>
          m.options.format === system.settings.screenshotFormat &&
          m.options.resolution === system.settings.screenshotResolution &&
          m.options.mode === system.settings.screenshotMode
      );
      setScreenshotModeIdx(currentIdx >= 0 ? currentIdx : 0);
    }
  }, [isOpen, system]);

  const slotSummaries = isOpen ? system.getSaveStateSlots() : [];
  const activeSlotInfo = slotSummaries.find((s) => s.slotIndex === system.activeSaveSlot);
  const isHardcore = system.retroAchievements.config.hardcoreMode;
  const isFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenElement);

  const cycleSlot = useCallback(
    (delta: number) => {
      const next = ((system.activeSaveSlot - 1 + delta + 10) % 10) + 1;
      system.setActiveSaveSlot(next);
      refresh();
    },
    [system, refresh]
  );

  const cycleScreenshotMode = useCallback(
    (delta: number) => {
      setScreenshotModeIdx((prev) => {
        const next = (prev + delta + SCREENSHOT_MODES.length) % SCREENSHOT_MODES.length;
        const picked = SCREENSHOT_MODES[next].options;
        system.settings.screenshotFormat = picked.format;
        system.settings.screenshotResolution = picked.resolution;
        system.settings.screenshotMode = picked.mode;
        system.saveViewSettingsToStorage();
        onUpdate();
        return next;
      });
    },
    [system, onUpdate]
  );

  const adjustVolume = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(1, Math.round((system.settings.volume + delta) * 10) / 10));
      system.settings.volume = next;
      if (next > 0 && system.settings.muted) {
        system.settings.muted = false;
        system.sound.setMuted(false);
      }
      system.sound.setVolume(next);
      refresh();
    },
    [system, refresh]
  );

  const adjustStylusSpeed = useCallback(
    (delta: number) => {
      const next = Math.max(1, Math.min(6, Math.round((system.settings.stylusSpeed + delta) * 2) / 2));
      system.settings.stylusSpeed = next;
      system.saveInputSettingsToStorage();
      refresh();
    },
    [system, refresh]
  );

  const adjustTouchGrid = useCallback(
    (delta: number) => {
      const next = Math.max(
        0,
        Math.min(1, Math.round(((system.settings.touchGridOpacity || 0) + delta) * 10) / 10)
      );
      system.settings.touchGridOpacity = next;
      system.settings.showTouchGrid = next > 0;
      system.saveViewSettingsToStorage();
      refresh();
    },
    [system, refresh]
  );

  const mainItems = [
    {
      id: 'resume',
      label: 'Resume Game',
      icon: Play,
      value: '',
      onActivate: () => onClose()
    },
    {
      id: 'recent',
      label: 'Recent Games',
      icon: History,
      value:
        system.recentGames.length > 0
          ? `${system.recentGames.length} saved`
          : 'Open Library',
      onActivate: () => {
        if (system.recentGames.length > 0) {
          setSubView('recent');
          setSelectedIndex(0);
        } else {
          onClose();
          onOpenLibrary();
        }
      }
    },
    {
      id: 'save-state',
      label: `Save State`,
      icon: Save,
      value: `Slot ${system.activeSaveSlot} (${activeSlotInfo?.exists ? 'Used' : 'Empty'})`,
      hasArrows: true,
      onLeft: () => cycleSlot(-1),
      onRight: () => cycleSlot(1),
      onActivate: () => {
        const res = system.saveState(system.activeSaveSlot);
        onShowToast(res.message);
        refresh();
      }
    },
    {
      id: 'load-state',
      label: `Load State`,
      icon: FolderOpen,
      value: isHardcore
        ? 'Locked (Hardcore)'
        : `Slot ${system.activeSaveSlot} (${activeSlotInfo?.exists ? 'Ready' : 'Empty'})`,
      hasArrows: true,
      onLeft: () => cycleSlot(-1),
      onRight: () => cycleSlot(1),
      onActivate: () => {
        const res = system.loadState(system.activeSaveSlot);
        onShowToast(res.message);
        refresh();
        if (res.ok) {
          onClose();
        }
      }
    },
    {
      id: 'screenshot',
      label: 'Take Screenshot',
      icon: Camera,
      value: SCREENSHOT_MODES[screenshotModeIdx]?.label || '200x160 PNG',
      hasArrows: true,
      onLeft: () => cycleScreenshotMode(-1),
      onRight: () => cycleScreenshotMode(1),
      onActivate: () => {
        const picked = SCREENSHOT_MODES[screenshotModeIdx]?.options;
        onTakeScreenshot(picked);
      }
    },
    {
      id: 'palette',
      label: 'Display Preset',
      icon: Palette,
      value: PALETTES[system.settings.palette]?.name || 'Original Olive Green',
      hasArrows: true,
      onLeft: () => {
        const name = system.cycleScreenPreset(-1);
        onShowToast(`Display Preset: ${name}`);
        refresh();
      },
      onRight: () => {
        const name = system.cycleScreenPreset(1);
        onShowToast(`Display Preset: ${name}`);
        refresh();
      },
      onActivate: () => {
        const name = system.cycleScreenPreset(1);
        onShowToast(`Display Preset: ${name}`);
        refresh();
      }
    },
    {
      id: 'scaling',
      label: 'Screen Scaling',
      icon: Monitor,
      value: getScalingLabel(system),
      hasArrows: true,
      onLeft: () => {
        const label = system.cycleScreenScaling();
        onShowToast(`Scaling: ${label}`);
        refresh();
      },
      onRight: () => {
        const label = system.cycleScreenScaling();
        onShowToast(`Scaling: ${label}`);
        refresh();
      },
      onActivate: () => {
        const label = system.cycleScreenScaling();
        onShowToast(`Scaling: ${label}`);
        refresh();
      }
    },
    {
      id: 'fullscreen',
      label: 'Fullscreen',
      icon: Maximize2,
      value: isFullscreen ? 'On' : 'Off',
      onActivate: () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
        window.setTimeout(refresh, 100);
      }
    },
    {
      id: 'menubar',
      label: 'Menu Bar',
      icon: PanelTop,
      value: system.settings.hideMenuBar ? 'Hidden' : 'Shown',
      onActivate: () => {
        const hidden = system.toggleMenuBar();
        onShowToast(hidden ? 'Menu Bar Hidden (F4 or Esc to restore)' : 'Menu Bar Shown');
        refresh();
      }
    },
    {
      id: 'volume',
      label: 'Audio Volume',
      icon: system.settings.muted ? VolumeX : Volume2,
      value: system.settings.muted
        ? 'Muted'
        : `${Math.round(system.settings.volume * 100)}%`,
      hasArrows: true,
      onLeft: () => adjustVolume(-0.1),
      onRight: () => adjustVolume(0.1),
      onActivate: () => {
        system.settings.muted = !system.settings.muted;
        system.sound.setMuted(system.settings.muted);
        refresh();
      }
    },
    {
      id: 'stylus-speed',
      label: 'Stylus Speed',
      icon: Crosshair,
      value: `${system.settings.stylusSpeed.toFixed(1)} px/f`,
      hasArrows: true,
      onLeft: () => adjustStylusSpeed(-0.5),
      onRight: () => adjustStylusSpeed(0.5),
      onActivate: () => adjustStylusSpeed(0.5)
    },
    {
      id: 'touch-grid',
      label: 'Touch Grid Overlay',
      icon: Grid,
      value: `${Math.round((system.settings.touchGridOpacity || 0) * 100)}%`,
      hasArrows: true,
      onLeft: () => adjustTouchGrid(-0.1),
      onRight: () => adjustTouchGrid(0.1),
      onActivate: () => {
        const cur = system.settings.touchGridOpacity || 0;
        adjustTouchGrid(cur > 0 ? -cur : 0.4);
      }
    },
    {
      id: 'reset',
      label: 'Reset System',
      icon: RotateCcw,
      value: '',
      onActivate: () => {
        system.resetSystem(system.settings.fastBoot ? 'MAIN_MENU' : 'NONE');
        onShowToast('System Reset');
        refresh();
        onClose();
      }
    }
  ];

  const recentCount = system.recentGames.length + 1; // +1 for "Back"
  const activeListLength = subView === 'main' ? mainItems.length : recentCount;

  const activateCurrent = useCallback(() => {
    if (subView === 'main') {
      mainItems[selectedIndex]?.onActivate();
    } else {
      if (selectedIndex === 0) {
        setSubView('main');
        setSelectedIndex(1);
      } else {
        const entry = system.recentGames[selectedIndex - 1];
        if (entry) {
          void system.launchRecentGame(entry, 1).then(() => {
            onShowToast(`Loaded "${entry.title}"`);
            refresh();
            onClose();
          });
        }
      }
    }
  }, [subView, mainItems, selectedIndex, system, onShowToast, refresh, onClose]);

  const handleDirection = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right') => {
      if (dir === 'up') {
        setSelectedIndex((prev) => (prev - 1 + activeListLength) % activeListLength);
      } else if (dir === 'down') {
        setSelectedIndex((prev) => (prev + 1) % activeListLength);
      } else if (subView === 'main') {
        const item = mainItems[selectedIndex];
        if (dir === 'left' && item?.onLeft) {
          item.onLeft();
        } else if (dir === 'right' && item?.onRight) {
          item.onRight();
        }
      }
    },
    [activeListLength, subView, mainItems, selectedIndex]
  );

  const handleBack = useCallback(() => {
    if (subView === 'recent') {
      setSubView('main');
      setSelectedIndex(1);
    } else {
      onClose();
    }
  }, [subView, onClose]);

  // Keep refs fresh for event listeners / gamepad polling
  const handlersRef = useRef({
    handleDirection,
    activateCurrent,
    handleBack
  });
  handlersRef.current = { handleDirection, activateCurrent, handleBack };

  // Keyboard navigation while open
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        e.stopPropagation();
        handlersRef.current.handleDirection('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        e.stopPropagation();
        handlersRef.current.handleDirection('down');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        e.stopPropagation();
        handlersRef.current.handleDirection('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        e.stopPropagation();
        handlersRef.current.handleDirection('right');
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') {
        e.preventDefault();
        e.stopPropagation();
        handlersRef.current.activateCurrent();
      } else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyX') {
        e.preventDefault();
        e.stopPropagation();
        handlersRef.current.handleBack();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen]);

  // Gamepad navigation while open
  useEffect(() => {
    if (!isOpen) return;

    let prevA = true;
    let prevB = true;
    let lastDirAt = 0;
    let lastDir: 'up' | 'down' | 'left' | 'right' | null = null;

    const timer = window.setInterval(() => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad: Gamepad | null = null;
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]?.connected) {
          pad = pads[i];
          break;
        }
      }
      if (!pad) return;

      const pressed = (idx: number) => Boolean(pad!.buttons[idx]?.pressed);
      const lx = pad.axes[0] || 0;
      const ly = pad.axes[1] || 0;

      let dir: 'up' | 'down' | 'left' | 'right' | null = null;
      if (pressed(12) || ly < -0.55) dir = 'up';
      else if (pressed(13) || ly > 0.55) dir = 'down';
      else if (pressed(14) || lx < -0.55) dir = 'left';
      else if (pressed(15) || lx > 0.55) dir = 'right';

      const now = performance.now();
      if (dir) {
        const repeatDelay = dir === lastDir ? 170 : 0;
        if (now - lastDirAt >= repeatDelay) {
          handlersRef.current.handleDirection(dir);
          lastDirAt = now;
          lastDir = dir;
        }
      } else {
        lastDir = null;
      }

      const aNow = pressed(0);
      if (aNow && !prevA) {
        handlersRef.current.activateCurrent();
      }
      prevA = aNow;

      const bNow = pressed(1);
      if (bNow && !prevB) {
        handlersRef.current.handleBack();
      }
      prevB = bNow;
    }, 32);

    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const activeCart = system.getActiveCartridge();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-zinc-300 dark:border-zinc-700 bg-[#f6f7f3] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-[#e8eae3] dark:bg-zinc-900/90 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Gamepad2 className="w-4 h-4 text-[#4c5931] dark:text-[#b9c48a] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight truncate">
                {subView === 'main' ? 'Quick Menu' : 'Recent Games'}
              </div>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                {activeCart ? activeCart.title : 'Cub Spiele.Com System Menu'}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0">
            PAUSED
          </span>
        </div>

        {/* List */}
        <div className="overflow-y-auto p-2 space-y-0.5">
          {subView === 'main' ? (
            mainItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => item.onActivate()}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#4c5931] text-white shadow-xs'
                      : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0 font-medium">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#d9e4ad]' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.value && (
                    <span className="flex items-center gap-1 shrink-0 font-mono text-[11px]">
                      {item.hasArrows && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            item.onLeft?.();
                          }}
                          className={`p-0.5 rounded ${
                            isSelected
                              ? 'hover:bg-white/20 text-white'
                              : 'hover:bg-zinc-300 dark:hover:bg-zinc-800 text-zinc-500'
                          }`}
                          aria-label={`Previous ${item.label}`}
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                      )}
                      <span className={isSelected ? 'text-[#eff5d6]' : 'text-zinc-500 dark:text-zinc-400'}>
                        {item.value}
                      </span>
                      {item.hasArrows && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            item.onRight?.();
                          }}
                          className={`p-0.5 rounded ${
                            isSelected
                              ? 'hover:bg-white/20 text-white'
                              : 'hover:bg-zinc-300 dark:hover:bg-zinc-800 text-zinc-500'
                          }`}
                          aria-label={`Next ${item.label}`}
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <>
              <div
                onMouseEnter={() => setSelectedIndex(0)}
                onClick={handleBack}
                className={`w-full px-3 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                  selectedIndex === 0
                    ? 'bg-[#4c5931] text-white'
                    : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-900'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back to Quick Menu</span>
              </div>
              {system.recentGames.map((entry, idx) => {
                const rowIdx = idx + 1;
                const isSelected = rowIdx === selectedIndex;
                return (
                  <div
                    key={entry.id}
                    onMouseEnter={() => setSelectedIndex(rowIdx)}
                    onClick={() => {
                      void system.launchRecentGame(entry, 1).then(() => {
                        onShowToast(`Loaded "${entry.title}"`);
                        refresh();
                        onClose();
                      });
                    }}
                    className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#4c5931] text-white'
                        : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span className="truncate font-medium">{entry.title}</span>
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        isSelected ? 'text-[#eff5d6]' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      Slot {entry.slot}
                    </span>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer Controls Hint */}
        <div className="px-4 py-2 border-t border-zinc-200 dark:border-zinc-800 bg-[#e8eae3] dark:bg-zinc-900/90 flex items-center justify-between text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
          <span>Arrows / D-Pad: Move</span>
          <span>Enter / A: Select</span>
          <span>Esc / B: Back</span>
        </div>
      </div>
    </div>
  );
};
