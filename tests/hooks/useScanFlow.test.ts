import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/preact';
import { useScanFlow } from '../../src/hooks/useScanFlow';
import { DEFAULT_SETTINGS } from '../../src/types';
import type { Snapshot } from '../../src/types';

const toast = vi.fn(() => 't1');
const confirm = vi.fn();
const save = vi.fn();

function makePageResponse(users: Array<Partial<{ pk: string; username: string }>>, next?: string) {
  return new Response(
    JSON.stringify({
      users: users.map((u, i) => ({
        pk: u.pk ?? String(i),
        username: u.username ?? `user${i}`,
        full_name: '',
        profile_pic_url: '',
        is_verified: false,
      })),
      next_max_id: next,
    }),
    { status: 200 }
  );
}

describe('useScanFlow', () => {
  beforeEach(() => {
    toast.mockClear();
    confirm.mockClear();
    save.mockClear();
    document.cookie = 'ds_user_id=42; path=/';
    document.cookie = 'csrftoken=xyz; path=/';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie = 'ds_user_id=; Max-Age=0; path=/';
    document.cookie = 'csrftoken=; Max-Age=0; path=/';
  });

  it('computes tabCounts and tabUsers after scan', async () => {
    const page1 = makePageResponse([
      { pk: '1', username: 'a' },
      { pk: '2', username: 'b' },
    ]);
    const page2 = makePageResponse([
      { pk: '2', username: 'b' },
      { pk: '3', username: 'c' },
    ]);

    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(page1.clone())
      .mockResolvedValueOnce(page2.clone());

    const { result } = renderHook(() =>
      useScanFlow({
        settings: { ...DEFAULT_SETTINGS, requestDelay: 0 },
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: false,
      })
    );

    await act(async () => {
      await result.current.handleScan();
    });

    await waitFor(() => expect(result.current.scanData).not.toBeNull());

    expect(result.current.scanData?.followers).toHaveLength(2);
    expect(result.current.scanData?.following).toHaveLength(2);
    expect(result.current.computed?.mutuals.map(u => u.username)).toEqual(['b']);
    expect(result.current.computed?.notFollowingBack.map(u => u.username)).toEqual(['c']);
    expect(result.current.computed?.notFollowedBack.map(u => u.username)).toEqual(['a']);

    expect(result.current.tabCounts).toMatchObject({
      followers: 2,
      following: 2,
      mutuals: 1,
      'not-following-back': 1,
      'not-followed-back': 1,
    });
  });

  it('auto-saves snapshot when enabled', async () => {
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(makePageResponse([{ pk: '1' }]))
      .mockResolvedValueOnce(makePageResponse([{ pk: '2' }]));

    const { result } = renderHook(() =>
      useScanFlow({
        settings: { ...DEFAULT_SETTINGS, requestDelay: 0 },
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: true,
      })
    );

    await act(async () => {
      await result.current.handleScan();
    });

    await waitFor(() => expect(save).toHaveBeenCalled());
    const snap = save.mock.calls[0][0] as Snapshot;
    expect(snap.followerCount).toBe(1);
    expect(snap.followingCount).toBe(1);
  });

  it('does not auto-save when disabled', async () => {
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(makePageResponse([{ pk: '1' }]))
      .mockResolvedValueOnce(makePageResponse([{ pk: '1' }]));

    const { result } = renderHook(() =>
      useScanFlow({
        settings: { ...DEFAULT_SETTINGS, requestDelay: 0 },
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: false,
      })
    );

    await act(async () => {
      await result.current.handleScan();
    });

    await waitFor(() => expect(result.current.scanData).not.toBeNull());
    expect(save).not.toHaveBeenCalled();
  });

  it('tabUsers returns correct set per activeTab', async () => {
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(makePageResponse([{ pk: '1', username: 'a' }]))
      .mockResolvedValueOnce(makePageResponse([{ pk: '2', username: 'b' }]));

    const { result } = renderHook(() =>
      useScanFlow({
        settings: { ...DEFAULT_SETTINGS, requestDelay: 0 },
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: false,
      })
    );

    await act(async () => {
      await result.current.handleScan();
    });

    await waitFor(() => expect(result.current.scanData).not.toBeNull());

    act(() => result.current.setActiveTab('followers'));
    expect(result.current.tabUsers.map(u => u.username)).toEqual(['a']);

    act(() => result.current.setActiveTab('following'));
    expect(result.current.tabUsers.map(u => u.username)).toEqual(['b']);
  });

  it('handleFollowSelected requests confirm with primary variant', async () => {
    const { result } = renderHook(() =>
      useScanFlow({
        settings: DEFAULT_SETTINGS,
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: false,
      })
    );

    act(() => {
      result.current.handleFollowSelected([
        { pk: '1', username: 'u1', full_name: '', profile_pic_url: '', is_verified: false },
      ]);
    });

    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ variant: 'primary' }));
  });

  it('handleUnfollowSelected requests confirm with danger variant', async () => {
    const { result } = renderHook(() =>
      useScanFlow({
        settings: DEFAULT_SETTINGS,
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: false,
      })
    );

    act(() => {
      result.current.handleUnfollowSelected([
        { pk: '1', username: 'u1', full_name: '', profile_pic_url: '', is_verified: false },
      ]);
    });

    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ variant: 'danger' }));
  });

  it('resetScan clears scanData', async () => {
    vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(makePageResponse([{ pk: '1' }]))
      .mockResolvedValueOnce(makePageResponse([{ pk: '1' }]));

    const { result } = renderHook(() =>
      useScanFlow({
        settings: { ...DEFAULT_SETTINGS, requestDelay: 0 },
        addToast: toast,
        requestConfirm: confirm,
        saveSnapshot: save,
        autoSaveSnapshot: false,
      })
    );

    await act(async () => {
      await result.current.handleScan();
    });
    await waitFor(() => expect(result.current.scanData).not.toBeNull());

    act(() => result.current.resetScan());
    expect(result.current.scanData).toBeNull();
  });
});
