import { describe, it, expect, beforeEach } from 'vitest';
import { storageGet, storageSet, storageRemove, storageClear } from '../../src/utils/storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns fallback when key missing', () => {
    expect(storageGet('missing', 'fallback')).toBe('fallback');
  });

  it('round-trips an object', () => {
    storageSet('settings', { theme: 'dark', count: 3 });
    expect(storageGet('settings', null)).toEqual({ theme: 'dark', count: 3 });
  });

  it('prefixes keys with ifa_', () => {
    storageSet('k', 1);
    expect(localStorage.getItem('ifa_k')).toBe('1');
  });

  it('removes a prefixed key', () => {
    storageSet('k', 1);
    storageRemove('k');
    expect(localStorage.getItem('ifa_k')).toBeNull();
  });

  it('clear removes only prefixed keys', () => {
    storageSet('a', 1);
    localStorage.setItem('other', 'keep');
    storageClear();
    expect(localStorage.getItem('ifa_a')).toBeNull();
    expect(localStorage.getItem('other')).toBe('keep');
  });

  it('returns fallback on corrupted JSON', () => {
    localStorage.setItem('ifa_bad', 'not-json');
    expect(storageGet('bad', 'fallback')).toBe('fallback');
  });
});
