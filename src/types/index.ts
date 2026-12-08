export interface IGUser {
  pk: string;
  username: string;
  full_name: string;
  profile_pic_url: string;
  is_verified: boolean;
}

export interface Snapshot {
  id: string;
  name: string;
  date: string;
  followers: string[];
  following: string[];
  followerCount: number;
  followingCount: number;
}

export interface Settings {
  requestDelay: number;
  scanCooldown: number;
  unfollowDelay: number;
  unfollowCooldown: number;
  autoSaveSnapshot: boolean;
  theme: 'dark' | 'light';
}

export interface ScanProgress {
  phase: 'followers' | 'following';
  followersLoaded: number;
  followingLoaded: number;
  reqNum?: number;
  cooldownSecs?: number;
  is429?: boolean;
}

export interface BatchProgress {
  done: number;
  total: number;
  cooldownSecs?: number;
}

export type UnfollowProgress = BatchProgress;
export type FollowProgress = BatchProgress;

export interface ScanData {
  followers: IGUser[];
  following: IGUser[];
  scannedAt: string;
}

export interface DiffResult {
  newFollowers: string[];
  lostFollowers: string[];
  newFollowing: string[];
  lostFollowing: string[];
}

export type ToastType = 'info' | 'success' | 'error' | 'cooldown';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export interface ConfirmOptions {
  message: string;
  detail?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
}

export type TabId =
  'not-following-back' | 'not-followed-back' | 'mutuals' | 'followers' | 'following';
export type View = 'scan' | 'results' | 'snapshots' | 'settings';

export const DEFAULT_SETTINGS: Settings = {
  requestDelay: 1000,
  scanCooldown: 10,
  unfollowDelay: 3000,
  unfollowCooldown: 15,
  autoSaveSnapshot: false,
  theme: 'light',
};

export const MIN_SETTINGS = {
  requestDelay: 800,
  scanCooldown: 10,
  unfollowDelay: 3000,
  unfollowCooldown: 15,
};

export const FOLLOW_DELAY_MS = 10_000;
export const FOLLOW_COOLDOWN_SECS = 120;
export const UNFOLLOW_BACKOFF_START_MS = 120_000;
export const BACKOFF_MAX_MS = 900_000;
export const SCAN_BACKOFF_START_MS = 60_000;
export const SCAN_JITTER_MS = 700;
export const SCAN_BATCH_SIZE = 10;
export const UNFOLLOW_BATCH_SIZE = 10;
export const FOLLOW_BATCH_SIZE = 10;
