import { describe, it, expect } from 'vitest';
import { diffSnapshots, diffTwoSnapshots } from '../../src/utils/diff';
import type { Snapshot } from '../../src/types';

const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  id: 's1',
  name: 'base',
  date: '2026-01-01T00:00:00Z',
  followers: [],
  following: [],
  followerCount: 0,
  followingCount: 0,
  ...over,
});

describe('diffSnapshots', () => {
  it('reports new and lost followers', () => {
    const base = snap({ followers: ['alice', 'bob'], following: [] });
    const result = diffSnapshots(base, { followers: ['bob', 'carol'], following: [] });
    expect(result.newFollowers).toEqual(['carol']);
    expect(result.lostFollowers).toEqual(['alice']);
  });

  it('reports new and lost following', () => {
    const base = snap({ followers: [], following: ['alice', 'bob'] });
    const result = diffSnapshots(base, { followers: [], following: ['bob', 'carol'] });
    expect(result.newFollowing).toEqual(['carol']);
    expect(result.lostFollowing).toEqual(['alice']);
  });

  it('returns empty when identical', () => {
    const base = snap({ followers: ['a'], following: ['b'] });
    const result = diffSnapshots(base, { followers: ['a'], following: ['b'] });
    expect(result.newFollowers).toEqual([]);
    expect(result.lostFollowers).toEqual([]);
    expect(result.newFollowing).toEqual([]);
    expect(result.lostFollowing).toEqual([]);
  });

  it('handles empty inputs', () => {
    const base = snap();
    const result = diffSnapshots(base, { followers: [], following: [] });
    expect(result).toEqual({
      newFollowers: [],
      lostFollowers: [],
      newFollowing: [],
      lostFollowing: [],
    });
  });
});

describe('diffTwoSnapshots', () => {
  it('compares A to B via diffSnapshots', () => {
    const a = snap({ followers: ['x', 'y'], following: ['p'] });
    const b = snap({ followers: ['y', 'z'], following: ['q'] });
    const r = diffTwoSnapshots(a, b);
    expect(r.newFollowers).toEqual(['z']);
    expect(r.lostFollowers).toEqual(['x']);
    expect(r.newFollowing).toEqual(['q']);
    expect(r.lostFollowing).toEqual(['p']);
  });
});
