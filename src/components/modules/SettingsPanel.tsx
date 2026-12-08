import avatarImg from '../../assets/images/avatar_alamudin_user_1796359079830.jpg';
import React, { useState } from 'react';
import { Lock, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { hashPin } from '../../services/storageService';
import { AiModelId, UserPreferences } from '../../types/office';
import { ConfirmModal } from '../common/ConfirmModal';

interface SettingsPanelProps {
  preferences: UserPreferences;
  onSavePreferences: (next: UserPreferences) => void;
  onClearHistory: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  preferences,
  onSavePreferences,
  onClearHistory,
  onNotify,
}) => {
  const [form, setForm] = useState<UserPreferences>(preferences);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences(form);
    onNotify('success', 'Pengaturan Pribadi Disimpan');
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      onNotify('error', 'PIN Terlalu Pendek', 'Gunakan minimal 4 digit angka.');
      return;
    }
    if (newPin !== confirmPin) {
      onNotify('error', 'Konfirmasi PIN Tidak Cocok');
      return;
    }
    const digest = await hashPin(newPin.trim());
    const updated: UserPreferences = {
      ...form,
      pinEnabled: true,
      pinHash: digest,
    };
    setForm(updated);
    onSavePreferences(updated);
    setNewPin('');
    setConfirmPin('');
    onNotify('success', 'Kunci PIN Pribadi Diaktifkan');
  };

  const handleDisablePin = () => {
    const updated: UserPreferences = {
      ...form,
      pinEnabled: false,
      pinHash: undefined,
    };
    setForm(updated);
    onSavePreferences(updated);
    onNotify('info', 'Kunci PIN Dinonaktifkan');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSaveGeneral}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <img
              src={avatarImg}
              alt={form.displayName}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-2xl object-cover bg-slate-200"
            />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Profil & Preferensi Pribadi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Data preferensi tersimpan secara lokal di browser pribadi Anda.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Pengguna
              </label>
              <input
                type="text"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Peran / Bidang
              </label>
              <input
                type="text"
                value={form.roleLabel}
                onChange={(e) => setForm({ ...form, roleLabel: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Instansi / Kampus
              </label>
              <input
                type="text"
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Model AI Gemini
              </label>
              <select
                value={form.preferredModel}
                onChange={(e) => setForm({ ...form, preferredModel: e.target.value as AiModelId })}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Flash (Standar Seimbang)</option>
                <option value="gemini-3.1-flash-lite">Gemini Flash Lite (Cepat & Hemat Kuota)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Default Kop Surat (Word & PDF)
            </h3>
            <input
              type="text"
              value={form.letterhead.organizationName}
              onChange={(e) =>
                setForm({
                  ...form,
                  letterhead: { ...form.letterhead, organizationName: e.target.value },
                })
              }
              placeholder="Nama Instansi / Perusahaan"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={form.letterhead.address}
              onChange={(e) =>
                setForm({
                  ...form,
                  letterhead: { ...form.letterhead, address: e.target.value },
                })
              }
              placeholder="Alamat Lengkap"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={form.letterhead.contact}
              onChange={(e) =>
                setForm({
                  ...form,
                  letterhead: { ...form.letterhead, contact: e.target.value },
                })
              }
              placeholder="Telepon & Email"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tema Tampilan
              </label>
              <select
                value={form.theme}
                onChange={(e) => setForm({ ...form, theme: e.target.value as 'light' | 'dark' })}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="light">Mode Terang (Putih & Navy)</option>
                <option value="dark">Mode Gelap (Slate & Biru)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Hapus File Sementara Otomatis
              </label>
              <select
                value={form.autoCleanupDays}
                onChange={(e) => setForm({ ...form, autoCleanupDays: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value={1}>Setiap 1 Hari</option>
                <option value={7}>Setiap 7 Hari</option>
                <option value={30}>Setiap 30 Hari</option>
                <option value={0}>Jangan Hapus Otomatis</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
            >
              <Save className="h-4 w-4" />
              <span>Simpan Preferensi</span>
            </button>
          </div>
        </form>

        {/* PIN & Privacy */}
        <div className="space-y-5 lg:col-span-5">
          <form
            onSubmit={handleSetPin}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Keamanan PIN Pribadi
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Status saat ini:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {form.pinEnabled ? 'Aktif (Terkunci dengan SHA-256)' : 'Nonaktif'}
              </strong>
            </p>
            <input
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="PIN baru (min. 4 digit)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Ulangi PIN baru"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{form.pinEnabled ? 'Perbarui PIN' : 'Aktifkan PIN'}</span>
              </button>
              {form.pinEnabled && (
                <button
                  type="button"
                  onClick={handleDisablePin}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400"
                >
                  Nonaktifkan PIN
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Privasi & Penyimpanan Sementara
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Seluruh file PDF, Excel, Word, PowerPoint, dan gambar diproses langsung di memori browser Anda. Dokumen pribadi tidak dikirim ke layanan AI tanpa persetujuan Anda.
            </p>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Seluruh File Sementara & Riwayat</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Hapus Seluruh Riwayat & File Sementara?"
        description="Tindakan ini akan mengosongkan daftar riwayat dokumen yang tersimpan di browser Anda."
        confirmLabel="Hapus Semua"
        destructive
        onConfirm={() => {
          onClearHistory();
          setConfirmClearOpen(false);
          onNotify('success', 'Riwayat Sementara Dibersihkan');
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
