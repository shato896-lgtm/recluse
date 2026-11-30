// 端末内（localStorage）への保存。失敗してもアプリは動くようにする。
import type { AppSettings, HistoryEntry } from '../types';

const KEY_HISTORY = 'recluse.history.v1';
const KEY_SETTINGS = 'recluse.settings.v1';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 容量超過など。保存できなくても続行 */
  }
}

export const loadHistory = (): HistoryEntry[] =>
  read<HistoryEntry[]>(KEY_HISTORY, []).map((h) => ({ ...h, status: h.status ?? 'todo' }));
export const saveHistory = (h: HistoryEntry[]) => write(KEY_HISTORY, h);

export const loadSettings = (): AppSettings => {
  const s = read<Partial<AppSettings>>(KEY_SETTINGS, {});
  return {
    area: s.area ?? null,
    noAi: !!s.noAi,
    userApiKey: typeof s.userApiKey === 'string' && s.userApiKey.trim() ? s.userApiKey.trim() : undefined,
    homeOrder: Array.isArray(s.homeOrder) ? s.homeOrder : undefined,
  };
};
export const getUserApiKey = (): string => loadSettings().userApiKey ?? '';
export const saveSettings = (s: AppSettings) => write(KEY_SETTINGS, s);
