import { describe, it, expect } from 'vitest';
import { validateSnapshotArray, validateUsernameArray } from '../../src/utils/export';

describe('validateSnapshotArray', () => {
  const valid = {
    id: 's1',
    name: 'n',
    date: 'd',
    followers: ['a'],
    following: ['b'],
    followerCount: 1,
    followingCount: 1,
  };

  it('accepts a valid array', () => {
    expect(validateSnapshotArray([valid])).toEqual([valid]);
  });

  it('rejects non-array input', () => {
    expect(validateSnapshotArray({})).toBeNull();
    expect(validateSnapshotArray('x')).toBeNull();
    expect(validateSnapshotArray(null)).toBeNull();
  });

  it('rejects when one entry has wrong types', () => {
    expect(validateSnapshotArray([valid, { ...valid, followerCount: '1' }])).toBeNull();
  });

  it('rejects when entry is missing a field', () => {
    const { id: _id, ...noId } = valid;
    void _id;
    expect(validateSnapshotArray([noId])).toBeNull();
  });

  it('rejects when nested arrays contain non-strings', () => {
    expect(validateSnapshotArray([{ ...valid, followers: [1] }])).toBeNull();
  });

  it('accepts empty array', () => {
    expect(validateSnapshotArray([])).toEqual([]);
  });
});

describe('validateUsernameArray', () => {
  it('accepts array of strings', () => {
    expect(validateUsernameArray(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('rejects array with non-strings', () => {
    expect(validateUsernameArray(['a', 1])).toBeNull();
  });

  it('rejects non-array input', () => {
    expect(validateUsernameArray({})).toBeNull();
  });

  it('accepts empty array', () => {
    expect(validateUsernameArray([])).toEqual([]);
  });
});
