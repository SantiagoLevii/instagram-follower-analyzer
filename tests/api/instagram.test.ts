import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  InstagramApiError,
  getCookie,
  getUserId,
  getCsrfToken,
  fetchAllFollowers,
  followUser,
  unfollowUser,
} from '../../src/api/instagram';
import { DEFAULT_SETTINGS } from '../../src/types';

describe('InstagramApiError', () => {
  it('preserves status and defaults message', () => {
    const e = new InstagramApiError(429);
    expect(e.status).toBe(429);
    expect(e.name).toBe('InstagramApiError');
    expect(e.message).toContain('429');
    expect(e instanceof Error).toBe(true);
  });

  it('allows custom message', () => {
    expect(new InstagramApiError(401, 'nope').message).toBe('nope');
  });
});

describe('cookie helpers', () => {
  beforeEach(() => {
    document.cookie = 'ds_user_id=12345; path=/';
    document.cookie = 'csrftoken=abc123; path=/';
  });

  afterEach(() => {
    document.cookie = 'ds_user_id=; Max-Age=0; path=/';
    document.cookie = 'csrftoken=; Max-Age=0; path=/';
  });

  it('getCookie returns value', () => {
    expect(getCookie('ds_user_id')).toBe('12345');
  });

  it('getCookie returns null when missing', () => {
    expect(getCookie('nonexistent')).toBeNull();
  });

  it('getUserId reads ds_user_id', () => {
    expect(getUserId()).toBe('12345');
  });

  it('getCsrfToken reads csrftoken', () => {
    expect(getCsrfToken()).toBe('abc123');
  });
});

describe('friendship writes', () => {
  afterEach(() => vi.restoreAllMocks());

  it('followUser POSTs to create endpoint', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 200 }));
    await followUser('42', 'token');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/friendships\/create\/42\/$/),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('unfollowUser POSTs to destroy endpoint', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 200 }));
    await unfollowUser('42', 'token');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/friendships\/destroy\/42\/$/),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('throws InstagramApiError on 429', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 429 }));
    await expect(followUser('1', 't')).rejects.toBeInstanceOf(InstagramApiError);
  });

  it('throws InstagramApiError on 401', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 401 }));
    try {
      await followUser('1', 't');
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(InstagramApiError);
      expect((e as InstagramApiError).status).toBe(401);
    }
  });
});

describe('fetchAllFollowers', () => {
  afterEach(() => vi.restoreAllMocks());

  it('paginates until next_max_id is absent', async () => {
    const page1 = {
      users: [{ pk: '1', username: 'a', full_name: 'A', profile_pic_url: '', is_verified: false }],
      next_max_id: 'cursor1',
    };
    const page2 = {
      users: [{ pk: '2', username: 'b', full_name: 'B', profile_pic_url: '', is_verified: false }],
    };
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(page1), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(page2), { status: 200 }));

    const ctrl = new AbortController();
    const fastSettings = { ...DEFAULT_SETTINGS, requestDelay: 0 };
    const progressEvents: number[] = [];
    const users = await fetchAllFollowers(
      'u1',
      fastSettings,
      ev => progressEvents.push(ev.loaded),
      ctrl.signal
    );
    expect(users).toHaveLength(2);
    expect(progressEvents.at(-1)).toBe(2);
  });

  it('respects abort signal', async () => {
    vi.spyOn(global, 'fetch').mockImplementation(async (_url, init) => {
      const signal = (init as RequestInit)?.signal;
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      return new Response(JSON.stringify({ users: [], next_max_id: 'c' }), { status: 200 });
    });
    const ctrl = new AbortController();
    ctrl.abort();
    const users = await fetchAllFollowers('u1', DEFAULT_SETTINGS, () => {}, ctrl.signal);
    expect(users).toEqual([]);
  });

  it('wraps 401 as a friendly Error', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 401 }));
    const ctrl = new AbortController();
    await expect(fetchAllFollowers('u1', DEFAULT_SETTINGS, () => {}, ctrl.signal)).rejects.toThrow(
      /session expired/i
    );
  });
});
