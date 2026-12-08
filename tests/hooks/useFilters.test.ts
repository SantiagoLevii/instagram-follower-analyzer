import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/preact';
import { useFilters } from '../../src/hooks/useFilters';
import type { IGUser } from '../../src/types';

const u = (username: string, full_name = ''): IGUser => ({
  pk: username,
  username,
  full_name,
  profile_pic_url: '',
  is_verified: false,
});

describe('useFilters', () => {
  it('returns all users sorted ascending by default', () => {
    const users = [u('charlie'), u('alice'), u('bob')];
    const { result } = renderHook(() => useFilters(users));
    expect(result.current.filtered.map(x => x.username)).toEqual(['alice', 'bob', 'charlie']);
  });

  it('respects descending sort', () => {
    const users = [u('alice'), u('bob')];
    const { result } = renderHook(() => useFilters(users));
    act(() => result.current.setSort('desc'));
    expect(result.current.filtered.map(x => x.username)).toEqual(['bob', 'alice']);
  });

  it('filters by username substring, case-insensitive', () => {
    const users = [u('AliceX'), u('bob'), u('carol')];
    const { result } = renderHook(() => useFilters(users));
    act(() => result.current.setSearch('alice'));
    expect(result.current.filtered.map(x => x.username)).toEqual(['AliceX']);
  });

  it('filters by full_name too', () => {
    const users = [u('a', 'Alice Smith'), u('b', 'Bob')];
    const { result } = renderHook(() => useFilters(users));
    act(() => result.current.setSearch('smith'));
    expect(result.current.filtered).toHaveLength(1);
  });

  it('empty search returns all', () => {
    const users = [u('a'), u('b')];
    const { result } = renderHook(() => useFilters(users));
    expect(result.current.filtered).toHaveLength(2);
  });
});
