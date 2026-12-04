import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { DriveFileItem } from '../types/office';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
];

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// In-memory access token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initDriveAuth = (
  onAuthChange: (user: User | null, hasToken: boolean) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (!user && !isSigningIn) {
      cachedAccessToken = null;
      onAuthChange(null, false);
      return;
    }
    if (user && cachedAccessToken) {
      onAuthChange(user, true);
    } else if (user && !isSigningIn) {
      // User session exists but OAuth token needs re-consent in memory
      cachedAccessToken = null;
      onAuthChange(user, false);
    }
  });
};

export const signInWithGoogleDrive = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google Drive tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const signOutGoogleDrive = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

export const getDriveAccessToken = (): string | null => cachedAccessToken;
export const getCurrentGoogleUser = (): User | null => auth.currentUser;

export async function listDriveFiles(query = ''): Promise<DriveFileItem[]> {
  if (!cachedAccessToken) {
    throw new Error('Silakan hubungkan akun Google Drive terlebih dahulu.');
  }

  const sanitized = query.replace(/'/g, "\\'").trim();
  const qParts = ['trashed = false'];
  if (sanitized) {
    qParts.push(`name contains '${sanitized}'`);
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Sesi Google Drive berakhir. Silakan masuk kembali dengan Google.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal memuat file Google Drive (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function downloadDriveFile(file: DriveFileItem): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  if (!cachedAccessToken) {
    throw new Error('Silakan hubungkan akun Google Drive terlebih dahulu.');
  }

  // Export Google Docs/Sheets/Slides into standard Office formats
  const exportMap: Record<string, { mime: string; ext: string }> = {
    'application/vnd.google-apps.document': {
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ext: '.docx',
    },
    'application/vnd.google-apps.spreadsheet': {
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ext: '.xlsx',
    },
    'application/vnd.google-apps.presentation': {
      mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ext: '.pptx',
    },
  };

  const exportTarget = exportMap[file.mimeType];
  const url = exportTarget
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(exportTarget.mime)}`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Sesi Google Drive berakhir. Silakan masuk kembali dengan Google.');
  }
  if (!res.ok) {
    throw new Error(`Gagal mengunduh "${file.name}" dari Google Drive.`);
  }

  const blob = await res.blob();
  const finalName = exportTarget && !file.name.endsWith(exportTarget.ext) ? `${file.name}${exportTarget.ext}` : file.name;
  return {
    blob,
    fileName: finalName,
    mimeType: exportTarget ? exportTarget.mime : file.mimeType,
  };
}

export async function uploadFileToDrive(blob: Blob, fileName: string, mimeType: string): Promise<DriveFileItem> {
  if (!cachedAccessToken) {
    throw new Error('Silakan hubungkan akun Google Drive terlebih dahulu.');
  }

  const metadata = {
    name: fileName,
    mimeType,
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
    },
    body: form,
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Sesi Google Drive berakhir. Silakan masuk kembali dengan Google.');
  }
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Gagal menyimpan file ke Google Drive: ${msg}`);
  }

  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  if (!cachedAccessToken) {
    throw new Error('Silakan hubungkan akun Google Drive terlebih dahulu.');
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
    },
  });

  if (!res.ok && res.status !== 204) {
    throw new Error(`Gagal menghapus file dari Google Drive (${res.status}).`);
  }
}
