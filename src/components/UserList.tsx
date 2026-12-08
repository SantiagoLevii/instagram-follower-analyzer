import { useState, useMemo, useRef, useCallback, useEffect } from 'preact/hooks';
import { UserCard } from './UserCard';
import { useFilters } from '../hooks/useFilters';
import { useVirtualList } from '../hooks/useVirtualList';
import { exportCSV, exportTXT } from '../utils/export';
import type { IGUser, TabId, UnfollowProgress, FollowProgress } from '../types';
import { UNFOLLOW_BATCH_SIZE, FOLLOW_BATCH_SIZE } from '../types';

const UNFOLLOW_TABS: TabId[] = ['not-following-back', 'mutuals', 'following'];
const FOLLOW_TABS: TabId[] = ['not-followed-back', 'followers'];

const VIRTUALIZATION_THRESHOLD = 100;
const ESTIMATED_CARD_HEIGHT = 64;

interface Props {
  users: IGUser[];
  whitelist: Set<string>;
  onToggleWhitelist: (username: string) => void;
  onUnfollowSelected: (users: IGUser[]) => void;
  onFollowSelected: (users: IGUser[]) => void;
  tabId: TabId;
  unfollowProgress: UnfollowProgress | null;
  followProgress: FollowProgress | null;
}

export function UserList({
  users,
  whitelist,
  onToggleWhitelist,
  onUnfollowSelected,
  onFollowSelected,
  tabId,
  unfollowProgress,
  followProgress,
}: Props) {
  const { search, setSearch, sort, setSort, filtered } = useFilters(users);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const getScrollElement = useCallback(() => scrollerRef.current, []);

  // Reset scroll + selection when tab changes
  useEffect(() => {
    setSelected(new Set());
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    if (contentRef.current) contentRef.current.scrollTop = 0;
    const parent = contentRef.current?.closest('.ifa-content') as HTMLElement | null;
    if (parent) parent.scrollTop = 0;
  }, [tabId]);

  // Base virt decision on total users, not filtered, to avoid mode flip
  // during search. Prevents scroll position loss and virtualizer resets.
  const useVirt = users.length >= VIRTUALIZATION_THRESHOLD;
  const virt = useVirtualList({
    count: useVirt ? filtered.length : 0,
    estimateSize: ESTIMATED_CARD_HEIGHT,
    overscan: 6,
    getScrollElement,
  });

  const eligibleForSelect = useMemo(
    () => filtered.filter(u => !whitelist.has(u.username)),
    [filtered, whitelist]
  );

  const allSelected =
    eligibleForSelect.length > 0 && eligibleForSelect.every(u => selected.has(u.pk));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(eligibleForSelect.map(u => u.pk)));
    }
  };

  const toggleSelect = (pk: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(pk)) next.delete(pk);
      else next.add(pk);
      return next;
    });
  };

  const selectedUsers = useMemo(
    () => users.filter(u => selected.has(u.pk) && !whitelist.has(u.username)),
    [users, selected, whitelist]
  );

  const showUnfollowBtn = UNFOLLOW_TABS.includes(tabId);
  const showFollowBtn = FOLLOW_TABS.includes(tabId);
  const anyActionInProgress = !!unfollowProgress || !!followProgress;

  const handleExport = (format: 'csv' | 'txt') => {
    const base = `ifa-${tabId}-${new Date().toISOString().slice(0, 10)}`;
    if (format === 'csv') exportCSV(filtered, base + '.csv');
    else exportTXT(filtered, base + '.txt');
  };

  const batchHint = (done: number, batchSize: number) => {
    const next = batchSize - (done % batchSize);
    return next <= 3 && next > 0 && done % batchSize !== 0 ? ` cooldown in ${next}` : '';
  };

  return (
    <div class="ifa-user-list" ref={contentRef}>
      <div class="ifa-user-list__toolbar">
        <div class="ifa-search-field">
          <svg
            class="ifa-search-field__icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            class="ifa-input ifa-user-list__search"
            type="text"
            placeholder="Search"
            value={search}
            onInput={e => setSearch((e.target as HTMLInputElement).value)}
          />
        </div>
        <select
          class="ifa-select"
          value={sort}
          onChange={e => setSort((e.target as HTMLSelectElement).value as 'asc' | 'desc')}
        >
          <option value="asc">A-Z</option>
          <option value="desc">Z-A</option>
        </select>
      </div>

      <div class="ifa-user-list__meta">
        <label class="ifa-user-list__select-all">
          <input
            type="checkbox"
            class="ifa-checkbox"
            checked={allSelected}
            onChange={toggleSelectAll}
            disabled={eligibleForSelect.length === 0}
          />
          Select All
        </label>
        <span class="ifa-user-list__count">
          Showing {filtered.length} of {users.length}
        </span>
        {selectedUsers.length > 0 && (
          <span class="ifa-user-list__selected-count">{selectedUsers.length} selected</span>
        )}
        <div class="ifa-user-list__export">
          <button class="ifa-btn ifa-btn--sm ifa-btn--ghost" onClick={() => handleExport('csv')}>
            CSV
          </button>
          <button class="ifa-btn ifa-btn--sm ifa-btn--ghost" onClick={() => handleExport('txt')}>
            TXT
          </button>
        </div>
      </div>

      {unfollowProgress && (
        <div class="ifa-unfollow-bar">
          {unfollowProgress.cooldownSecs
            ? `Cooldown: ${unfollowProgress.cooldownSecs}s (anti-ban)...`
            : `Unfollowing ${unfollowProgress.done}/${unfollowProgress.total}...${batchHint(
                unfollowProgress.done,
                UNFOLLOW_BATCH_SIZE
              )}`}
        </div>
      )}
      {followProgress && (
        <div class="ifa-unfollow-bar">
          {followProgress.cooldownSecs
            ? `Cooldown: ${followProgress.cooldownSecs}s (anti-ban)...`
            : `Following ${followProgress.done}/${followProgress.total}...${batchHint(
                followProgress.done,
                FOLLOW_BATCH_SIZE
              )}`}
        </div>
      )}

      {useVirt ? (
        <div class="ifa-user-list__scroller" ref={scrollerRef}>
          <div class="ifa-user-list__virtual" style={{ height: `${virt.totalSize}px` }}>
            {virt.items.map(vi => {
              const user = filtered[vi.index];
              return (
                <div
                  class="ifa-user-list__virtual-row"
                  key={user.pk}
                  style={{ transform: `translateY(${vi.start}px)`, height: `${vi.size}px` }}
                >
                  <UserCard
                    user={user}
                    whitelisted={whitelist.has(user.username)}
                    selected={selected.has(user.pk)}
                    onToggleWhitelist={() => onToggleWhitelist(user.username)}
                    onSelect={() => toggleSelect(user.pk)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div class="ifa-user-list__items">
          {filtered.map(user => (
            <UserCard
              key={user.pk}
              user={user}
              whitelisted={whitelist.has(user.username)}
              selected={selected.has(user.pk)}
              onToggleWhitelist={() => onToggleWhitelist(user.username)}
              onSelect={() => toggleSelect(user.pk)}
            />
          ))}
          {filtered.length === 0 && (
            <div class="ifa-empty">
              <span class="ifa-empty__icon" aria-hidden="true">
                &#128269;
              </span>
              <span class="ifa-empty__title">{search ? 'No matches' : 'Nothing here'}</span>
              <span>{search ? 'Try a different search term.' : 'This tab has no users.'}</span>
            </div>
          )}
        </div>
      )}

      {showUnfollowBtn && selectedUsers.length > 0 && !anyActionInProgress && (
        <div class="ifa-user-list__actions">
          <button class="ifa-btn ifa-btn--danger" onClick={() => onUnfollowSelected(selectedUsers)}>
            Unfollow Selected ({selectedUsers.length})
          </button>
        </div>
      )}
      {showFollowBtn && selectedUsers.length > 0 && !anyActionInProgress && (
        <div class="ifa-user-list__actions">
          <button class="ifa-btn ifa-btn--primary" onClick={() => onFollowSelected(selectedUsers)}>
            Follow Selected ({selectedUsers.length})
          </button>
        </div>
      )}
    </div>
  );
}
