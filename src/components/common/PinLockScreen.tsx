import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { hashPin } from '../../services/storageService';

interface PinLockScreenProps {
  expectedHash: string;
  displayName: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedHash,
  displayName,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan PIN pribadi Anda.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      const digest = await hashPin(pin.trim());
      if (digest === expectedHash) {
        onUnlock();
      } else {
        setError('PIN tidak cocok. Silakan periksa kembali.');
        setPin('');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white dark:bg-indigo-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              ALAMUDIN APSS OFFICE
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Akses Pribadi · {displayName}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="personal-pin-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Masukkan PIN Pribadi
            </label>
            <input
              id="personal-pin-input"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={checking}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-700"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{checking ? 'Memverifikasi...' : 'Buka Workspace'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
