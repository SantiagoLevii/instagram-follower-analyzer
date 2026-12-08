import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/preact';
import { useInstagramAPI } from '../../src/hooks/useInstagramAPI';
import { DEFAULT_SETTINGS } from '../../src/types';
import type { IGUser } from '../../src/types';

const toast = vi.fn(() => 't1');

function mkUser(pk: string, username = `u${pk}`): IGUser {
  return { pk, username, full_name: '', profile_pic_url: '', is_verified: false };
}

function response(body: unknown, status = 200): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
}

describe('useInstagramAPI runUnfollow', () => {
  beforeEach(() => {
    toast.mockClear();
    document.cookie = 'ds_user_id=42; path=/';
    document.cookie = 'csrftoken=xyz; path=/';
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.cookie = 'ds_user_id=; Max-Age=0; path=/';
    document.cookie = 'csrftoken=; Max-Age=0; path=/';
  });

  it('runs batch and reports progress', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(response(''));

    const settings = { ...DEFAULT_SETTINGS, unfollowDelay: 0, unfollowCooldown: 0 };
    const { result } = renderHook(() => useInstagramAPI(settings, toast));

    const onComplete = vi.fn();
    await act(async () => {
      const p = result.current.runUnfollow([mkUser('1'), mkUser('2')], onComplete);
      await vi.runAllTimersAsync();
      await p;
    });

    expect(onComplete).toHaveBeenCalledWith(['1', '2']);
  });

  it('aborts on 401 without calling onComplete with partial', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(response('', 401));

    const settings = { ...DEFAULT_SETTINGS, unfollowDelay: 0, unfollowCooldown: 0 };
    const { result } = renderHook(() => useInstagramAPI(settings, toast));

    const onComplete = vi.fn();
    await act(async () => {
      const p = result.current.runUnfollow([mkUser('1')], onComplete);
      await vi.runAllTimersAsync();
      await p;
    });

    expect(onComplete).toHaveBeenCalledWith([]);
    expect(toast).toHaveBeenCalledWith(
      expect.stringMatching(/session expired/i),
      'error',
      expect.any(Number)
    );
  });

  it('cancelBatch stops the loop mid-batch', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(response(''));

    const settings = { ...DEFAULT_SETTINGS, unfollowDelay: 1000, unfollowCooldown: 0 };
    const { result } = renderHook(() => useInstagramAPI(settings, toast));

    const onComplete = vi.fn();
    const targets = [mkUser('1'), mkUser('2'), mkUser('3'), mkUser('4'), mkUser('5')];

    await act(async () => {
      const p = result.current.runUnfollow(targets, onComplete);
      await vi.advanceTimersByTimeAsync(10);
      result.current.cancelBatch();
      await vi.runAllTimersAsync();
      await p;
    });

    expect(onComplete).toHaveBeenCalled();
    const completed = onComplete.mock.calls[0][0] as string[];
    expect(completed.length).toBeLessThan(targets.length);
    expect(fetchSpy).toHaveBeenCalledTimes(completed.length);
  });

  it('pauseBatch holds the loop, resumeBatch continues', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(response(''));

    const settings = { ...DEFAULT_SETTINGS, unfollowDelay: 500, unfollowCooldown: 0 };
    const { result } = renderHook(() => useInstagramAPI(settings, toast));

    const onComplete = vi.fn();
    const targets = [mkUser('1'), mkUser('2'), mkUser('3')];

    await act(async () => {
      const p = result.current.runUnfollow(targets, onComplete);
      await vi.advanceTimersByTimeAsync(10);
      result.current.pauseBatch();
      await vi.advanceTimersByTimeAsync(2000);
      result.current.resumeBatch();
      await vi.runAllTimersAsync();
      await p;
    });

    expect(onComplete).toHaveBeenCalled();
    expect(result.current.batchPaused).toBe(false);
  });

  it('short-circuits if actionRunning concurrent call', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(response(''));

    const settings = { ...DEFAULT_SETTINGS, unfollowDelay: 100, unfollowCooldown: 0 };
    const { result } = renderHook(() => useInstagramAPI(settings, toast));

    const onComplete1 = vi.fn();
    const onComplete2 = vi.fn();

    await act(async () => {
      const p1 = result.current.runUnfollow([mkUser('1'), mkUser('2')], onComplete1);
      const p2 = result.current.runUnfollow([mkUser('3')], onComplete2);
      await vi.runAllTimersAsync();
      await p1;
      await p2;
    });

    expect(onComplete1).toHaveBeenCalled();
    expect(onComplete2).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(
      expect.stringMatching(/already running/i),
      'error',
      expect.any(Number)
    );
  });
});

describe('useInstagramAPI resume scan', () => {
  beforeEach(() => {
    toast.mockClear();
    document.cookie = 'ds_user_id=42; path=/';
    document.cookie = 'csrftoken=xyz; path=/';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie = 'ds_user_id=; Max-Age=0; path=/';
    document.cookie = 'csrftoken=; Max-Age=0; path=/';
  });

  it('startScan completes end-to-end with no resume state leftover', async () => {
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        response({
          users: [
            { pk: '1', username: 'a', full_name: '', profile_pic_url: '', is_verified: false },
          ],
        })
      )
      .mockResolvedValueOnce(
        response({
          users: [
            { pk: '2', username: 'b', full_name: '', profile_pic_url: '', is_verified: false },
          ],
        })
      );

    const { result } = renderHook(() =>
      useInstagramAPI({ ...DEFAULT_SETTINGS, requestDelay: 0 }, toast)
    );

    await act(async () => {
      await result.current.startScan();
    });

    expect(result.current.canResume).toBe(false);
  });

  it('canResume flips true on cancel with partial scan', async () => {
    const abortError = new DOMException('aborted', 'AbortError');
    vi.spyOn(global, 'fetch').mockImplementation(async (_url, init) => {
      const signal = (init as RequestInit)?.signal;
      await new Promise(r => setTimeout(r, 50));
      if (signal?.aborted) throw abortError;
      return response({
        users: [{ pk: '1', username: 'a', full_name: '', profile_pic_url: '', is_verified: false }],
        next_max_id: 'cursor',
      });
    });

    const { result } = renderHook(() =>
      useInstagramAPI({ ...DEFAULT_SETTINGS, requestDelay: 0 }, toast)
    );

    await act(async () => {
      const p = result.current.startScan();
      setTimeout(() => result.current.cancelScan(), 10);
      await p;
    });

    expect(result.current.canResume).toBe(true);
  });
});
