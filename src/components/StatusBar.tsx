import { useState, useEffect, useRef } from 'preact/hooks';
import type { ScanProgress, UnfollowProgress, FollowProgress } from '../types';
import { SCAN_BATCH_SIZE, UNFOLLOW_BATCH_SIZE, FOLLOW_BATCH_SIZE } from '../types';

interface Props {
  scanning: boolean;
  progress: ScanProgress | null;
  unfollowProgress: UnfollowProgress | null;
  followProgress: FollowProgress | null;
  batchPaused: boolean;
  onPauseBatch: () => void;
  onResumeBatch: () => void;
  onCancelBatch: () => void;
}

export function StatusBar({
  scanning,
  progress,
  unfollowProgress,
  followProgress,
  batchPaused,
  onPauseBatch,
  onResumeBatch,
  onCancelBatch,
}: Props) {
  const [scanDone, setScanDone] = useState(false);
  const [maxCooldown, setMaxCooldown] = useState(0);
  const wasActiveRef = useRef(false);
  const prevCooldownRef = useRef<number | undefined>(undefined);

  const isActive = scanning || !!progress || !!unfollowProgress || !!followProgress;

  useEffect(() => {
    if (!isActive && wasActiveRef.current) {
      setScanDone(true);
      const t = setTimeout(() => setScanDone(false), 3000);
      wasActiveRef.current = false;
      return () => clearTimeout(t);
    }
    if (isActive) {
      wasActiveRef.current = true;
      setScanDone(false);
    }
    return undefined;
  }, [isActive]);

  const activeCooldown =
    progress?.cooldownSecs ?? unfollowProgress?.cooldownSecs ?? followProgress?.cooldownSecs;

  useEffect(() => {
    if (activeCooldown !== undefined && prevCooldownRef.current === undefined) {
      setMaxCooldown(activeCooldown);
    }
    prevCooldownRef.current = activeCooldown;
  }, [activeCooldown]);

  if (!isActive && !scanDone) return null;

  let text = '';
  let cooldownPct: number | null = null;

  const cooldownHint = (done: number, batchSize: number) => {
    const next = batchSize - (done % batchSize);
    return next <= 3 && next > 0 ? ` (cooldown in ${next})` : '';
  };

  if (followProgress) {
    if (followProgress.cooldownSecs !== undefined) {
      text = `Cooldown: ${followProgress.cooldownSecs}s remaining`;
      cooldownPct = maxCooldown > 0 ? followProgress.cooldownSecs / maxCooldown : 1;
    } else {
      const hint = cooldownHint(followProgress.done, FOLLOW_BATCH_SIZE);
      text = `Following ${followProgress.done}/${followProgress.total}...${hint}`;
    }
  } else if (unfollowProgress) {
    if (unfollowProgress.cooldownSecs !== undefined) {
      text = `Cooldown: ${unfollowProgress.cooldownSecs}s remaining`;
      cooldownPct = maxCooldown > 0 ? unfollowProgress.cooldownSecs / maxCooldown : 1;
    } else {
      const hint = cooldownHint(unfollowProgress.done, UNFOLLOW_BATCH_SIZE);
      text = `Unfollowing ${unfollowProgress.done}/${unfollowProgress.total}...${hint}`;
    }
  } else if (progress) {
    if (progress.cooldownSecs !== undefined) {
      const label = progress.is429 ? 'Rate limited' : 'Cooldown';
      text = `${label}: ${progress.cooldownSecs}s remaining`;
      cooldownPct = maxCooldown > 0 ? progress.cooldownSecs / maxCooldown : 1;
    } else {
      const phase = progress.phase === 'followers' ? 'followers' : 'following';
      const loaded =
        progress.phase === 'followers' ? progress.followersLoaded : progress.followingLoaded;
      let reqInfo = '';
      if (progress.reqNum !== undefined) {
        const inCycle = progress.reqNum % SCAN_BATCH_SIZE;
        const cooldownIn = inCycle === 0 ? 0 : SCAN_BATCH_SIZE - inCycle;
        if (cooldownIn > 0 && cooldownIn <= 3) {
          reqInfo = ` (req ${progress.reqNum}, cooldown in ${cooldownIn})`;
        } else {
          reqInfo = ` (req ${progress.reqNum})`;
        }
      }
      text = `Scanning ${phase}: ${loaded} loaded${reqInfo}`;
    }
  } else if (scanning) {
    text = 'Starting scan...';
  } else if (scanDone) {
    text = 'Scan complete';
  }

  const batchActive = !!unfollowProgress || !!followProgress;
  const displayText = batchPaused && batchActive ? `PAUSED - ${text}` : text;

  return (
    <div class="ifa-status-bar">
      <div class="ifa-status-bar__row">
        <span class="ifa-status-bar__text">{displayText}</span>
        {batchActive && (
          <div class="ifa-status-bar__controls">
            {batchPaused ? (
              <button class="ifa-chip-btn" onClick={onResumeBatch} title="Resume">
                Resume
              </button>
            ) : (
              <button class="ifa-chip-btn" onClick={onPauseBatch} title="Pause">
                Pause
              </button>
            )}
            <button
              class="ifa-chip-btn ifa-chip-btn--danger"
              onClick={onCancelBatch}
              title="Cancel"
            >
              Stop
            </button>
          </div>
        )}
      </div>
      {cooldownPct !== null && (
        <div class="ifa-status-bar__progress">
          <div
            class="ifa-status-bar__progress-fill"
            style={{ width: `${Math.max(0, cooldownPct * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
