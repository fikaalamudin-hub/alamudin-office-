import { HistoryRecord, SavedWordTemplate, UserPreferences } from '../types/office';

const PREFS_KEY = 'alamudin_office_prefs_v1';
const HISTORY_KEY = 'alamudin_office_history_v1';
const TEMPLATES_KEY = 'alamudin_office_word_templates_v1';
const OFFICE_DB_KEY = 'alamudin_office_admin_db_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: 'Pengguna Pribadi',
  roleLabel: 'Administrasi & Akademik',
  institution: 'ALAMUDIN APSS OFFICE',
  theme: 'light',
  preferredModel: 'gemini-4-hydrogen',
  autoCleanupDays: 7,
  pinEnabled: false,
  letterhead: {
    organizationName: 'ALAMUDIN APSS OFFICE',
    address: 'Jl. Merdeka No. 10, Jakarta Pusat',
    contact: 'Telp. (021) 555-0192 | Email: kantor@alamudin.id',
  },
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      letterhead: {
        ...DEFAULT_PREFERENCES.letterhead,
        ...(parsed.letterhead ?? {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`alamudin_salt_${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function loadHistory(cleanupDays = 7): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const items = JSON.parse(raw) as HistoryRecord[];
    if (cleanupDays <= 0) return items;
    const cutoff = Date.now() - cleanupDays * 24 * 60 * 60 * 1000;
    const filtered = items.filter((item) => new Date(item.createdAt).getTime() >= cutoff);
    if (filtered.length !== items.length) {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));
    }
    return filtered;
  } catch {
    return [];
  }
}

export function addHistoryRecord(record: HistoryRecord): HistoryRecord[] {
  const current = loadHistory();
  // Keep lightweight blobs (< 1.5MB base64) so localStorage quota remains healthy
  const safeRecord: HistoryRecord =
    record.blobBase64 && record.blobBase64.length > 1_500_000
      ? { ...record, blobBase64: undefined }
      : record;

  const updated = [safeRecord, ...current].slice(0, 40);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Retry without blob payloads if storage quota is tight
    const metadataOnly = updated.map((r) => ({ ...r, blobBase64: undefined }));
    localStorage.setItem(HISTORY_KEY, JSON.stringify(metadataOnly));
  }
  return updated;
}

export function deleteHistoryRecord(id: string): HistoryRecord[] {
  const updated = loadHistory(0).filter((item) => item.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return updated;
}

export function clearAllHistory(): HistoryRecord[] {
  localStorage.removeItem(HISTORY_KEY);
  return [];
}

export function loadWordTemplates(): SavedWordTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    return raw ? (JSON.parse(raw) as SavedWordTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveWordTemplate(template: SavedWordTemplate): SavedWordTemplate[] {
  const existing = loadWordTemplates().filter((t) => t.id !== template.id);
  const updated = [template, ...existing];
  localStorage.setItem(TEMPLATES_KEY, JSON.stringify(updated));
  return updated;
}

export function deleteWordTemplate(id: string): SavedWordTemplate[] {
  const updated = loadWordTemplates().filter((t) => t.id !== id);
  localStorage.setItem(TEMPLATES_KEY, JSON.stringify(updated));
  return updated;
}

export function loadOfficeAdminDb<T>(sectionKey: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${OFFICE_DB_KEY}_${sectionKey}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveOfficeAdminDb<T>(sectionKey: string, data: T): void {
  localStorage.setItem(`${OFFICE_DB_KEY}_${sectionKey}`, JSON.stringify(data));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value.toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
}
