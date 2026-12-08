import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/preact';
import { Dashboard } from '../../src/components/Dashboard';
import type { IGUser } from '../../src/types';

const u = (n: number): IGUser => ({
  pk: `p${n}`,
  username: `u${n}`,
  full_name: '',
  profile_pic_url: '',
  is_verified: false,
});

const baseProps = {
  followers: [u(1), u(2), u(3)],
  following: [u(2), u(3), u(4)],
  computed: {
    notFollowingBack: [u(4)],
    notFollowedBack: [u(1)],
    mutuals: [u(2), u(3)],
  },
  scannedAt: '2026-12-08T15:00:00Z',
  snapshots: [],
  onTabSelect: vi.fn(),
  onRescan: vi.fn(),
  onSaveSnapshot: vi.fn(),
};

describe('Dashboard', () => {
  it('renders all 4 primary tiles with counts', () => {
    render(<Dashboard {...baseProps} />);
    expect(screen.getByText('Followers')).toBeInTheDocument();
    expect(screen.getByText('Following')).toBeInTheDocument();
    expect(screen.getByText('Mutuals')).toBeInTheDocument();
    expect(screen.getByText('Not following back')).toBeInTheDocument();
  });

  it('renders secondary row for Not followed back', () => {
    render(<Dashboard {...baseProps} />);
    expect(screen.getByText('Not followed back')).toBeInTheDocument();
  });

  it('formats counts with thousands separator', () => {
    const many = Array.from({ length: 1234 }, (_, i) => u(i));
    render(<Dashboard {...baseProps} followers={many} />);
    expect(screen.getByText('1,234')).toBeInTheDocument();
  });

  it('calls onTabSelect when a tile is clicked', () => {
    const onTabSelect = vi.fn();
    render(<Dashboard {...baseProps} onTabSelect={onTabSelect} />);
    fireEvent.click(screen.getByText('Followers'));
    expect(onTabSelect).toHaveBeenCalledWith('followers');
  });

  it('calls onTabSelect for secondary row (not-followed-back)', () => {
    const onTabSelect = vi.fn();
    render(<Dashboard {...baseProps} onTabSelect={onTabSelect} />);
    fireEvent.click(screen.getByText('Not followed back'));
    expect(onTabSelect).toHaveBeenCalledWith('not-followed-back');
  });

  it('calls onRescan and onSaveSnapshot from action buttons', () => {
    const onRescan = vi.fn();
    const onSaveSnapshot = vi.fn();
    render(<Dashboard {...baseProps} onRescan={onRescan} onSaveSnapshot={onSaveSnapshot} />);
    fireEvent.click(screen.getByText('Re-scan'));
    fireEvent.click(screen.getByText('Save snapshot'));
    expect(onRescan).toHaveBeenCalled();
    expect(onSaveSnapshot).toHaveBeenCalled();
  });

  it('shows diff when snapshots exist', () => {
    const snap = {
      id: 's1',
      name: 'base',
      date: '2026-11-01T00:00:00Z',
      followers: ['u1'], // user1 was there
      following: ['u2', 'u3'],
      followerCount: 1,
      followingCount: 2,
    };
    render(<Dashboard {...baseProps} snapshots={[snap]} />);
    expect(screen.getByText(/new/i)).toBeInTheDocument();
  });

  it('shows "No changes" when diff is empty', () => {
    const snap = {
      id: 's1',
      name: 'base',
      date: '2026-11-01T00:00:00Z',
      followers: ['u1', 'u2', 'u3'],
      following: ['u2', 'u3', 'u4'],
      followerCount: 3,
      followingCount: 3,
    };
    render(<Dashboard {...baseProps} snapshots={[snap]} />);
    expect(screen.getByText(/no changes/i)).toBeInTheDocument();
  });
});
