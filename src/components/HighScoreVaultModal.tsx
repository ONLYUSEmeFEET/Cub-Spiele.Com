import React, { useEffect, useRef, useState } from 'react';
import { GameComSystem } from '../emulator/gamecomSystem';
import { KNOWN_GAMECOM_GAMES } from '../emulator/cartridge';
import { OnlineLeaderboardManager, OnlineLeaderboardEntry } from '../emulator/onlineLeaderboard';
import { RAIntegrationDllBridge } from '../emulator/raIntegrationDll';
import {
  Trophy,
  Trash2,
  X,
  Layers,
  Play,
  Download,
  Upload,
  HardDriveDownload,
  ShieldAlert,
  ShieldCheck,
  BookUser,
  Users,
  UserPlus,
  Edit3,
  Check,
  Globe,
  RefreshCw,
  Copy,
  Award,
  Lock,
  Unlock,
  FileCode,
  Sparkles,
  KeyRound,
  Cpu
} from 'lucide-react';

export type HighScoreModalTab = 'leaderboard' | 'profiles' | 'nvram' | 'retroachievements';

interface HighScoreVaultModalProps {
  system: GameComSystem;
  isOpen: boolean;
  initialTab?: HighScoreModalTab;
  onClose: () => void;
  onOpenInBios: () => void;
  onOpenPhoneBook?: () => void;
  onUpdated: () => void;
  onNotify?: (message: string, sub?: string, type?: 'success' | 'info' | 'error') => void;
}

export const HighScoreVaultModal: React.FC<HighScoreVaultModalProps> = ({
  system,
  isOpen,
  initialTab = 'leaderboard',
  onClose,
  onOpenInBios,
  onOpenPhoneBook,
  onUpdated,
  onNotify
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dllFileInputRef = useRef<HTMLInputElement | null>(null);
  const userTxtInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<HighScoreModalTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      if (
        initialTab === 'retroachievements' &&
        !system.settings.advancedMode
      ) {
        setActiveTab('leaderboard');
      } else {
        setActiveTab(initialTab);
      }
    }
  }, [isOpen, initialTab, system.settings.advancedMode]);

  // Leaderboard tab state
  const [selectedGameFilter, setSelectedGameFilter] = useState<number | 'ALL'>('ALL');
  const [hardcoreOnlyFilter, setHardcoreOnlyFilter] = useState<boolean>(false);
  const [certificateInput, setCertificateInput] = useState<string>('');
  const [customEndpoint, setCustomEndpoint] = useState<string>(
    system.onlineLeaderboard.customEndpointUrl
  );
  const [isSyncingOnline, setIsSyncingOnline] = useState<boolean>(false);
  const [editingEntryKey, setEditingEntryKey] = useState<string | null>(null);
  const [editingEntryName, setEditingEntryName] = useState<string>('');

  // Leaderboard Admin Console state
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(false);
  const [adminLoginUser, setAdminLoginUser] = useState<string>(() =>
    system.onlineLeaderboard.getConfiguredAdminUsername()
  );
  const [adminLoginPass, setAdminLoginPass] = useState<string>('');
  const [adminAuthBusy, setAdminAuthBusy] = useState<boolean>(false);
  const [adminAuthError, setAdminAuthError] = useState<string>('');
  const [adminAlsoPruneLocal, setAdminAlsoPruneLocal] = useState<boolean>(true);
  const [confirmResetAll, setConfirmResetAll] = useState<boolean>(false);
  const [showChangeAdminCreds, setShowChangeAdminCreds] = useState<boolean>(false);
  const [currentAdminPass, setCurrentAdminPass] = useState<string>('');
  const [newAdminUser, setNewAdminUser] = useState<string>(() =>
    system.onlineLeaderboard.getConfiguredAdminUsername()
  );
  const [newAdminPass, setNewAdminPass] = useState<string>('');

  // Profiles & Import tab state
  const [newProfileName, setNewProfileName] = useState<string>('');
  const [newProfilePassword, setNewProfilePassword] = useState<string>('');
  const [renamingProfileId, setRenamingProfileId] = useState<string | null>(null);
  const [renamingProfileName, setRenamingProfileName] = useState<string>('');
  const [renamingProfilePassword, setRenamingProfilePassword] = useState<string>('');
  const [claimNameInput, setClaimNameInput] = useState<string>('');
  const [claimPasswordInput, setClaimPasswordInput] = useState<string>('');
  const [claimBusy, setClaimBusy] = useState<boolean>(false);
  const [claimError, setClaimError] = useState<string>('');
  const [importPlayerName, setImportPlayerName] = useState<string>('');
  const [importMode, setImportMode] = useState<
    'merge_multiplayer' | 'new_profile' | 'overwrite_current'
  >('merge_multiplayer');

  // NVRAM slot player rename state
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);
  const [editingSlotPlayerName, setEditingSlotPlayerName] = useState<string>('');

  // RetroAchievements login state
  const [raUsername, setRaUsername] = useState<string>(system.retroAchievements.config.username);
  const [raPasswordOrToken, setRaPasswordOrToken] = useState<string>(
    system.retroAchievements.config.connectToken
  );
  const [raConnecting, setRaConnecting] = useState<boolean>(false);

  if (!isOpen) return null;

  const hs = system.highScores;
  const lb = system.onlineLeaderboard;
  const ra = system.retroAchievements;
  const activeProfile = hs.getActiveProfile();
  const totalBanks = hs.getTotalBanks();
  const activeBank = hs.activeBank;
  const bankRecords = hs.records.slice(activeBank * 10, (activeBank + 1) * 10);

  const knownGamesList = Object.values(KNOWN_GAMECOM_GAMES);

  // Best score per game summary & filtered entries
  const bestPerGameSummary = lb.getBestScorePerGameSummary(hardcoreOnlyFilter);
  const filteredLeaderboardEntries: OnlineLeaderboardEntry[] =
    selectedGameFilter === 'ALL'
      ? lb.entries.filter((e) => (hardcoreOnlyFilter ? e.verification.hardcoreVerified : true))
      : lb.getLeaderboardForGame(selectedGameFilter, hardcoreOnlyFilter);

  const handleSelectBank = (bankIdx: number) => {
    hs.syncBankToNvram(system.cpu.nvram, bankIdx);
    onUpdated();
  };

  const handleDelete = (globalIdx: number) => {
    hs.deleteRecord(globalIdx, system.cpu.nvram);
    onUpdated();
  };

  const handleClearAll = () => {
    hs.clearAllData(system.cpu.nvram);
    onUpdated();
    onNotify?.(
      'Active Profile NVRAM Cleared',
      `Cleared high score slots ($FC60-$FEE1) for ${activeProfile.name}`,
      'info'
    );
  };

  const handleExportJson = () => {
    const jsonStr = hs.exportVaultJson(system.cpu.nvram, system.phoneBook);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = activeProfile.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `cub_spiele_${safeName}_highscores_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(
      'Exported Multi-Player High Score Vault (.json)',
      `${hs.records.length} profile records + ${hs.getTotalStoredScoresCount()} multi-player scores exported`,
      'success'
    );
  };

  const handleExportRawNvram = () => {
    const rawBytes = hs.exportRawNvramBinary(system.cpu.nvram, system.phoneBook);
    const blob = new Blob([rawBytes.buffer as ArrayBuffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gamecom_8k_${Date.now()}.nvram`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(
      'Exported Raw 8KB NVRAM (.nvram)',
      'Saved 8,192-byte ($E000-$FFFF) battery-backed SRAM binary',
      'success'
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await hs.importDataFromFile(file, system.cpu.nvram, system.phoneBook, {
        customPlayerName: importPlayerName.trim() || undefined,
        mode: importMode
      });
      system.refreshBiosPhoneBookIfOpen();
      setImportPlayerName('');
      onUpdated();
      onNotify?.(
        `Imported Scores from "${res.importedPlayerName}"`,
        `Loaded ${res.recordsCount} high score(s) (${res.verifiedCount} cryptographically verified) into Multi-Player Vault`,
        'success'
      );
    } catch (err) {
      onNotify?.('Failed to Import High Score Data', (err as Error).message, 'error');
    }
  };

  const handleCreateProfile = async () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    setClaimBusy(true);
    try {
      const res = await hs.claimAndCreateProfile(
        trimmed,
        newProfilePassword,
        system.cpu.nvram,
        true
      );
      if (res.ok && res.profile) {
        setNewProfileName('');
        setNewProfilePassword('');
        onUpdated();
        onNotify?.(
          'Player Profile Created & Activated',
          `${res.message} · Active player: "${res.profile.name}"`,
          'success'
        );
      } else {
        onNotify?.('Could Not Claim Player Name', res.message, 'error');
      }
    } finally {
      setClaimBusy(false);
    }
  };

  const handleRenameProfile = async (profileId: string) => {
    const trimmed = renamingProfileName.trim();
    if (!trimmed) return;
    setClaimBusy(true);
    try {
      const res = await hs.claimAndRenameProfile(profileId, trimmed, renamingProfilePassword);
      if (res.ok) {
        setRenamingProfileId(null);
        setRenamingProfileName('');
        setRenamingProfilePassword('');
        onUpdated();
        onNotify?.('Player Profile Updated', res.message, 'success');
      } else {
        onNotify?.('Could Not Claim Player Name', res.message, 'error');
      }
    } finally {
      setClaimBusy(false);
    }
  };

  const handleQuickClaimProfile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setClaimError('');
    setClaimBusy(true);
    try {
      const res = await hs.claimAndRenameProfile(
        activeProfile.id,
        claimNameInput,
        claimPasswordInput
      );
      if (res.ok) {
        setClaimNameInput('');
        setClaimPasswordInput('');
        onUpdated();
        onNotify?.(
          'Player Name Claimed & Leaderboard Unlocked',
          res.message,
          'success'
        );
      } else {
        setClaimError(res.message);
      }
    } finally {
      setClaimBusy(false);
    }
  };

  const handleSwitchProfile = (profileId: string) => {
    hs.switchProfile(profileId, system.cpu.nvram);
    onUpdated();
    const prof = hs.getActiveProfile();
    onNotify?.(
      'Switched Active Player Profile',
      `Now playing as "${prof.name}" (${prof.records.length} saved hardware scores)`,
      'info'
    );
  };

  const handleDeleteProfile = (profileId: string, name: string) => {
    if (hs.deleteProfile(profileId, system.cpu.nvram)) {
      onUpdated();
      onNotify?.('Deleted Player Profile', `Removed profile "${name}"`, 'info');
    }
  };

  const handleSyncOnline = async () => {
    setIsSyncingOnline(true);
    try {
      lb.customEndpointUrl = customEndpoint.trim();
      lb.saveCache();
      hs.syncAllProfileScoresToLeaderboard();
      for (const entry of lb.entries) {
        if (entry.source === 'local_user') {
          await lb.submitScoreOnline(entry);
        }
      }
      const res = await lb.syncWithServer();
      onUpdated();
      if (!hs.isProfileLeaderboardEligible()) {
        onNotify?.(
          'Change Player Name to Submit Scores',
          `Fetched ${lb.entries.length} global score(s), but your local scores will not submit while using "${activeProfile.name}".`,
          'info'
        );
      } else {
        onNotify?.(
          res.ok ? 'Online Leaderboard Synchronized' : 'Local Verified Vault Synchronized',
          `${lb.entries.length} total verified score(s) indexed across all games`,
          res.ok ? 'success' : 'info'
        );
      }
    } finally {
      setIsSyncingOnline(false);
    }
  };

  const handleCopyCertificate = (entry: OnlineLeaderboardEntry) => {
    const cert = OnlineLeaderboardManager.encodeScoreCertificate(entry);
    navigator.clipboard?.writeText(cert).catch(() => {});
    onNotify?.(
      'Copied Signed Score Certificate (CSC1)',
      `${entry.playerName} — ${entry.gameTitle}: ${entry.scoreText} (${
        entry.verification.hardcoreVerified ? 'HARDCORE SEAL' : 'SOFTCORE SEAL'
      })`,
      'success'
    );
  };

  const handleImportCertificate = () => {
    const trimmed = certificateInput.trim();
    if (!trimmed) return;
    const res = lb.importScoreCertificate(trimmed);
    if (res.ok && res.entry) {
      setCertificateInput('');
      onUpdated();
      onNotify?.(
        'Verified & Imported Score Certificate',
        `${res.entry.playerName} — ${res.entry.gameTitle}: ${res.entry.scoreText}`,
        'success'
      );
    } else {
      onNotify?.('Certificate Verification Failed', res.message, 'error');
    }
  };

  const handleAdminLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAdminAuthBusy(true);
    setAdminAuthError('');
    try {
      const res = await lb.loginAdmin(adminLoginUser, adminLoginPass);
      if (res.ok) {
        setAdminLoginPass('');
        setNewAdminUser(lb.adminUsername);
        onUpdated();
        onNotify?.('Leaderboard Admin Console Unlocked', res.message, 'success');
      } else {
        setAdminAuthError(res.message);
      }
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleAdminLogout = () => {
    lb.logoutAdmin();
    setConfirmResetAll(false);
    setShowChangeAdminCreds(false);
    setAdminAuthError('');
    onUpdated();
    onNotify?.('Admin Console Locked', 'Signed out of Leaderboard Admin Console.', 'info');
  };

  const handleAdminDeleteScore = async (entry: OnlineLeaderboardEntry) => {
    const res = await lb.adminDeleteEntry(entry.id);
    if (res.ok) {
      let localPruned = 0;
      if (adminAlsoPruneLocal) {
        localPruned = hs.adminPruneVaultScores(
          {
            scope: 'entry',
            gameId: entry.gameId,
            playerName: entry.playerName,
            numericScore: entry.numericScore,
            entryHardcore: Boolean(entry.verification?.hardcoreVerified)
          },
          system.cpu.nvram
        );
      }
      onUpdated();
      onNotify?.(
        'Score Deleted (Admin)',
        `${res.message}${localPruned > 0 ? ` · Pruned ${localPruned} local NVRAM record(s)` : ''}`,
        'info'
      );
    } else {
      onNotify?.('Admin Delete Failed', res.message, 'error');
    }
  };

  const handleAdminReset = async (scope: 'all' | 'softcore' | 'hardcore' | 'game' | 'zero') => {
    if (scope === 'all' && !confirmResetAll) {
      setConfirmResetAll(true);
      return;
    }
    setConfirmResetAll(false);
    const targetGameId = scope === 'game' && selectedGameFilter !== 'ALL' ? selectedGameFilter : undefined;
    const res = await lb.adminResetLeaderboard(scope, targetGameId);
    if (res.ok) {
      let localPruned = 0;
      if (adminAlsoPruneLocal) {
        localPruned = hs.adminPruneVaultScores(
          {
            scope,
            gameId: targetGameId
          },
          system.cpu.nvram
        );
      }
      onUpdated();
      onNotify?.(
        'Leaderboard Reset Complete (Admin)',
        `${res.message}${localPruned > 0 ? ` · Pruned ${localPruned} local vault score(s)` : ''}`,
        'info'
      );
    } else {
      onNotify?.('Admin Reset Failed', res.message, 'error');
    }
  };

  const handleAdminChangeCreds = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAdminAuthBusy(true);
    setAdminAuthError('');
    try {
      const res = await lb.changeAdminCredentials(currentAdminPass, newAdminUser, newAdminPass);
      if (res.ok) {
        setCurrentAdminPass('');
        setNewAdminPass('');
        setShowChangeAdminCreds(false);
        onUpdated();
        onNotify?.('Admin Credentials Updated', res.message, 'success');
      } else {
        setAdminAuthError(res.message);
      }
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleRaLogin = async () => {
    if (!raUsername.trim() || !raPasswordOrToken.trim()) return;
    setRaConnecting(true);
    try {
      const res = await ra.loginToRetroAchievements(
        raUsername.trim(),
        raPasswordOrToken.trim(),
        raPasswordOrToken.trim().length === 16
      );
      onUpdated();
      onNotify?.(
        res.ok ? 'RetroAchievements Connected' : 'RetroAchievements Notice',
        res.message,
        res.ok ? 'success' : 'info'
      );
    } finally {
      setRaConnecting(false);
    }
  };

  const handleExportRaSpec = () => {
    const specTxt = ra.exportRAIntegrationSubmissionSpec(
      system.cpu,
      system.getActiveCartridge()
    );
    const blob = new Blob([specTxt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CubSpieleCom_RetroAchievements_Integration_Spec.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(
      'Exported RetroAchievements Integration Toolkit',
      'Saved rcheevos SM8521 memory map, MD5 hashes, achievements & leaderboard definitions',
      'success'
    );
  };

  const handleTriggerBiosPrompt = () => {
    system.promptKeepClearData();
    onUpdated();
    onClose();
    onNotify?.(
      'BIOS Keep / Clear Prompt Triggered',
      'Press Button A (Keep Data) or Button B (Clear Data) on the console',
      'info'
    );
  };

  const handleInspectDllFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const report = RAIntegrationDllBridge.inspectPeDllBinary(
        new Uint8Array(buf),
        file.name,
        'user_uploaded'
      );
      ra.raDll.dllInspection = report;
      onUpdated();
      onNotify?.(
        report.validPe
          ? `Verified ${file.name} (${report.architecture})`
          : `Invalid PE DLL: ${file.name}`,
        report.validPe
          ? `Found ${report.exportedFunctions.length} official _RA_* exports (${report.sizeBytes.toLocaleString()} bytes)`
          : 'File does not contain a valid MZ / PE header',
        report.validPe ? 'success' : 'error'
      );
    } catch (err) {
      onNotify?.('DLL Inspection Error', (err as Error).message, 'error');
    }
  };

  const handleImportUserTxtFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = ra.importUserTxtContent(text, true);
      onUpdated();
      onNotify?.(
        `Imported ${file.name}`,
        `Loaded ${res.achievementsImported} local achievement(s) and ${res.leaderboardsImported} leaderboard(s)`,
        'success'
      );
    } catch (err) {
      onNotify?.('User.txt Import Error', (err as Error).message, 'error');
    }
  };

  const handleExportUserTxtFile = () => {
    const gameId = ra.session.activeGameId || 9900;
    const content = ra.exportRAIntegrationSubmissionSpec(
      system.cpu,
      system.getActiveCartridge()
    );
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${gameId}-User.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(
      `Exported ${gameId}-User.txt`,
      'Saved local RAIntegration achievement & leaderboard definitions',
      'success'
    );
  };

  const activeGameAchievements = ra.getAllAchievements();
  const complianceChecks = ra.getComplianceAuditReport();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Hidden file input for Import Data */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.nvram,.sav,.bin"
          onChange={handleImportFile}
          className="hidden"
        />
        <input
          ref={dllFileInputRef}
          type="file"
          accept=".dll"
          onChange={handleInspectDllFile}
          className="hidden"
        />
        <input
          ref={userTxtInputRef}
          type="file"
          accept=".txt"
          onChange={handleImportUserTxtFile}
          className="hidden"
        />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-[#f6f7f3] dark:bg-zinc-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/15 rounded-xl text-amber-600 dark:text-amber-400 border border-amber-500/30">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight flex flex-wrap items-center gap-2">
                <span>High Scores &amp; Leaderboards</span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono rounded border flex items-center gap-1 ${
                    ra.config.hardcoreMode
                      ? 'bg-amber-100 dark:bg-amber-950/90 text-amber-800 dark:text-amber-300 border-amber-400 dark:border-amber-600/70'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  {ra.config.hardcoreMode ? 'HARDCORE MODE' : 'SOFTCORE MODE'}
                </span>
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Active Player:{' '}
                <strong className="text-[#7a1f5c] dark:text-[#d974b8] font-mono">{activeProfile.name}</strong>
                {system.settings.advancedMode && (
                  <>
                    {' '}
                    (
                    <code className="text-zinc-700 dark:text-zinc-300">
                      {activeProfile.importedFromFingerprint || ra.getUserFingerprint()}
                    </code>
                    )
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 px-6 pt-3 bg-[#f6f7f3]/80 dark:bg-zinc-950/50 border-b border-zinc-200 dark:border-zinc-800 text-xs">
          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`px-4 py-2.5 rounded-t-lg font-semibold flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'leaderboard'
                ? 'bg-white dark:bg-zinc-900 text-[#7a1f5c] dark:text-[#e68ac7] border-[#7a1f5c]'
                : 'text-zinc-600 dark:text-zinc-400 border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-900/40'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <span>Leaderboards ({lb.entries.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('profiles')}
            className={`px-4 py-2.5 rounded-t-lg font-semibold flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'profiles'
                ? 'bg-white dark:bg-zinc-900 text-[#4c5931] dark:text-[#b9c48a] border-[#4c5931]'
                : 'text-zinc-600 dark:text-zinc-400 border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-900/40'
            }`}
          >
            <Users className="w-4 h-4 text-[#4c5931] dark:text-[#b9c48a]" />
            <span>Players &amp; Import ({hs.profiles.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('nvram')}
            className={`px-4 py-2.5 rounded-t-lg font-semibold flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'nvram'
                ? 'bg-white dark:bg-zinc-900 text-[#4e3d73] dark:text-[#c4b5e6] border-[#4e3d73]'
                : 'text-zinc-600 dark:text-zinc-400 border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-900/40'
            }`}
          >
            <Layers className="w-4 h-4 text-[#4e3d73] dark:text-[#c4b5e6]" />
            <span>Hardware NVRAM ($FC60)</span>
          </button>

          {system.settings.advancedMode && (
            <button
              onClick={() => setActiveTab('retroachievements')}
              className={`px-4 py-2.5 rounded-t-lg font-semibold flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'retroachievements'
                  ? 'bg-white dark:bg-zinc-900 text-[#4e3d73] dark:text-[#c4b5e6] border-[#4e3d73]'
                  : 'text-zinc-600 dark:text-zinc-400 border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-900/40'
              }`}
            >
              <Award className="w-4 h-4 text-[#4e3d73] dark:text-[#c4b5e6]" />
              <span>Achievements &amp; Hardcore</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* ===================================================================== */}
          {/* TAB 1: LEADERBOARDS (BEST SCORES PER GAME & ONLINE RANKINGS)          */}
          {/* ===================================================================== */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-5">
              {/* Clear Local Vault vs. Custom Relay Status Banner */}
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  lb.syncStatus === 'online'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/60 text-emerald-900 dark:text-emerald-200'
                    : 'bg-zinc-100 dark:bg-zinc-900/80 border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      lb.syncStatus === 'online' ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span className="font-semibold">
                    {lb.syncStatus === 'online'
                      ? 'Custom Relay Connected'
                      : 'Local Verified Vault (Offline)'}
                  </span>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {lb.syncStatus === 'online'
                      ? 'Syncing verified scores with your configured relay server.'
                      : 'Scores are stored locally and verified via Signed Score Certificates (CSC1). Configure a custom relay URL in Advanced Mode to sync online.'}
                  </span>
                </div>
              </div>

              {!hs.isProfileLeaderboardEligible() && (
                <form
                  onSubmit={handleQuickClaimProfile}
                  className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-500/40 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>
                        Scores are saved locally only until you change your default profile name ({activeProfile.name})
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <input
                      type="text"
                      value={claimNameInput}
                      onChange={(e) => setClaimNameInput(e.target.value)}
                      placeholder="Choose Player Name (e.g. AJ)"
                      className="flex-1 min-w-[160px] px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white"
                    />
                    <input
                      type="password"
                      value={claimPasswordInput}
                      onChange={(e) => setClaimPasswordInput(e.target.value)}
                      placeholder="Account Password (min 4 chars)"
                      className="flex-1 min-w-[170px] px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={claimBusy}
                      className="px-3.5 py-1.5 bg-[#4c5931] hover:bg-[#5c6b3d] disabled:opacity-50 text-white font-bold rounded-lg shrink-0 cursor-pointer"
                    >
                      {claimBusy ? 'Claiming...' : 'Claim Name & Unlock Submissions'}
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                    Your password protects your username from duplicates and lets you verify ownership on other devices.
                  </p>
                  {claimError && (
                    <div className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      {claimError}
                    </div>
                  )}
                </form>
              )}

              {/* Top Controls Bar: Game Filter, Hardcore Filter, Online Sync */}
              <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Game Filter:</label>
                    <select
                      value={selectedGameFilter === 'ALL' ? 'ALL' : String(selectedGameFilter)}
                      onChange={(e) =>
                        setSelectedGameFilter(
                          e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10)
                        )
                      }
                      className="px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-white font-medium"
                    >
                      <option value="ALL">All Games ({lb.entries.length})</option>
                      {knownGamesList.map((g) => {
                        const gid = g.gameIds?.[0] || 0;
                        if (!gid) return null;
                        return (
                          <option key={g.id} value={gid}>
                            {g.title}
                            {system.settings.advancedMode
                              ? ` ($${gid.toString(16).toUpperCase().padStart(4, '0')})`
                              : ''}
                          </option>
                        );
                      })}
                    </select>

                    <button
                      onClick={() => setHardcoreOnlyFilter(!hardcoreOnlyFilter)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                        hardcoreOnlyFilter
                          ? 'bg-amber-100 dark:bg-amber-950/90 border-amber-500 text-amber-800 dark:text-amber-300'
                          : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>
                        {hardcoreOnlyFilter
                          ? 'Showing: Hardcore Verified Only'
                          : 'Showing: All Verified Scores'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleSyncOnline}
                      disabled={isSyncingOnline}
                      className="px-3.5 py-1.5 bg-[#4c5931] hover:bg-[#5c6b3d] disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOnline ? 'animate-spin' : ''}`} />
                      <span>
                        {lb.customEndpointUrl.trim() || lb.syncStatus === 'online'
                          ? 'Sync Custom Relay'
                          : 'Refresh Local Vault'}
                      </span>
                    </button>
                    <button
                      onClick={() => setActiveTab('profiles')}
                      className="px-3 py-1.5 bg-[#4e3d73]/15 dark:bg-[#4e3d73]/40 hover:bg-[#4e3d73]/25 text-[#4e3d73] dark:text-[#c4b5e6] text-xs font-semibold rounded-lg border border-[#4e3d73]/40 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import Other Player Scores</span>
                    </button>
                    <button
                      onClick={() => setShowAdminPanel(!showAdminPanel)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                        lb.adminLoggedIn
                          ? 'bg-amber-500/15 dark:bg-amber-950/70 border-amber-500 text-amber-800 dark:text-amber-300'
                          : showAdminPanel
                            ? 'bg-zinc-200 dark:bg-zinc-800 border-zinc-400 dark:border-zinc-600 text-zinc-900 dark:text-white'
                            : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                      title="Open Leaderboard Admin Console Login to delete or reset scores"
                    >
                      {lb.adminLoggedIn ? (
                        <Unlock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                      )}
                      <span>{lb.adminLoggedIn ? `Admin Console (${lb.adminUsername})` : 'Admin Login'}</span>
                    </button>
                  </div>
                </div>

                {/* Online Server Endpoint & Signed Certificate Bar */}
                <div
                  className={`pt-3 border-t border-zinc-200 dark:border-zinc-800/80 grid grid-cols-1 ${
                    system.settings.advancedMode ? 'md:grid-cols-2' : ''
                  } gap-3 text-xs`}
                >
                  {system.settings.advancedMode && (
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#4c5931] dark:text-[#b9c48a] shrink-0" />
                      <input
                        type="text"
                        value={customEndpoint}
                        onChange={(e) => setCustomEndpoint(e.target.value)}
                        placeholder="Online Relay URL (Default: Built-in /api/leaderboards)"
                        className="flex-1 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-200 font-mono"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <input
                      type="text"
                      value={certificateInput}
                      onChange={(e) => setCertificateInput(e.target.value)}
                      placeholder="Paste Score Certificate (CSC1-...) from another player"
                      className="flex-1 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-zinc-200 font-mono"
                    />
                    <button
                      onClick={handleImportCertificate}
                      className="px-3 py-1.5 bg-[#7a1f5c] hover:bg-[#8e256b] text-white font-semibold rounded-lg shrink-0 cursor-pointer"
                    >
                      Add Score
                    </button>
                  </div>
                </div>

                {/* Collapsible Leaderboard Admin Console (Login + Score Reset/Deletion) */}
                {(showAdminPanel || lb.adminLoggedIn) && (
                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800/80 space-y-3">
                    {!lb.adminLoggedIn ? (
                      <form
                        onSubmit={handleAdminLogin}
                        className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-white">
                            <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Leaderboard Admin Console Login</span>
                          </div>
                          {lb.isUsingDefaultAdminPassword() && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-400/50">
                              Default: admin / cubspiele-admin
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <input
                            type="text"
                            value={adminLoginUser}
                            onChange={(e) => setAdminLoginUser(e.target.value)}
                            placeholder="Admin Username"
                            autoComplete="username"
                            className="w-40 px-2.5 py-1.5 bg-[#f6f7f3] dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white font-mono"
                          />
                          <input
                            type="password"
                            value={adminLoginPass}
                            onChange={(e) => setAdminLoginPass(e.target.value)}
                            placeholder="Admin Password"
                            autoComplete="current-password"
                            className="flex-1 min-w-[180px] px-2.5 py-1.5 bg-[#f6f7f3] dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white font-mono"
                          />
                          <button
                            type="submit"
                            disabled={adminAuthBusy}
                            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold rounded-lg cursor-pointer"
                          >
                            {adminAuthBusy ? 'Signing In...' : 'Sign In'}
                          </button>
                        </div>
                        {adminAuthError && (
                          <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                            {adminAuthError}
                          </div>
                        )}
                      </form>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-500/40 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
                            <Unlock className="w-3.5 h-3.5" />
                            <span>
                              Admin Console Active ({lb.adminUsername}) — Click trash icon on any row to delete individual scores
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowChangeAdminCreds(!showChangeAdminCreds)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            >
                              {showChangeAdminCreds ? 'Hide Password Settings' : 'Change Password'}
                            </button>
                            <button
                              type="button"
                              onClick={handleAdminLogout}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700 flex items-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Lock</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <label className="flex items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={adminAlsoPruneLocal}
                              onChange={(e) => setAdminAlsoPruneLocal(e.target.checked)}
                              className="accent-amber-600 rounded"
                            />
                            <span>Also remove matching score(s) from active local NVRAM Vault</span>
                          </label>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdminReset('zero')}
                              className="px-2.5 py-1 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-md text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
                            >
                              Purge 0 / Invalid
                            </button>
                            {selectedGameFilter !== 'ALL' && (
                              <button
                                type="button"
                                onClick={() => handleAdminReset('game')}
                                className="px-2.5 py-1 bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-400/60 rounded-md text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                              >
                                Reset Selected Game
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAdminReset('softcore')}
                              className="px-2.5 py-1 bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-400/60 rounded-md text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                            >
                              Reset Softcore
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminReset('hardcore')}
                              className="px-2.5 py-1 bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-400/60 rounded-md text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                            >
                              Reset Hardcore
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminReset('all')}
                              onBlur={() => setConfirmResetAll(false)}
                              className={`px-3 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                                confirmResetAll
                                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                  : 'bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/60 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>
                                {confirmResetAll ? 'Click Again to Confirm Reset ALL' : 'Reset All Scores'}
                              </span>
                            </button>
                          </div>
                        </div>

                        {showChangeAdminCreds && (
                          <form
                            onSubmit={handleAdminChangeCreds}
                            className="pt-2 border-t border-amber-500/30 flex flex-wrap items-center gap-2 text-xs"
                          >
                            <input
                              type="text"
                              value={newAdminUser}
                              onChange={(e) => setNewAdminUser(e.target.value)}
                              placeholder="New Admin Username"
                              className="w-36 px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-white font-mono"
                            />
                            <input
                              type="password"
                              value={currentAdminPass}
                              onChange={(e) => setCurrentAdminPass(e.target.value)}
                              placeholder="Current Password"
                              className="w-36 px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-white font-mono"
                            />
                            <input
                              type="password"
                              value={newAdminPass}
                              onChange={(e) => setNewAdminPass(e.target.value)}
                              placeholder="New Password (min 4 chars)"
                              className="flex-1 min-w-[160px] px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-white font-mono"
                            />
                            <button
                              type="submit"
                              disabled={adminAuthBusy}
                              className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded cursor-pointer"
                            >
                              Save Credentials
                            </button>
                            {adminAuthError && (
                              <span className="w-full text-[11px] text-rose-600 dark:text-rose-400">
                                {adminAuthError}
                              </span>
                            )}
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Best Score for Each Game Summary Grid */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    <span>Best Score for Each Game (Champions Board)</span>
                  </h3>
                  {selectedGameFilter !== 'ALL' && (
                    <button
                      onClick={() => setSelectedGameFilter('ALL')}
                      className="text-xs text-[#7a1f5c] dark:text-[#d974b8] hover:underline cursor-pointer"
                    >
                      Show All Games
                    </button>
                  )}
                </div>

                {bestPerGameSummary.length === 0 ? (
                  <div className="p-6 bg-[#f6f7f3] dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 rounded-xl text-center text-xs text-zinc-600 dark:text-zinc-400">
                    No high scores recorded yet. Play a game on the console (e.g.,{' '}
                    <strong className="text-zinc-900 dark:text-white">Lights Out</strong> or{' '}
                    <strong className="text-zinc-900 dark:text-white">Built-In Solitaire</strong>), or import a player&apos;s
                    high score file / certificate to populate the Champions Board!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {bestPerGameSummary.map((bestEntry) => {
                      const totalForGame = lb.getLeaderboardForGame(
                        bestEntry.gameId,
                        hardcoreOnlyFilter
                      ).length;
                      return (
                        <div
                          key={bestEntry.gameId}
                          onClick={() =>
                            setSelectedGameFilter(
                              selectedGameFilter === bestEntry.gameId ? 'ALL' : bestEntry.gameId
                            )
                          }
                          className={`p-3.5 rounded-xl border transition cursor-pointer ${
                            selectedGameFilter === bestEntry.gameId
                              ? 'bg-[#7a1f5c]/10 dark:bg-[#7a1f5c]/25 border-[#7a1f5c]'
                              : 'bg-[#f6f7f3] dark:bg-zinc-950/80 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-bold text-zinc-900 dark:text-white text-xs truncate">
                              {bestEntry.gameTitle}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                              ${bestEntry.gameId.toString(16).toUpperCase().padStart(4, '0')}
                            </span>
                          </div>
                          <div className="text-lg font-extrabold font-mono text-[#7a1f5c] dark:text-amber-400 tracking-tight">
                            {bestEntry.scoreText}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px]">
                            <span className="text-zinc-600 dark:text-zinc-300 truncate">
                              Champion:{' '}
                              <strong className="text-[#4c5931] dark:text-[#b9c48a]">{bestEntry.playerName}</strong>
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                              {totalForGame} {totalForGame === 1 ? 'entry' : 'entries'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detailed Leaderboard Table */}
              <div className="border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-950/60">
                <div className="grid grid-cols-12 px-4 py-2.5 bg-[#f6f7f3] dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 uppercase">
                  <div className="col-span-1">Rank</div>
                  <div className="col-span-3">Game Title</div>
                  <div className="col-span-3">Player</div>
                  <div className="col-span-2">Score</div>
                  <div className="col-span-2">Legitimacy Seal</div>
                  <div className="col-span-1 text-right">{lb.adminLoggedIn ? 'Actions' : 'Share'}</div>
                </div>

                {filteredLeaderboardEntries.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-zinc-500">
                    No matching leaderboard entries found for the current filter.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70 text-xs font-mono">
                    {filteredLeaderboardEntries.map((entry, idx) => {
                      const isOwn = entry.userFingerprint === ra.getUserFingerprint();
                      const isEditing = editingEntryKey === entry.id;
                      return (
                        <div
                          key={entry.id}
                          className="grid grid-cols-12 items-center px-4 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-900/50 transition-colors"
                        >
                          <div className="col-span-1 font-bold">
                            {idx === 0 ? (
                              <span className="text-amber-600 dark:text-amber-400">#1</span>
                            ) : idx === 1 ? (
                              <span className="text-zinc-700 dark:text-zinc-300">#2</span>
                            ) : idx === 2 ? (
                              <span className="text-amber-700 dark:text-amber-600">#3</span>
                            ) : (
                              <span className="text-zinc-500">#{idx + 1}</span>
                            )}
                          </div>

                          <div className="col-span-3 pr-2">
                            <div className="font-bold text-zinc-900 dark:text-white truncate">{entry.gameTitle}</div>
                            <div className="text-[10px] text-zinc-500">
                              ${entry.gameId.toString(16).toUpperCase().padStart(4, '0')} ·{' '}
                              {entry.source === 'imported_user'
                                ? 'Imported Player'
                                : entry.source === 'retroachievements'
                                  ? system.settings.advancedMode
                                    ? 'RetroAchievements'
                                    : 'Verified Sync'
                                  : isOwn
                                    ? 'You'
                                    : 'Online Peer'}
                            </div>
                          </div>

                          <div className="col-span-3 pr-2">
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editingEntryName}
                                  onChange={(e) => setEditingEntryName(e.target.value)}
                                  className="w-28 px-1.5 py-0.5 bg-white dark:bg-zinc-800 border border-zinc-400 dark:border-zinc-600 rounded text-zinc-900 dark:text-white text-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={() => {
                                    if (editingEntryName.trim()) {
                                      entry.playerName = editingEntryName.trim().slice(0, 24);
                                      lb.saveCache();
                                      onUpdated();
                                    }
                                    setEditingEntryKey(null);
                                  }}
                                  className="p-1 text-[#4c5931] dark:text-[#b9c48a] cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[#4c5931] dark:text-[#b9c48a] truncate">
                                  {entry.playerName}
                                </span>
                                <button
                                  onClick={() => {
                                    setEditingEntryKey(entry.id);
                                    setEditingEntryName(entry.playerName);
                                  }}
                                  className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300 cursor-pointer"
                                  title="Rename Player on this Score"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                            <div className="text-[10px] text-zinc-500">
                              {entry.userFingerprint}
                            </div>
                          </div>

                          <div className="col-span-2 font-bold text-[#7a1f5c] dark:text-amber-400 text-sm">
                            {entry.scoreText}
                          </div>

                          <div className="col-span-2">
                            {entry.verification.hardcoreVerified ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/90 border border-amber-400 dark:border-amber-600/60 text-amber-800 dark:text-amber-300 text-[10px]"
                                title={`Hardcore Verified · Seal ${entry.verification.signature.slice(0, 12)}... · No Save States · ${entry.verification.sessionFrames} frames · ${entry.verification.inputCount} inputs`}
                              >
                                <ShieldCheck className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                HARDCORE
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-[10px]"
                                title={`Signed Softcore Score · Seal ${entry.verification.signature.slice(0, 12)}...`}
                              >
                                SOFTCORE
                              </span>
                            )}
                          </div>

                          <div className="col-span-1 flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleCopyCertificate(entry)}
                              className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-[#7a1f5c] dark:hover:text-amber-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded transition cursor-pointer"
                              title="Copy Signed Score Certificate (CSC1-...) to share with other players"
                            >
                              <Copy className="w-3.5 h-3.5 inline" />
                            </button>
                            {lb.adminLoggedIn && (
                              <button
                                onClick={() => handleAdminDeleteScore(entry)}
                                className="p-1.5 text-rose-500 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 rounded transition cursor-pointer"
                                title="Delete this score from Leaderboard (Admin)"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 2: PLAYER PROFILES & MULTI-USER IMPORT                            */}
          {/* ===================================================================== */}
          {activeTab === 'profiles' && (
            <div className="space-y-5">
              {/* Create New Player Profile Card */}
              <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-[#4c5931] dark:text-[#b9c48a]" />
                    <span>Create or Switch Player Profile</span>
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Each player profile has its own dedicated NVRAM High Score banks while contributing
                    to the shared Multi-Player Leaderboard.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreateProfile()}
                    placeholder="Player name (e.g. Alex)"
                    className="flex-1 sm:w-44 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-white"
                  />
                  <input
                    type="password"
                    value={newProfilePassword}
                    onChange={(e) => setNewProfilePassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreateProfile()}
                    placeholder="Account Password (min 4)"
                    className="flex-1 sm:w-44 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs text-zinc-900 dark:text-white"
                  />
                  <button
                    onClick={handleCreateProfile}
                    disabled={claimBusy}
                    className="px-3.5 py-1.5 bg-[#4c5931] hover:bg-[#5c6b3d] disabled:opacity-50 text-white text-xs font-bold rounded-lg shrink-0 cursor-pointer"
                  >
                    Create Player
                  </button>
                </div>
              </div>

              {/* Saved Player Profiles List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {hs.profiles.map((prof) => {
                  const isCurrent = prof.id === hs.activeProfileId;
                  const isRenaming = renamingProfileId === prof.id;
                  return (
                    <div
                      key={prof.id}
                      className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#4c5931]/10 dark:bg-[#4c5931]/25 border-[#4c5931]/60'
                          : 'bg-[#f6f7f3] dark:bg-zinc-950/80 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {isRenaming ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={renamingProfileName}
                                onChange={(e) => setRenamingProfileName(e.target.value)}
                                onKeyDown={(e) =>
                                  e.key === 'Enter' && handleRenameProfile(prof.id)
                                }
                                placeholder="Player Name"
                                className="w-32 px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-400 dark:border-zinc-600 rounded text-xs text-zinc-900 dark:text-white"
                                autoFocus
                              />
                              <input
                                type="password"
                                value={renamingProfilePassword}
                                onChange={(e) => setRenamingProfilePassword(e.target.value)}
                                onKeyDown={(e) =>
                                  e.key === 'Enter' && handleRenameProfile(prof.id)
                                }
                                placeholder="Account Password (min 4)"
                                className="w-36 px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-400 dark:border-zinc-600 rounded text-xs text-zinc-900 dark:text-white"
                              />
                              <button
                                onClick={() => handleRenameProfile(prof.id)}
                                disabled={claimBusy}
                                className="px-2 py-1 bg-[#4c5931] disabled:opacity-50 text-white text-xs rounded cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => {
                                  setRenamingProfileId(null);
                                  setRenamingProfilePassword('');
                                }}
                                className="px-2 py-1 bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-zinc-900 dark:text-white">{prof.name}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded bg-[#4c5931]/15 border border-[#4c5931]/40 text-[#4c5931] dark:text-[#b9c48a] text-[10px] font-mono">
                                  ACTIVE
                                </span>
                              )}
                              {prof.isImportedProfile && (
                                <span className="px-2 py-0.5 rounded bg-[#4e3d73]/15 border border-[#4e3d73]/40 text-[#4e3d73] dark:text-[#c4b5e6] text-[10px] font-mono">
                                  IMPORTED
                                </span>
                              )}
                            </div>
                          )}
                          <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mt-1">
                            ID: {prof.importedFromFingerprint || ra.getUserFingerprint()} ·{' '}
                            {prof.records.length} Cartridge Score(s) · Solitaire:{' '}
                            {prof.solitaireScore}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setRenamingProfileId(prof.id);
                              setRenamingProfileName(prof.name);
                            }}
                            className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                            title="Rename Player Profile"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {hs.profiles.length > 1 && (
                            <button
                              onClick={() => handleDeleteProfile(prof.id, prof.name)}
                              className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                              title="Delete Player Profile"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800/80 text-xs">
                        <span className="text-zinc-500">
                          Created {new Date(prof.createdAt).toLocaleDateString()}
                        </span>
                        {!isCurrent ? (
                          <button
                            onClick={() => handleSwitchProfile(prof.id)}
                            className="px-3 py-1 bg-white dark:bg-zinc-800 hover:bg-[#4c5931] text-zinc-800 dark:text-zinc-200 hover:text-white border border-zinc-300 dark:border-zinc-700 font-semibold rounded-lg transition cursor-pointer"
                          >
                            Switch to {prof.name}
                          </button>
                        ) : (
                          <span className="text-[#4c5931] dark:text-[#b9c48a] font-semibold">
                            Loaded in Console NVRAM
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Import High Score Data from Other Users Card */}
              <div className="p-5 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-[#4e3d73]/40 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#4e3d73] dark:text-[#c4b5e6]" />
                    <span>Import High Score Data from Another Player (.json / .nvram / .sav)</span>
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Import another player&apos;s exported Vault (<code>.json</code>) or raw 8KB Battery
                    NVRAM (<code>.nvram</code> / <code>.sav</code>) so multiple players&apos; high scores
                    are saved side-by-side and ranked on the Leaderboard.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-zinc-700 dark:text-zinc-300 font-semibold mb-1">
                      Player Name Attribution (Optional override):
                    </label>
                    <input
                      type="text"
                      value={importPlayerName}
                      onChange={(e) => setImportPlayerName(e.target.value)}
                      placeholder="Auto-detect from file or enter player name..."
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-700 dark:text-zinc-300 font-semibold mb-1">
                      Multi-Player Import Mode:
                    </label>
                    <select
                      value={importMode}
                      onChange={(e) => setImportMode(e.target.value as any)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white"
                    >
                      <option value="merge_multiplayer">
                        Merge into Multi-Player Leaderboard &amp; Save Player Profile (Recommended)
                      </option>
                      <option value="new_profile">
                        Import as New Player Profile &amp; Switch Active Console NVRAM to It
                      </option>
                      <option value="overwrite_current">
                        Merge into Current Active Player ({activeProfile.name})
                      </option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-[#4e3d73] hover:bg-[#5e4a8a] text-white text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Choose Player High Score File (.json / .nvram / .sav)...</span>
                  </button>
                  <button
                    onClick={handleExportJson}
                    className="px-3.5 py-2 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#4c5931] dark:text-[#b9c48a]" />
                    <span>Export My High Scores (.json) to Share</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 3: HARDWARE NVRAM VAULT ($FC60-$FEDF)                             */}
          {/* ===================================================================== */}
          {activeTab === 'nvram' && (
            <div className="space-y-5">
              {/* Import / Export & BIOS Actions Bar */}
              <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                    <p className="font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#4e3d73] dark:text-[#c4b5e6]" />
                      Active Profile: <span className="text-[#4c5931] dark:text-[#b9c48a]">{activeProfile.name}</span> ·
                      Saved Games: <span className="text-[#7a1f5c] dark:text-amber-400 font-mono">{hs.records.length}</span>{' '}
                      across <span className="text-[#4e3d73] dark:text-[#c4b5e6] font-mono">{totalBanks}</span> NVRAM
                      Bank(s)
                    </p>
                    <p className="text-zinc-600 dark:text-zinc-400">
                      Hardware high scores are stored at{' '}
                      <code className="text-[#4e3d73] dark:text-[#b39ddb] font-mono">$FC60–$FEDF</code> (10 × 64-byte
                      slots) and Solitaire at{' '}
                      <code className="text-[#4e3d73] dark:text-[#b39ddb] font-mono">$FEE0–$FEE1</code>.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onOpenPhoneBook && (
                      <button
                        onClick={() => {
                          onClose();
                          onOpenPhoneBook();
                        }}
                        className="px-3.5 py-2 bg-[#4c5931] hover:bg-[#5c6b3d] text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <BookUser className="w-3.5 h-3.5" />
                        Phone Book Vault ($E000)
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onOpenInBios();
                        onClose();
                      }}
                      className="px-3.5 py-2 bg-[#7a1f5c] hover:bg-[#8e256b] text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      View on BIOS Screen
                    </button>
                  </div>
                </div>

                {/* Import / Export / Prompt Keep-Clear Toolbar */}
                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 bg-[#4e3d73]/15 dark:bg-[#4e3d73]/40 hover:bg-[#4e3d73]/25 text-[#4e3d73] dark:text-[#c4b5e6] text-xs font-semibold rounded-lg border border-[#4e3d73]/40 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import Data (.json / .nvram)
                    </button>
                    <button
                      onClick={handleExportJson}
                      className="px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#4c5931] dark:text-[#b9c48a]" />
                      Export Vault (.json)
                    </button>
                    <button
                      onClick={handleExportRawNvram}
                      className="px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <HardDriveDownload className="w-3.5 h-3.5 text-[#4e3d73] dark:text-[#b39ddb]" />
                      Export 8KB NVRAM (.nvram)
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleTriggerBiosPrompt}
                      className="px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-amber-700 dark:text-amber-300 text-xs font-medium rounded-lg border border-amber-400 dark:border-amber-700/50 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      Prompt Keep/Clear Data
                    </button>
                    <button
                      onClick={handleClearAll}
                      className="px-3 py-1.5 bg-rose-50 dark:bg-red-950/60 hover:bg-rose-100 dark:hover:bg-red-900/70 text-rose-700 dark:text-red-200 text-xs font-medium rounded-lg border border-rose-300 dark:border-red-800/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-red-400" />
                      Clear Profile Data
                    </button>
                  </div>
                </div>
              </div>

              {/* Bank Selector Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                {Array.from({ length: totalBanks }).map((_, idx) => {
                  const startNum = idx * 10 + 1;
                  const endNum = (idx + 1) * 10;
                  const countInBank = hs.records.slice(idx * 10, (idx + 1) * 10).length;
                  const isSelected = activeBank === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectBank(idx)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-mono border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#7a1f5c] border-[#7a1f5c] text-white font-bold shadow-sm'
                          : 'bg-[#f6f7f3] dark:bg-zinc-950 border-zinc-300 dark:border-zinc-800 text-zinc-700 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                      }`}
                    >
                      BANK {idx + 1}: Slots #{startNum}–{endNum} ({countInBank}/10)
                    </button>
                  );
                })}
              </div>

              {/* 10 Hardware Slots Table for Active Bank */}
              <div className="border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-950/60">
                <div className="grid grid-cols-12 px-4 py-2.5 bg-[#f6f7f3] dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 uppercase">
                  <div className="col-span-2">Slot / Addr</div>
                  <div className="col-span-3">Game Title</div>
                  <div className="col-span-3">Player</div>
                  <div className="col-span-2">Saved Score</div>
                  <div className="col-span-1">Mode</div>
                  <div className="col-span-1 text-right">Action</div>
                </div>

                <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70 text-xs font-mono">
                  {Array.from({ length: 10 }).map((_, slotIdx) => {
                    const rec = bankRecords[slotIdx];
                    const globalIdx = activeBank * 10 + slotIdx;
                    const nvramAddr = 0xfc60 + slotIdx * 0x40;
                    const isEditingThisSlot = editingSlotIdx === globalIdx;
                    return (
                      <div
                        key={slotIdx}
                        className="grid grid-cols-12 items-center px-4 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-900/50 transition-colors"
                      >
                        <div className="col-span-2 text-zinc-600 dark:text-zinc-400">
                          #{globalIdx + 1}{' '}
                          <span className="text-[#4e3d73] dark:text-[#b39ddb]">
                            (${nvramAddr.toString(16).toUpperCase()})
                          </span>
                        </div>
                        {rec ? (
                          <>
                            <div className="col-span-3">
                              <div className="font-bold text-zinc-900 dark:text-white">{rec.title}</div>
                              <div className="text-[10px] text-zinc-500">
                                ID ${rec.gameId.toString(16).padStart(4, '0').toUpperCase()}
                              </div>
                            </div>
                            <div className="col-span-3">
                              {isEditingThisSlot ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={editingSlotPlayerName}
                                    onChange={(e) => setEditingSlotPlayerName(e.target.value)}
                                    className="w-24 px-1.5 py-0.5 bg-white dark:bg-zinc-800 border border-zinc-400 dark:border-zinc-600 rounded text-zinc-900 dark:text-white text-xs"
                                    autoFocus
                                  />
                                  <button
                                    onClick={() => {
                                      if (editingSlotPlayerName.trim()) {
                                        hs.renameRecordPlayer(globalIdx, editingSlotPlayerName);
                                        onUpdated();
                                      }
                                      setEditingSlotIdx(null);
                                    }}
                                    className="p-1 text-[#4c5931] dark:text-[#b9c48a] cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[#4c5931] dark:text-[#b9c48a] truncate">
                                    {rec.playerName || activeProfile.name}
                                  </span>
                                  <button
                                    onClick={() => {
                                      setEditingSlotIdx(globalIdx);
                                      setEditingSlotPlayerName(
                                        rec.playerName || activeProfile.name
                                      );
                                    }}
                                    className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                                    title="Rename Player for this Slot"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                            <div className="col-span-2 text-[#7a1f5c] dark:text-amber-400 font-bold">
                              {rec.scoreText}
                            </div>
                            <div className="col-span-1">
                              {rec.verification?.hardcoreVerified ? (
                                <span className="text-[10px] text-amber-700 dark:text-amber-300 font-bold">HC</span>
                              ) : (
                                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">SC</span>
                              )}
                            </div>
                            <div className="col-span-1 text-right">
                              <button
                                onClick={() => handleDelete(globalIdx)}
                                className="p-1 text-zinc-500 hover:text-rose-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                                title="Delete High Score Record"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="col-span-10 text-zinc-400 dark:text-zinc-600 italic">
                            [Empty 64-byte Hardware Slot — Play a Game or Import NVRAM Backup]
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 4: HARDCORE MODE & RETROACHIEVEMENTS (OPT-IN TOGGLE)              */}
          {/* ===================================================================== */}
          {activeTab === 'retroachievements' &&
            system.settings.advancedMode && (
            <div className="space-y-5">
              {/* Competitive Hardcore Mode Status & Telemetry Card */}
              <div
                className={`p-5 rounded-xl border ${
                  ra.config.hardcoreMode
                    ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-400 dark:border-amber-500/60'
                    : 'bg-[#f6f7f3] dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                      {ra.config.hardcoreMode ? (
                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Unlock className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                      )}
                      <span>
                        {ra.config.hardcoreMode ? 'Hardcore Mode Active' : 'Casual Mode Active'} (RetroAchievements Compliant)
                      </span>
                    </h3>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-1">
                      Enforces all official RetroAchievements Hardcore Compliance Requirements: disables
                      Save State loading (F8), Rewind ([), Frame Advance (F), Slow Motion (&lt;1.0×),
                      Cheats/Memory Pokes, and CPU Debugger inspection while locking Rich Presence &amp;
                      Leaderboards ON. Switching Casual &rarr; Hardcore cold-resets the system.
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      if (ra.config.hardcoreMode && ra.config.warnOnHardcoreDisable) {
                        const confirmed = window.confirm(
                          'Switch from Hardcore Mode to Casual Mode mid-session? Re-enabling Hardcore Mode later will require a cold system reset.'
                        );
                        if (!confirmed) return;
                      }
                      const next = system.toggleHardcoreMode();
                      onUpdated();
                      onNotify?.(
                        next
                          ? 'Competitive Hardcore Mode Enabled'
                          : 'Switched to Casual Mode',
                        next
                          ? 'System cold-booted into a clean, untainted competitive session'
                          : 'Save State loading, Rewind, Frame Advance & sub-1.0x speeds are now permitted',
                        next ? 'success' : 'info'
                      );
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-bold shrink-0 transition cursor-pointer ${
                      ra.config.hardcoreMode
                        ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                        : 'bg-[#7a1f5c] hover:bg-[#8e256b] text-white'
                    }`}
                  >
                    {ra.config.hardcoreMode ? 'Switch to Casual Mode' : 'Enable Hardcore Mode (Reset)'}
                  </button>
                </div>

                {/* Live Session Cryptographic Telemetry */}
                <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-zinc-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                  <div className="p-2.5 bg-white dark:bg-zinc-900/90 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">Session Integrity</div>
                    <div
                      className={`font-bold mt-0.5 ${
                        ra.isSessionHardcoreClean() ? 'text-[#4c5931] dark:text-[#b9c48a]' : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ra.isSessionHardcoreClean() ? 'CLEAN (HARDCORE)' : 'CASUAL MODE'}
                    </div>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-zinc-900/90 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">Frames / Inputs</div>
                    <div className="font-bold text-zinc-900 dark:text-white mt-0.5">
                      {ra.session.framesExecuted.toLocaleString()}f / {ra.session.inputEventCount}i
                    </div>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-zinc-900/90 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">Offline Sync Queue</div>
                    <div className="font-bold text-amber-700 dark:text-amber-300 mt-0.5 flex items-center justify-between">
                      <span>{ra.offlineQueue.length} pending</span>
                      {ra.offlineQueue.length > 0 && (
                        <button
                          onClick={async () => {
                            const res = await ra.flushOfflineQueue();
                            onUpdated();
                            onNotify?.(
                              'Offline Queue Synced',
                              `Synced ${res.synced} item(s), ${res.remaining} remaining`,
                              'info'
                            );
                          }}
                          className="text-[10px] px-1.5 py-0.5 bg-amber-600 text-white rounded cursor-pointer"
                        >
                          Flush
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-zinc-900/90 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">ROM MD5 (rcheevos)</div>
                    <div
                      className="font-bold text-[#4e3d73] dark:text-[#b39ddb] mt-0.5 truncate"
                      title={ra.session.activeRomMd5}
                    >
                      {ra.session.activeRomMd5.slice(0, 16)}...
                    </div>
                  </div>
                </div>

                {/* Notification & Compliance Toggles */}
                <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2.5 py-1 rounded bg-[#4c5931]/15 border border-[#4c5931]/40 text-[#4c5931] dark:text-[#b9c48a] font-mono">
                    Rich Presence: ON {ra.config.hardcoreMode ? '[Hardcore Locked]' : ''}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-[#4c5931]/15 border border-[#4c5931]/40 text-[#4c5931] dark:text-[#b9c48a] font-mono">
                    Leaderboards: ON {ra.config.hardcoreMode ? '[Hardcore Locked]' : ''}
                  </span>
                  <button
                    onClick={() => {
                      ra.config.challengeIndicatorsEnabled = !ra.config.challengeIndicatorsEnabled;
                      ra.saveConfig();
                      onUpdated();
                    }}
                    className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${
                      ra.config.challengeIndicatorsEnabled
                        ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-400 dark:border-amber-600/60 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Trigger (T:) Indicators: {ra.config.challengeIndicatorsEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => {
                      ra.config.measuredProgressPopups = !ra.config.measuredProgressPopups;
                      ra.saveConfig();
                      onUpdated();
                    }}
                    className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${
                      ra.config.measuredProgressPopups
                        ? 'bg-[#4e3d73]/15 dark:bg-[#4e3d73]/30 border-[#4e3d73]/50 text-[#4e3d73] dark:text-[#c4b5e6]'
                        : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Measured (M:) Popups: {ra.config.measuredProgressPopups ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => {
                      system.toggleScoreOverlay();
                      onUpdated();
                    }}
                    className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${
                      system.settings.showScoreOverlay
                        ? 'bg-[#7a1f5c]/15 dark:bg-[#7a1f5c]/30 border-[#7a1f5c]/50 text-[#7a1f5c] dark:text-[#e68ac7]'
                        : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Score Display Overlay: {system.settings.showScoreOverlay ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* RetroAchievements.org Account & Rich Presence */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#4e3d73] dark:text-[#b39ddb] flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      <span>RetroAchievements Account (dorequest.php)</span>
                    </h4>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        ra.connectionStatus === 'connected'
                          ? 'bg-[#4c5931]/15 text-[#4c5931] dark:text-[#b9c48a] border border-[#4c5931]/40'
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {ra.connectionStatus === 'connected' ? 'CONNECTED' : 'LOCAL / OFFLINE QUEUE'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <input
                      type="text"
                      value={raUsername}
                      onChange={(e) => setRaUsername(e.target.value)}
                      placeholder="RetroAchievements Username"
                      className="w-full px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white"
                    />
                    <input
                      type="password"
                      value={raPasswordOrToken}
                      onChange={(e) => setRaPasswordOrToken(e.target.value)}
                      placeholder="Password or 16-char Connect Token"
                      className="w-full px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleRaLogin}
                        disabled={raConnecting}
                        className="px-3.5 py-1.5 bg-[#7a1f5c] hover:bg-[#8e256b] text-white font-bold rounded-lg cursor-pointer"
                      >
                        {raConnecting ? 'Signing in...' : 'Sign In to RetroAchievements'}
                      </button>
                      {ra.config.connectToken && (
                        <button
                          onClick={() => {
                            ra.disconnectAccount();
                            setRaPasswordOrToken('');
                            onUpdated();
                          }}
                          className="px-3 py-1.5 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg cursor-pointer"
                        >
                          Sign Out
                        </button>
                      )}
                    </div>
                    {ra.lastSyncMessage && (
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{ra.lastSyncMessage}</p>
                    )}
                  </div>
                </div>

                {/* Live Rich Presence & User-Agent Identification */}
                <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#4c5931] dark:text-[#b9c48a] mb-1.5">
                      Live Rich Presence &amp; User-Agent (Section C)
                    </h4>
                    <div className="p-2.5 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-[#4c5931] dark:text-[#b9c48a]">
                      {ra.lastRichPresence}
                    </div>
                    <div className="mt-2 p-2 bg-white/80 dark:bg-zinc-900/70 rounded border border-zinc-200 dark:border-zinc-800 text-[10px] font-mono text-zinc-600 dark:text-zinc-400 truncate">
                      User-Agent: <span className="text-[#4e3d73] dark:text-[#b39ddb]">{ra.getCompliantUserAgent()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleExportRaSpec}
                      className="flex-1 px-3 py-2 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 text-[#4e3d73] dark:text-[#c4b5e6] text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>Export rcheevos Spec (.txt)</span>
                    </button>
                    <button
                      onClick={handleExportUserTxtFile}
                      className="px-3 py-2 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 text-amber-700 dark:text-amber-300 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export {ra.session.activeGameId || 9900}-User.txt</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Official RAIntegration DLL (RA_Integration-x64.dll) & <GameID>-User.txt Toolkit */}
              <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-[#4e3d73]/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#4e3d73] dark:text-[#c4b5e6] flex items-center gap-1.5">
                      <Cpu className="w-4 h-4" />
                      <span>
                        Windows RAIntegration DLL Bridge (RA_Integration-x64.dll / RA_Interface.h)
                      </span>
                    </h4>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                      Implements all 42 official <code className="text-[#4e3d73] dark:text-[#c4b5e6]">_RA_*</code> C ABI
                      exports and registers 3 Sharp SM8521 memory banks (Bank 0: 1KB IRAM, Bank 1: 8KB
                      NVRAM, Bank 2: 16KB VRAM).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <a
                      href="./releases/RA_Integration-x64.dll"
                      download="RA_Integration-x64.dll"
                      className="px-3 py-1.5 bg-[#4e3d73] hover:bg-[#5e4a8a] text-white font-bold rounded-lg flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download RA_Integration-x64.dll</span>
                    </a>
                    <button
                      onClick={() => dllFileInputRef.current?.click()}
                      className="px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#4e3d73] dark:text-[#c4b5e6]" />
                      <span>Inspect .DLL Binary</span>
                    </button>
                    <button
                      onClick={() => userTxtInputRef.current?.click()}
                      className="px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Import &lt;GameID&gt;-User.txt</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] font-mono">
                  <div className="p-2.5 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">DLL Binary Status</div>
                    <div className="text-[#4c5931] dark:text-[#b9c48a] font-bold mt-0.5">
                      {ra.raDll.dllInspection
                        ? `${ra.raDll.dllInspection.fileName} (${ra.raDll.dllInspection.architecture})`
                        : `RA_Integration-x64.dll (${ra.raDll.dllVersion})`}
                    </div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {ra.raDll.dllInspection
                        ? `${ra.raDll.dllInspection.exportedFunctions.length}/42 _RA_* exports verified`
                        : '42/42 _RA_* C ABI symbols bound'}
                    </div>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">Installed Memory Banks</div>
                    <div className="text-[#4e3d73] dark:text-[#b39ddb] font-bold mt-0.5">
                      {ra.raDll.memoryBanks.size} Banks (25,600 Bytes Total)
                    </div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      #0: 1KB IRAM · #1: 8KB NVRAM · #2: 16KB VRAM
                    </div>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">Local User.txt Set</div>
                    <div className="text-amber-700 dark:text-amber-300 font-bold mt-0.5">
                      {ra.customAchievements.length} Custom Cheevo(s) ·{' '}
                      {ra.customLeaderboards.length} LB(s)
                    </div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Save State Hit Storage: RA_CaptureState Active
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Game Achievements List with Measured (M:) & Trigger (T:) Indicators */}
              <div className="border border-zinc-300 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-950/60">
                <div className="px-4 py-2.5 bg-[#f6f7f3] dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-900 dark:text-white">
                    rcheevos Achievement Set ({activeGameAchievements.length}) — Measured (M:) &amp; Trigger (T:) Active
                  </span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-400">
                    Unlocked: {ra.unlocks.length}/{activeGameAchievements.length}
                  </span>
                </div>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70 text-xs">
                  {activeGameAchievements.map((ach) => {
                    const unlockInfo = ra.unlocks.find((u) => u.achievementId === ach.id);
                    const measured = ra.measuredProgress[ach.id];
                    const isPrimed = ra.primedChallengeAchievements.some((p) => p.id === ach.id);
                    const hits = ra.hitCounts[ach.id] || 0;
                    return (
                      <div
                        key={ach.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex-1">
                          <div className="font-bold text-zinc-900 dark:text-white flex flex-wrap items-center gap-2">
                            <span>{ach.title}</span>
                            <span className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-amber-700 dark:text-amber-400 font-mono text-[10px]">
                              {ach.points} pts
                            </span>
                            {isPrimed && !unlockInfo && (
                              <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-400 dark:border-amber-500/70 font-mono text-[10px] animate-pulse">
                                T: CHALLENGE PRIMED
                              </span>
                            )}
                            {unlockInfo && (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                                  unlockInfo.hardcore
                                    ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-400 dark:border-amber-600/60'
                                    : 'bg-[#4c5931]/15 text-[#4c5931] dark:text-[#b9c48a] border border-[#4c5931]/40'
                                }`}
                              >
                                {unlockInfo.hardcore ? 'UNLOCKED (HARDCORE)' : 'UNLOCKED (CASUAL)'}
                              </span>
                            )}
                          </div>
                          <div className="text-zinc-600 dark:text-zinc-400 mt-0.5">{ach.description}</div>

                          {/* Measured (M:) Progress Bar */}
                          {measured && (
                            <div className="mt-2 max-w-md">
                              <div className="flex items-center justify-between text-[10px] font-mono text-[#4e3d73] dark:text-[#b39ddb] mb-1">
                                <span>
                                  Measured Progress (M:): {measured.formatted}
                                </span>
                                <span>{measured.percent}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#4e3d73] transition-all duration-200"
                                  style={{ width: `${measured.percent}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0 text-right space-y-0.5">
                          <div>ID #{ach.id}</div>
                          <div>Hits: {hits}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Official Hardcore Compliance Audit & Legal / Privacy Disclosures */}
              <div className="p-4 bg-[#f6f7f3] dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                <div className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#4c5931] dark:text-[#b9c48a]" />
                  <span>
                    Official RetroAchievements Hardcore Compliance Audit (Sections A–G)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {complianceChecks.map((chk) => (
                    <div
                      key={chk.section}
                      className="p-2.5 bg-white dark:bg-zinc-900/90 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-start gap-2"
                    >
                      <Check className="w-4 h-4 text-[#4c5931] dark:text-[#b9c48a] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-zinc-900 dark:text-white">
                          [{chk.section}] {chk.requirement}
                        </div>
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400">{chk.implementationDetail}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/80 text-[11px] text-zinc-600 dark:text-zinc-400 space-y-1">
                  <p>
                    <strong className="text-zinc-800 dark:text-zinc-200">FOSS &amp; Monetization Disclosure (Section F.1 / F.2):</strong>{' '}
                    Cub Spiele.Com is 100% free and open-source software (MIT License) with zero ads,
                    paywalls, or paid tiers. Incorporates RetroAchievements <code className="text-zinc-700 dark:text-zinc-300">rcheevos</code> /{' '}
                    <code className="text-zinc-700 dark:text-zinc-300">RAInterface</code> specifications (MIT License).
                  </p>
                  <p>
                    <strong className="text-zinc-800 dark:text-zinc-200">Privacy Policy (Section F.3 / GDPR):</strong>{' '}
                    Player profiles, NVRAM saves, and offline achievement queues are stored locally on
                    your device. Network requests are sent exclusively to{' '}
                    <code className="text-zinc-700 dark:text-zinc-300">retroachievements.org</code> when you explicitly sign
                    in, using token authentication without third-party analytics or tracking.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-[#f6f7f3] dark:bg-zinc-950/80 text-xs text-zinc-600 dark:text-zinc-400">
          <span>
            Built-in Solitaire Score ($FEE0):{' '}
            <strong className="text-zinc-900 dark:text-white font-mono">{hs.solitaireScore}</strong> · Total Profiles:{' '}
            <strong className="text-[#4c5931] dark:text-[#b9c48a] font-mono">{hs.profiles.length}</strong> · Verified
            Leaderboard Entries:{' '}
            <strong className="text-[#7a1f5c] dark:text-amber-400 font-mono">{lb.entries.length}</strong>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[#7a1f5c] hover:bg-[#8e256b] text-white font-medium rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
