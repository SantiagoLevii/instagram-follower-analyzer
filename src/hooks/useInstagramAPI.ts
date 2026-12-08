import { useState, useRef, useCallback } from 'preact/hooks';
import {
  fetchAllFollowers,
  fetchAllFollowing,
  getUserId,
  unfollowUser,
  followUser,
  getCsrfToken,
  InstagramApiError,
  type ResumeState,
} from '../api/instagram';
import type {
  IGUser,
  Settings,
  ScanProgress,
  UnfollowProgress,
  FollowProgress,
  ScanData,
  ToastType,
} from '../types';
import {
  FOLLOW_DELAY_MS,
  FOLLOW_COOLDOWN_SECS,
  UNFOLLOW_BACKOFF_START_MS,
  BACKOFF_MAX_MS,
  UNFOLLOW_BATCH_SIZE,
  FOLLOW_BATCH_SIZE,
} from '../types';

type AddToast = (msg: string, type?: ToastType, duration?: number) => string;

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

interface BatchControlRefs {
  pausedRef: { current: boolean };
  cancelRef: { current: boolean };
}

async function waitWhilePaused(ctrl: BatchControlRefs, abortSleep = 200): Promise<void> {
  while (ctrl.pausedRef.current && !ctrl.cancelRef.current) {
    await new Promise(r => setTimeout(r, abortSleep));
  }
}

async function runBatchAction<T>(params: {
  targets: T[];
  getTargetId: (t: T) => string;
  getTargetLabel: (t: T) => string;
  action: (targetId: string, csrf: string) => Promise<void>;
  csrfToken: string;
  delayMs: number;
  cooldownSecs: number;
  batchSize: number;
  actionLabel: 'Followed' | 'Unfollowed';
  gerundLabel: 'Following' | 'Unfollowing';
  onProgress: (p: { done: number; total: number; cooldownSecs?: number }) => void;
  onSuccess: (t: T) => void;
  addToast: AddToast;
  control: BatchControlRefs;
}): Promise<{ aborted: boolean }> {
  const {
    targets,
    getTargetId,
    getTargetLabel,
    action,
    csrfToken,
    delayMs,
    cooldownSecs,
    batchSize,
    actionLabel,
    gerundLabel,
    onProgress,
    onSuccess,
    addToast,
    control,
  } = params;

  const total = targets.length;
  let backoffMs = UNFOLLOW_BACKOFF_START_MS;

  onProgress({ done: 0, total });

  for (let i = 0; i < targets.length; i++) {
    if (control.cancelRef.current) return { aborted: true };
    await waitWhilePaused(control);
    if (control.cancelRef.current) return { aborted: true };
    const user = targets[i];
    const label = getTargetLabel(user);
    let success = false;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await action(getTargetId(user), csrfToken);
        success = true;
        break;
      } catch (err: unknown) {
        if (err instanceof InstagramApiError) {
          if (err.status === 429) {
            const waitSecs = Math.ceil(backoffMs / 1000);
            addToast(`Instagram rate limited this session. Pausing ${waitSecs}s...`, 'error', 4000);
            for (let s = waitSecs; s > 0; s--) {
              onProgress({ done: i, total, cooldownSecs: s });
              await sleep(1000);
            }
            backoffMs = Math.min(backoffMs * 2, BACKOFF_MAX_MS);
            continue;
          }
          if (err.status === 401) {
            addToast('Session expired. Reload Instagram and try again.', 'error', 0);
            return { aborted: true };
          }
        }
        addToast(`Failed to ${gerundLabel.toLowerCase().slice(0, -3)} @${label}`, 'error', 3000);
        break;
      }
    }

    if (success) {
      onSuccess(user);
      onProgress({ done: i + 1, total });
      const isMilestone = (i + 1) % batchSize === 0 || i + 1 === total;
      if (isMilestone) {
        addToast(`${actionLabel} ${i + 1} of ${total}`, 'info', 2500);
      }
      backoffMs = UNFOLLOW_BACKOFF_START_MS;
    } else {
      addToast(`Skipped @${label}: rate limited twice in a row`, 'error', 4000);
      onProgress({ done: i + 1, total });
    }

    if (i < targets.length - 1) {
      if ((i + 1) % batchSize === 0) {
        for (let s = cooldownSecs; s > 0 && !control.cancelRef.current; s--) {
          onProgress({ done: i + 1, total, cooldownSecs: s });
          await sleep(1000);
          await waitWhilePaused(control);
        }
      } else {
        await sleep(delayMs);
        await waitWhilePaused(control);
      }
    }
  }

  return { aborted: false };
}

export function useInstagramAPI(settings: Settings, addToast: AddToast) {
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [unfollowProgress, setUnfollowProgress] = useState<UnfollowProgress | null>(null);
  const [followProgress, setFollowProgress] = useState<FollowProgress | null>(null);
  const ctrlRef = useRef<AbortController | null>(null);
  const scanRunningRef = useRef(false);
  const actionRunningRef = useRef(false);
  const resumeFollowersRef = useRef<ResumeState | null>(null);
  const resumeFollowingRef = useRef<ResumeState | null>(null);
  const [canResume, setCanResume] = useState(false);
  const batchPausedRef = useRef(false);
  const batchCancelRef = useRef(false);
  const [batchPaused, setBatchPaused] = useState(false);

  const pauseBatch = useCallback(() => {
    if (!actionRunningRef.current) return;
    batchPausedRef.current = true;
    setBatchPaused(true);
  }, []);

  const resumeBatch = useCallback(() => {
    if (!actionRunningRef.current) return;
    batchPausedRef.current = false;
    setBatchPaused(false);
  }, []);

  const cancelBatch = useCallback(() => {
    if (!actionRunningRef.current) return;
    batchCancelRef.current = true;
    batchPausedRef.current = false;
    setBatchPaused(false);
  }, []);

  const runScanInternal = useCallback(
    async (resume: boolean): Promise<ScanData | null> => {
      const userId = getUserId();
      if (!userId) {
        addToast('Not logged in. Log into Instagram and re-run the script.', 'error');
        return null;
      }

      if (scanRunningRef.current) return null;
      scanRunningRef.current = true;

      const ctrl = new AbortController();
      ctrlRef.current = ctrl;
      setScanning(true);

      if (!resume) {
        resumeFollowersRef.current = null;
        resumeFollowingRef.current = null;
      }
      setCanResume(false);

      try {
        let followersCount = resume ? (resumeFollowersRef.current?.users.length ?? 0) : 0;
        const followersStartedCompleted =
          resume && resumeFollowersRef.current?.cursor === undefined && followersCount > 0;

        const followers = followersStartedCompleted
          ? (resumeFollowersRef.current?.users ?? [])
          : await fetchAllFollowers(
              userId,
              settings,
              ev => {
                followersCount = ev.loaded;
                setProgress({
                  phase: 'followers',
                  followersLoaded: ev.loaded,
                  followingLoaded: 0,
                  cooldownSecs: ev.cooldownSecs,
                  is429: ev.is429,
                  reqNum: ev.reqNum,
                });
              },
              ctrl.signal,
              state => {
                resumeFollowersRef.current = state;
              },
              resume ? (resumeFollowersRef.current ?? undefined) : undefined
            );

        if (ctrl.signal.aborted) {
          setCanResume(true);
          return null;
        }

        resumeFollowersRef.current = { users: followers, cursor: undefined, reqCount: 0 };

        const following = await fetchAllFollowing(
          userId,
          settings,
          ev => {
            setProgress({
              phase: 'following',
              followersLoaded: followersCount,
              followingLoaded: ev.loaded,
              cooldownSecs: ev.cooldownSecs,
              is429: ev.is429,
              reqNum: ev.reqNum,
            });
          },
          ctrl.signal,
          state => {
            resumeFollowingRef.current = state;
          },
          resume ? (resumeFollowingRef.current ?? undefined) : undefined
        );

        if (ctrl.signal.aborted) {
          setCanResume(true);
          return null;
        }

        const result: ScanData = {
          followers,
          following,
          scannedAt: new Date().toISOString(),
        };

        resumeFollowersRef.current = null;
        resumeFollowingRef.current = null;
        setCanResume(false);

        addToast(
          `Scan completed: ${followers.length} followers, ${following.length} following`,
          'success',
          4000
        );
        return result;
      } catch (err) {
        if (!ctrl.signal.aborted) {
          const msg = err instanceof Error ? err.message : 'Scan failed';
          addToast(msg, 'error', 5000);
          setCanResume(true);
        }
        return null;
      } finally {
        setScanning(false);
        setProgress(null);
        scanRunningRef.current = false;
      }
    },
    [settings, addToast]
  );

  const startScan = useCallback(() => runScanInternal(false), [runScanInternal]);
  const resumeScan = useCallback(() => runScanInternal(true), [runScanInternal]);

  const cancelScan = useCallback(() => {
    ctrlRef.current?.abort();
  }, []);

  const runUnfollow = useCallback(
    async (targets: IGUser[], onComplete: (unfollowedIds: string[]) => void) => {
      if (actionRunningRef.current) {
        addToast('Another bulk action is already running.', 'error', 3000);
        return;
      }
      const csrfToken = getCsrfToken();
      if (!csrfToken) {
        addToast('No CSRF token found. Try reloading Instagram.', 'error', 5000);
        return;
      }
      actionRunningRef.current = true;
      batchCancelRef.current = false;
      batchPausedRef.current = false;
      setBatchPaused(false);
      const unfollowed: string[] = [];
      try {
        await runBatchAction({
          targets,
          getTargetId: u => u.pk,
          getTargetLabel: u => u.username,
          action: unfollowUser,
          csrfToken,
          delayMs: settings.unfollowDelay,
          cooldownSecs: settings.unfollowCooldown,
          batchSize: UNFOLLOW_BATCH_SIZE,
          actionLabel: 'Unfollowed',
          gerundLabel: 'Unfollowing',
          onProgress: setUnfollowProgress,
          onSuccess: u => unfollowed.push(u.pk),
          addToast,
          control: { pausedRef: batchPausedRef, cancelRef: batchCancelRef },
        });
      } finally {
        setUnfollowProgress(null);
        actionRunningRef.current = false;
        batchCancelRef.current = false;
        batchPausedRef.current = false;
        setBatchPaused(false);
      }
      onComplete(unfollowed);
    },
    [settings.unfollowDelay, settings.unfollowCooldown, addToast]
  );

  const runFollow = useCallback(
    async (targets: IGUser[], onComplete: (followed: IGUser[]) => void) => {
      if (actionRunningRef.current) {
        addToast('Another bulk action is already running.', 'error', 3000);
        return;
      }
      const csrfToken = getCsrfToken();
      if (!csrfToken) {
        addToast('No CSRF token found. Try reloading Instagram.', 'error', 5000);
        return;
      }
      actionRunningRef.current = true;
      batchCancelRef.current = false;
      batchPausedRef.current = false;
      setBatchPaused(false);
      const followed: IGUser[] = [];
      try {
        await runBatchAction({
          targets,
          getTargetId: u => u.pk,
          getTargetLabel: u => u.username,
          action: followUser,
          csrfToken,
          delayMs: FOLLOW_DELAY_MS,
          cooldownSecs: FOLLOW_COOLDOWN_SECS,
          batchSize: FOLLOW_BATCH_SIZE,
          actionLabel: 'Followed',
          gerundLabel: 'Following',
          onProgress: setFollowProgress,
          onSuccess: u => followed.push(u),
          addToast,
          control: { pausedRef: batchPausedRef, cancelRef: batchCancelRef },
        });
      } finally {
        setFollowProgress(null);
        actionRunningRef.current = false;
        batchCancelRef.current = false;
        batchPausedRef.current = false;
        setBatchPaused(false);
      }
      onComplete(followed);
    },
    [addToast]
  );

  return {
    scanning,
    progress,
    unfollowProgress,
    followProgress,
    startScan,
    resumeScan,
    canResume,
    cancelScan,
    runUnfollow,
    runFollow,
    batchPaused,
    pauseBatch,
    resumeBatch,
    cancelBatch,
  };
}
