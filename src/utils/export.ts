import type { IGUser, Snapshot } from '../types';

function download(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 0);
}

function csvEscape(value: string | number | boolean): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportCSV(users: IGUser[], filename = 'users.csv'): void {
  const header = 'username,full_name,verified\n';
  const rows = users
    .map(u => `${csvEscape(u.username)},${csvEscape(u.full_name)},${csvEscape(u.is_verified)}`)
    .join('\n');
  download(header + rows, filename, 'text/csv');
}

export function exportTXT(users: IGUser[], filename = 'users.txt'): void {
  const lines = users
    .map(u => `@${u.username}${u.full_name ? ` (${u.full_name})` : ''}`)
    .join('\n');
  download(lines, filename, 'text/plain');
}

export function exportJSON(data: unknown, filename = 'data.json'): void {
  download(JSON.stringify(data, null, 2), filename, 'application/json');
}

export function exportSnapshots(snapshots: Snapshot[]): void {
  exportJSON(snapshots, `ifa-snapshots-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportWhitelist(usernames: string[]): void {
  exportJSON(usernames, `ifa-whitelist-${new Date().toISOString().slice(0, 10)}.json`);
}

export interface ImportOptions<T> {
  validate: (raw: unknown) => T | null;
  onLoad: (data: T) => void;
  onError: (message: string) => void;
}

export function importJSON<T>({ validate, onLoad, onError }: ImportOptions<T>): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const raw = JSON.parse(e.target?.result as string);
        const validated = validate(raw);
        if (validated === null) {
          onError('File does not match the expected format.');
          return;
        }
        onLoad(validated);
      } catch {
        onError('Invalid JSON file.');
      }
    };
    reader.onerror = () => onError('Could not read file.');
    reader.readAsText(file);
  };
  input.click();
}

export function validateSnapshotArray(raw: unknown): Snapshot[] | null {
  if (!Array.isArray(raw)) return null;
  const isStringArray = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every(x => typeof x === 'string');
  const isSnapshot = (v: unknown): v is Snapshot => {
    if (!v || typeof v !== 'object') return false;
    const s = v as Record<string, unknown>;
    return (
      typeof s.id === 'string' &&
      typeof s.name === 'string' &&
      typeof s.date === 'string' &&
      isStringArray(s.followers) &&
      isStringArray(s.following) &&
      typeof s.followerCount === 'number' &&
      typeof s.followingCount === 'number'
    );
  };
  return raw.every(isSnapshot) ? (raw as Snapshot[]) : null;
}

export function validateUsernameArray(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.every(x => typeof x === 'string') ? (raw as string[]) : null;
}
