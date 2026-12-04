export type ModuleId =
  | 'dashboard'
  | 'pdf'
  | 'excel'
  | 'word'
  | 'powerpoint'
  | 'ai-writing'
  | 'campus'
  | 'office-admin'
  | 'image-converter'
  | 'ai-analyzer'
  | 'google-drive'
  | 'github-gas'
  | 'settings';

export type AiModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export interface HistoryRecord {
  id: string;
  fileName: string;
  module: ModuleId;
  action: string;
  format: string;
  sizeBytes: number;
  createdAt: string;
  blobBase64?: string;
  mimeType?: string;
}

export interface LetterheadConfig {
  organizationName: string;
  address: string;
  contact: string;
  logoDataUrl?: string;
}

export interface SavedWordTemplate {
  id: string;
  name: string;
  category: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface UserPreferences {
  displayName: string;
  roleLabel: string;
  institution: string;
  theme: 'light' | 'dark';
  preferredModel: AiModelId;
  autoCleanupDays: number;
  pinEnabled: boolean;
  pinHash?: string;
  letterhead: LetterheadConfig;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface ImportedFilePayload {
  name: string;
  type: string;
  size: number;
  buffer: ArrayBuffer;
}

export interface NotificationToast {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}
