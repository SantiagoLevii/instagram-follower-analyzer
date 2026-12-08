import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { exportCSV } from '../../src/utils/export';
import type { IGUser } from '../../src/types';

describe('exportCSV', () => {
  let captured: { content: string; filename: string } | null = null;

  beforeEach(() => {
    captured = null;
    const origCreate = URL.createObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    const origAnchor = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origAnchor(tag) as HTMLAnchorElement;
      if (tag === 'a') {
        el.click = () => {};
      }
      return el;
    });
    vi.stubGlobal(
      'Blob',
      class MockBlob {
        content: string;
        constructor(parts: string[]) {
          this.content = parts.join('');
          captured = { content: this.content, filename: '' };
        }
      }
    );
    return () => {
      URL.createObjectURL = origCreate;
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const makeUser = (over: Partial<IGUser>): IGUser => ({
    pk: '1',
    username: 'u',
    full_name: '',
    profile_pic_url: '',
    is_verified: false,
    ...over,
  });

  it('escapes names with commas by quoting', () => {
    exportCSV([makeUser({ username: 'alice', full_name: 'Alice, Jr' })]);
    expect(captured?.content).toContain('alice,"Alice, Jr",false');
  });

  it('escapes names with double quotes by doubling them', () => {
    exportCSV([makeUser({ username: 'bob', full_name: 'He said "hi"' })]);
    expect(captured?.content).toContain('bob,"He said ""hi""",false');
  });

  it('escapes newlines inside names', () => {
    exportCSV([makeUser({ username: 'carol', full_name: 'line1\nline2' })]);
    expect(captured?.content).toContain('carol,"line1\nline2",false');
  });

  it('leaves plain names unquoted', () => {
    exportCSV([makeUser({ username: 'dave', full_name: 'Dave' })]);
    expect(captured?.content).toContain('dave,Dave,false');
  });

  it('includes header row', () => {
    exportCSV([makeUser({ username: 'x' })]);
    expect(captured?.content.startsWith('username,full_name,verified\n')).toBe(true);
  });
});
