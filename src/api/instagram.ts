import type { IGUser, Settings } from '../types';
import { SCAN_BACKOFF_START_MS, BACKOFF_MAX_MS, SCAN_JITTER_MS, SCAN_BATCH_SIZE } from '../types';

const APP_ID = '936619743392459';
const BASE_URL = 'https://www.instagram.com/api/v1/friendships';
const PAGE_SIZE = 50;

const BASE_HEADERS: Record<string, string> = {
  'X-IG-App-ID': APP_ID,
};

export class InstagramApiError extends Error {
  readonly status: number;
  constructor(status: number, message?: string) {
    super(message ?? `Instagram API error (HTTP ${status})`);
    this.name = 'InstagramApiError';
    this.status = status;
  }
}

export function getCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function getUserId(): string | null {
  return getCookie('ds_user_id');
}

export function getCsrfToken(): string | null {
  return getCookie('csrftoken');
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

export interface ScanProgressEvent {
  loaded: number;
  reqNum: number;
  cooldownSecs?: number;
  is429?: boolean;
}

type ProgressCb = (ev: ScanProgressEvent) => void;

interface IGPageResponse {
  users: IGUser[];
  next_max_id?: string;
}

async function fetchPage(url: string, signal: AbortSignal): Promise<IGPageResponse> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: BASE_HEADERS,
    method: 'GET',
    signal,
  });

  if (!res.ok) throw new InstagramApiError(res.status);
  return res.json() as Promise<IGPageResponse>;
}

export interface ResumeState {
  users: IGUser[];
  cursor?: string;
  reqCount: number;
}

async function fetchAll(
  userId: string,
  endpoint: 'followers' | 'following',
  settings: Settings,
  onProgress: ProgressCb,
  signal: AbortSignal,
  onResumeState?: (state: ResumeState) => void,
  initial?: ResumeState
): Promise<IGUser[]> {
  const users: IGUser[] = initial?.users ? [...initial.users] : [];
  let cursor: string | undefined = initial?.cursor;
  let reqCount = initial?.reqCount ?? 0;
  let backoffMs = SCAN_BACKOFF_START_MS;

  while (!signal.aborted) {
    const url =
      `${BASE_URL}/${userId}/${endpoint}/?count=${PAGE_SIZE}` + (cursor ? `&max_id=${cursor}` : '');

    try {
      const data = await fetchPage(url, signal);
      users.push(...data.users);
      reqCount++;
      cursor = data.next_max_id;
      onProgress({ loaded: users.length, reqNum: reqCount });
      onResumeState?.({ users: [...users], cursor, reqCount });

      if (!cursor) break;

      if (reqCount % SCAN_BATCH_SIZE === 0) {
        const secs = settings.scanCooldown;
        for (let s = secs; s > 0 && !signal.aborted; s--) {
          onProgress({ loaded: users.length, reqNum: reqCount, cooldownSecs: s, is429: false });
          await sleep(1000);
        }
        onProgress({ loaded: users.length, reqNum: reqCount });
      } else {
        const jitter = Math.random() * SCAN_JITTER_MS;
        await sleep(settings.requestDelay + jitter);
      }

      backoffMs = SCAN_BACKOFF_START_MS;
    } catch (err: unknown) {
      if (signal.aborted) break;
      if (err instanceof InstagramApiError) {
        if (err.status === 429) {
          const waitSecs = Math.ceil(backoffMs / 1000);
          for (let s = waitSecs; s > 0 && !signal.aborted; s--) {
            onProgress({ loaded: users.length, reqNum: reqCount, cooldownSecs: s, is429: true });
            await sleep(1000);
          }
          backoffMs = Math.min(backoffMs * 2, BACKOFF_MAX_MS);
          continue;
        }
        if (err.status === 401) {
          throw new Error('Session expired. Reload Instagram and try again.', { cause: err });
        }
      }
      throw err;
    }
  }

  return users;
}

export function fetchAllFollowers(
  userId: string,
  settings: Settings,
  onProgress: ProgressCb,
  signal: AbortSignal,
  onResumeState?: (state: ResumeState) => void,
  initial?: ResumeState
): Promise<IGUser[]> {
  return fetchAll(userId, 'followers', settings, onProgress, signal, onResumeState, initial);
}

export function fetchAllFollowing(
  userId: string,
  settings: Settings,
  onProgress: ProgressCb,
  signal: AbortSignal,
  onResumeState?: (state: ResumeState) => void,
  initial?: ResumeState
): Promise<IGUser[]> {
  return fetchAll(userId, 'following', settings, onProgress, signal, onResumeState, initial);
}

async function friendshipWrite(
  action: 'create' | 'destroy',
  targetUserId: string,
  csrfToken: string
): Promise<void> {
  const res = await fetch(`${BASE_URL}/${action}/${targetUserId}/`, {
    credentials: 'include',
    headers: { ...BASE_HEADERS, 'x-csrftoken': csrfToken },
    method: 'POST',
  });
  if (!res.ok) throw new InstagramApiError(res.status);
}

export function followUser(targetUserId: string, csrfToken: string): Promise<void> {
  return friendshipWrite('create', targetUserId, csrfToken);
}

export function unfollowUser(targetUserId: string, csrfToken: string): Promise<void> {
  return friendshipWrite('destroy', targetUserId, csrfToken);
}
