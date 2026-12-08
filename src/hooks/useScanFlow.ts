import { useState, useMemo, useCallback } from 'preact/hooks';
import { useInstagramAPI } from './useInstagramAPI';
import { getUserId } from '../api/instagram';
import type {
  IGUser,
  Settings,
  ScanData,
  Snapshot,
  TabId,
  ToastType,
  ConfirmOptions,
} from '../types';
import {
  FOLLOW_DELAY_MS,
  FOLLOW_COOLDOWN_SECS,
  UNFOLLOW_BATCH_SIZE,
  FOLLOW_BATCH_SIZE,
} from '../types';

type AddToast = (msg: string, type?: ToastType, duration?: number) => string;
type RequestConfirm = (opts: ConfirmOptions) => void;

interface ComputedData {
  followerSet: Set<string>;
  followingSet: Set<string>;
  notFollowingBack: IGUser[];
  notFollowedBack: IGUser[];
  mutuals: IGUser[];
}

function estimateSeconds(
  n: number,
  perItemMs: number,
  batchSize: number,
  batchCooldownSecs: number
): number {
  if (n <= 0) return 0;
  const delaysBetween = Math.max(0, n - 1);
  const batchBoundariesBeforeEnd = Math.max(0, Math.floor((n - 1) / batchSize));
  const nonBatchDelays = delaysBetween - batchBoundariesBeforeEnd;
  return (nonBatchDelays * perItemMs) / 1000 + batchBoundariesBeforeEnd * batchCooldownSecs;
}

function pluralize(n: number, s: string): string {
  return n === 1 ? s : `${s}s`;
}

export function useScanFlow(params: {
  settings: Settings;
  addToast: AddToast;
  requestConfirm: RequestConfirm;
  saveSnapshot: (s: Snapshot) => void;
  autoSaveSnapshot: boolean;
}) {
  const { settings, addToast, requestConfirm, saveSnapshot, autoSaveSnapshot } = params;
  const [scanData, setScanData] = useState<ScanData | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('not-following-back');

  const api = useInstagramAPI(settings, addToast);
  const { scanning, startScan, resumeScan, runFollow, runUnfollow } = api;

  const computed = useMemo<ComputedData | null>(() => {
    if (!scanData) return null;
    const followerSet = new Set(scanData.followers.map(u => u.username));
    const followingSet = new Set(scanData.following.map(u => u.username));
    return {
      followerSet,
      followingSet,
      notFollowingBack: scanData.following.filter(u => !followerSet.has(u.username)),
      notFollowedBack: scanData.followers.filter(u => !followingSet.has(u.username)),
      mutuals: scanData.following.filter(u => followerSet.has(u.username)),
    };
  }, [scanData]);

  const tabCounts = useMemo(
    () => ({
      'not-following-back': computed?.notFollowingBack.length ?? 0,
      'not-followed-back': computed?.notFollowedBack.length ?? 0,
      mutuals: computed?.mutuals.length ?? 0,
      followers: scanData?.followers.length ?? 0,
      following: scanData?.following.length ?? 0,
    }),
    [computed, scanData]
  );

  const tabUsers = useMemo<IGUser[]>(() => {
    if (!scanData || !computed) return [];
    switch (activeTab) {
      case 'not-following-back':
        return computed.notFollowingBack;
      case 'not-followed-back':
        return computed.notFollowedBack;
      case 'mutuals':
        return computed.mutuals;
      case 'followers':
        return scanData.followers;
      case 'following':
        return scanData.following;
    }
    const _exhaustive: never = activeTab;
    return _exhaustive;
  }, [activeTab, scanData, computed]);

  const buildSnapshot = useCallback(
    (data: ScanData, name: string): Snapshot => ({
      id: `s${Date.now()}`,
      name,
      date: data.scannedAt,
      followers: data.followers.map(u => u.username),
      following: data.following.map(u => u.username),
      followerCount: data.followers.length,
      followingCount: data.following.length,
    }),
    []
  );

  const handleScanInner = useCallback(
    async (fn: () => Promise<ScanData | null>) => {
      if (scanning) return;
      if (!getUserId()) {
        addToast('Not logged in. Log into Instagram and re-run the script.', 'error', 6000);
        return;
      }
      const result = await fn();
      if (!result) return;
      setScanData(result);
      if (autoSaveSnapshot) {
        saveSnapshot(buildSnapshot(result, `Auto - ${new Date().toLocaleDateString()}`));
        addToast('Snapshot saved automatically', 'success', 3000);
      }
    },
    [scanning, addToast, autoSaveSnapshot, saveSnapshot, buildSnapshot]
  );

  const handleScan = useCallback(() => handleScanInner(startScan), [handleScanInner, startScan]);
  const handleResumeScan = useCallback(
    () => handleScanInner(resumeScan),
    [handleScanInner, resumeScan]
  );

  const handleSaveSnapshot = useCallback(() => {
    if (!scanData) return;
    const now = new Date();
    saveSnapshot(
      buildSnapshot(scanData, `${now.toLocaleDateString()} ${now.toLocaleTimeString()}`)
    );
    addToast('Snapshot saved', 'success', 3000);
  }, [scanData, saveSnapshot, buildSnapshot, addToast]);

  const handleRescan = useCallback(() => {
    if (scanning) return;
    setScanData(null);
    void handleScan();
  }, [handleScan, scanning]);

  const handleTabSelect = useCallback((tab: TabId) => {
    setActiveTab(tab);
  }, []);

  const handleFollowSelected = useCallback(
    (targets: IGUser[]) => {
      const n = targets.length;
      const estMins = Math.ceil(
        estimateSeconds(n, FOLLOW_DELAY_MS, FOLLOW_BATCH_SIZE, FOLLOW_COOLDOWN_SECS) / 60
      );
      requestConfirm({
        message: `You are about to follow ${n} ${pluralize(n, 'user')}. Are you sure?`,
        detail:
          n > 5
            ? `This will take approximately ${estMins} ${pluralize(estMins, 'minute')} due to anti-ban cooldowns.`
            : undefined,
        variant: 'primary',
        onConfirm: () => {
          void runFollow(targets, followed => {
            setScanData(prev =>
              prev ? { ...prev, following: [...prev.following, ...followed] } : prev
            );
          });
        },
      });
    },
    [runFollow, requestConfirm]
  );

  const handleUnfollowSelected = useCallback(
    (targets: IGUser[]) => {
      const n = targets.length;
      const estMins = Math.ceil(
        estimateSeconds(n, settings.unfollowDelay, UNFOLLOW_BATCH_SIZE, settings.unfollowCooldown) /
          60
      );
      requestConfirm({
        message: `You are about to unfollow ${n} ${pluralize(n, 'user')}. Are you sure?`,
        detail:
          n > 5
            ? `This will take approximately ${estMins} ${pluralize(estMins, 'minute')} due to anti-ban cooldowns.`
            : undefined,
        variant: 'danger',
        onConfirm: () => {
          void runUnfollow(targets, unfollowedIds => {
            const removed = new Set(unfollowedIds);
            setScanData(prev =>
              prev ? { ...prev, following: prev.following.filter(u => !removed.has(u.pk)) } : prev
            );
          });
        },
      });
    },
    [settings.unfollowDelay, settings.unfollowCooldown, runUnfollow, requestConfirm]
  );

  const resetScan = useCallback(() => setScanData(null), []);

  return {
    scanData,
    computed,
    activeTab,
    setActiveTab,
    tabCounts,
    tabUsers,
    handleScan,
    handleResumeScan,
    handleSaveSnapshot,
    handleRescan,
    handleTabSelect,
    handleFollowSelected,
    handleUnfollowSelected,
    resetScan,
    api,
  };
}
