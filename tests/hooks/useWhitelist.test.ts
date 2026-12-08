import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/preact';
import { useWhitelist } from '../../src/hooks/useWhitelist';

describe('useWhitelist', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts empty when no stored data', () => {
    const { result } = renderHook(() => useWhitelist());
    expect(result.current.whitelist.size).toBe(0);
  });

  it('hydrates from localStorage', () => {
    localStorage.setItem('ifa_whitelist', JSON.stringify(['alice', 'bob']));
    const { result } = renderHook(() => useWhitelist());
    expect(result.current.whitelist.has('alice')).toBe(true);
    expect(result.current.whitelist.has('bob')).toBe(true);
  });

  it('toggle adds then removes', () => {
    const { result } = renderHook(() => useWhitelist());
    act(() => result.current.toggle('alice'));
    expect(result.current.whitelist.has('alice')).toBe(true);
    act(() => result.current.toggle('alice'));
    expect(result.current.whitelist.has('alice')).toBe(false);
  });

  it('toggle persists to localStorage', () => {
    const { result } = renderHook(() => useWhitelist());
    act(() => result.current.toggle('bob'));
    expect(JSON.parse(localStorage.getItem('ifa_whitelist') ?? '[]')).toEqual(['bob']);
  });

  it('importList replaces entire set', () => {
    const { result } = renderHook(() => useWhitelist());
    act(() => result.current.toggle('a'));
    act(() => result.current.importList(['x', 'y']));
    expect(result.current.whitelist.has('a')).toBe(false);
    expect(result.current.whitelist.has('x')).toBe(true);
  });

  it('clear empties the set', () => {
    const { result } = renderHook(() => useWhitelist());
    act(() => result.current.importList(['a', 'b']));
    act(() => result.current.clear());
    expect(result.current.whitelist.size).toBe(0);
  });
});
