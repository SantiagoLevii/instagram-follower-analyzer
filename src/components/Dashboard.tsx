import type { IGUser, Snapshot, TabId } from '../types';
import { diffSnapshots } from '../utils/diff';

interface ComputedData {
  notFollowingBack: IGUser[];
  notFollowedBack: IGUser[];
  mutuals: IGUser[];
}

interface Props {
  followers: IGUser[];
  following: IGUser[];
  computed: ComputedData;
  scannedAt: string;
  snapshots: Snapshot[];
  onTabSelect: (tab: TabId) => void;
  onRescan: () => void;
  onSaveSnapshot: () => void;
}

type ColorKey = 'blue' | 'indigo' | 'green' | 'red' | 'orange';

interface TileProps {
  label: string;
  count: number;
  color: ColorKey;
  onClick: () => void;
}

function formatCount(n: number): string {
  return n.toLocaleString('en-US');
}

function Tile({ label, count, color, onClick }: TileProps) {
  return (
    <button
      class={`ifa-tile ifa-tile--${color}`}
      onClick={onClick}
      aria-label={`${label}: ${count}`}
    >
      <span class="ifa-tile__count">{formatCount(count)}</span>
      <span class="ifa-tile__label">{label}</span>
    </button>
  );
}

export function Dashboard({
  followers,
  following,
  computed,
  scannedAt,
  snapshots,
  onTabSelect,
  onRescan,
  onSaveSnapshot,
}: Props) {
  const lastSnapshot = snapshots[0];
  let diff: { newFollowers: number; lostFollowers: number } | null = null;

  if (lastSnapshot) {
    const d = diffSnapshots(lastSnapshot, {
      followers: followers.map(u => u.username),
      following: following.map(u => u.username),
    });
    diff = { newFollowers: d.newFollowers.length, lostFollowers: d.lostFollowers.length };
  }

  const scanDate = new Date(scannedAt).toLocaleString();

  return (
    <div class="ifa-dashboard">
      <div class="ifa-dashboard__header">
        <div class="ifa-dashboard__date">Last scan</div>
        <div class="ifa-dashboard__date-value">{scanDate}</div>
      </div>

      {diff && (
        <div class="ifa-dashboard__diff">
          {diff.newFollowers === 0 && diff.lostFollowers === 0 ? (
            <span class="ifa-diff__since">No changes since last snapshot</span>
          ) : (
            <>
              {diff.newFollowers > 0 && (
                <span class="ifa-diff--positive">+{diff.newFollowers} new</span>
              )}
              {diff.lostFollowers > 0 && (
                <span class="ifa-diff--negative">-{diff.lostFollowers} lost</span>
              )}
              <span class="ifa-diff__since">since last snapshot</span>
            </>
          )}
        </div>
      )}

      <div class="ifa-tile-grid">
        <Tile
          label="Followers"
          count={followers.length}
          color="blue"
          onClick={() => onTabSelect('followers')}
        />
        <Tile
          label="Following"
          count={following.length}
          color="indigo"
          onClick={() => onTabSelect('following')}
        />
        <Tile
          label="Mutuals"
          count={computed.mutuals.length}
          color="green"
          onClick={() => onTabSelect('mutuals')}
        />
        <Tile
          label="Not following back"
          count={computed.notFollowingBack.length}
          color="red"
          onClick={() => onTabSelect('not-following-back')}
        />
      </div>

      <button
        class="ifa-secondary-row"
        onClick={() => onTabSelect('not-followed-back')}
        aria-label={`Not followed back: ${computed.notFollowedBack.length}`}
      >
        <span class="ifa-secondary-row__dot" />
        <span class="ifa-secondary-row__label">Not followed back</span>
        <span class="ifa-secondary-row__count">{formatCount(computed.notFollowedBack.length)}</span>
        <span class="ifa-secondary-row__chevron" aria-hidden="true" />
      </button>

      <div class="ifa-dashboard__actions">
        <button class="ifa-btn ifa-btn--ghost" onClick={onRescan}>
          Re-scan
        </button>
        <button class="ifa-btn ifa-btn--primary" onClick={onSaveSnapshot}>
          Save snapshot
        </button>
      </div>
    </div>
  );
}
