import { useState, useCallback, useEffect } from 'preact/hooks';
import { Overlay } from './Overlay';
import { ScanButton } from './ScanButton';
import { Dashboard } from './Dashboard';
import { TabNav } from './TabNav';
import { UserList } from './UserList';
import { Snapshots } from './Snapshots';
import { Settings } from './Settings';
import { Toast } from './Toast';
import { StatusBar } from './StatusBar';
import { ConfirmDialog } from './ConfirmDialog';
import { ErrorBoundary } from './ErrorBoundary';
import { useSnapshots } from '../hooks/useSnapshots';
import { useWhitelist } from '../hooks/useWhitelist';
import { useScanFlow } from '../hooks/useScanFlow';
import { useDebouncedEffect } from '../hooks/useDebouncedEffect';
import { storageGet, storageSet, storageClear } from '../utils/storage';
import { DEFAULT_SETTINGS as DEFAULTS } from '../types';
import type {
  Settings as SettingsType,
  ToastItem,
  ToastType,
  ConfirmOptions,
  TabId,
} from '../types';

type NavView = 'home' | 'snapshots' | 'settings';

const SETTINGS_PERSIST_DELAY_MS = 300;
const MAX_TOASTS = 10;
let toastCounter = 0;

export function App() {
  const [minimized, setMinimized] = useState(false);
  const [navView, setNavView] = useState<NavView>('home');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirm, setConfirm] = useState<ConfirmOptions | null>(null);
  const [visible, setVisible] = useState(true);
  const [settings, setSettings] = useState<SettingsType>(() =>
    storageGet<SettingsType>('settings', DEFAULTS)
  );

  const {
    whitelist,
    toggle: toggleWhitelist,
    importList: importWhitelist,
    clear: clearWhitelist,
  } = useWhitelist();

  const {
    snapshots,
    save: saveSnapshot,
    remove: removeSnapshot,
    rename: renameSnapshot,
    importSnapshots,
  } = useSnapshots();

  useEffect(() => {
    const root = document.getElementById('ifa-root');
    if (root) root.className = settings.theme === 'dark' ? 'ifa-dark' : 'ifa-light';
  }, [settings.theme]);

  useDebouncedEffect(
    () => {
      storageSet('settings', settings);
    },
    [settings],
    SETTINGS_PERSIST_DELAY_MS
  );

  const addToast = useCallback(
    (message: string, type: ToastType = 'info', duration = 4000): string => {
      const id = `t${++toastCounter}`;
      setToasts(prev => {
        const kept = prev.length >= MAX_TOASTS ? prev.slice(-(MAX_TOASTS - 1)) : prev;
        return [...kept, { id, message, type }];
      });
      if (duration > 0) {
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
      }
      return id;
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const requestConfirm = useCallback((opts: ConfirmOptions) => setConfirm(opts), []);

  const {
    scanData,
    computed,
    activeTab,
    setActiveTab,
    tabCounts,
    tabUsers,
    handleScan,
    handleResumeScan,
    handleSaveSnapshot,
    handleRescan,
    handleTabSelect,
    handleFollowSelected,
    handleUnfollowSelected,
    resetScan,
    api,
  } = useScanFlow({
    settings,
    addToast,
    requestConfirm,
    saveSnapshot,
    autoSaveSnapshot: settings.autoSaveSnapshot,
  });

  const handleUpdateSettings = useCallback((patch: Partial<SettingsType>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  const handleClearData = useCallback(() => {
    requestConfirm({
      message: 'Clear all data? This removes snapshots, whitelist, and settings from localStorage.',
      variant: 'danger',
      onConfirm: () => {
        storageClear();
        setSettings(DEFAULTS);
        resetScan();
        addToast('All data cleared', 'info', 3000);
      },
    });
  }, [requestConfirm, addToast, resetScan]);

  const onTabSelect = useCallback(
    (tab: TabId) => {
      handleTabSelect(tab);
      setNavView('home');
    },
    [handleTabSelect]
  );

  if (!visible) return null;

  const renderContent = () => {
    if (navView === 'settings') {
      return (
        <Settings
          settings={settings}
          whitelist={whitelist}
          onChange={handleUpdateSettings}
          onClearData={handleClearData}
          onImportWhitelist={importWhitelist}
          onClearWhitelist={clearWhitelist}
          onImportError={msg => addToast(msg, 'error', 4000)}
        />
      );
    }

    if (navView === 'snapshots') {
      return (
        <Snapshots
          snapshots={snapshots}
          currentFollowers={scanData?.followers}
          currentFollowing={scanData?.following}
          onDelete={removeSnapshot}
          onRename={renameSnapshot}
          onImport={importSnapshots}
          onImportError={msg => addToast(msg, 'error', 4000)}
          onRequestDeleteConfirm={(snap, confirmDelete) =>
            requestConfirm({
              message: `Delete snapshot "${snap.name}"?`,
              detail: 'This cannot be undone.',
              variant: 'danger',
              onConfirm: confirmDelete,
            })
          }
        />
      );
    }

    if (!scanData) {
      return (
        <ScanButton
          scanning={api.scanning}
          progress={api.progress}
          canResume={api.canResume}
          onScan={handleScan}
          onResume={handleResumeScan}
          onCancel={api.cancelScan}
        />
      );
    }

    return (
      <>
        <Dashboard
          followers={scanData.followers}
          following={scanData.following}
          computed={computed!}
          scannedAt={scanData.scannedAt}
          snapshots={snapshots}
          onTabSelect={onTabSelect}
          onRescan={handleRescan}
          onSaveSnapshot={handleSaveSnapshot}
        />
        <TabNav activeTab={activeTab} counts={tabCounts} onChange={setActiveTab} />
        <UserList
          users={tabUsers}
          whitelist={whitelist}
          onToggleWhitelist={toggleWhitelist}
          onUnfollowSelected={handleUnfollowSelected}
          onFollowSelected={handleFollowSelected}
          tabId={activeTab}
          unfollowProgress={api.unfollowProgress}
          followProgress={api.followProgress}
        />
      </>
    );
  };

  return (
    <ErrorBoundary>
      <Overlay
        minimized={minimized}
        onMinimize={() => setMinimized(m => !m)}
        onClose={() => setVisible(false)}
      >
        <div class="ifa-nav-bar">
          <button
            class={`ifa-nav-btn${navView === 'home' ? ' ifa-nav-btn--active' : ''}`}
            onClick={() => setNavView('home')}
          >
            Home
          </button>
          <button
            class={`ifa-nav-btn${navView === 'snapshots' ? ' ifa-nav-btn--active' : ''}`}
            onClick={() => setNavView('snapshots')}
          >
            Snapshots
          </button>
          <button
            class={`ifa-nav-btn${navView === 'settings' ? ' ifa-nav-btn--active' : ''}`}
            onClick={() => setNavView('settings')}
          >
            Settings
          </button>
        </div>

        <StatusBar
          scanning={api.scanning}
          progress={api.progress}
          unfollowProgress={api.unfollowProgress}
          followProgress={api.followProgress}
          batchPaused={api.batchPaused}
          onPauseBatch={api.pauseBatch}
          onResumeBatch={api.resumeBatch}
          onCancelBatch={api.cancelBatch}
        />

        <div class="ifa-content">{renderContent()}</div>

        <Toast toasts={toasts} onDismiss={removeToast} />
      </Overlay>

      {confirm && (
        <ConfirmDialog
          message={confirm.message}
          detail={confirm.detail}
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </ErrorBoundary>
  );
}
