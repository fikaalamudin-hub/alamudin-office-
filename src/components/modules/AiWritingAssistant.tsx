import React, { useState } from 'react';
import { Copy, FileText, Loader2, Sparkles } from 'lucide-react';
import { runAiWriting } from '../../services/aiService';
import {
  blobToBase64,
  buildDocxBlob,
  buildTextPdfBlob,
} from '../../services/documentGenerators';
import { AiModelId, HistoryRecord, LetterheadConfig } from '../../types/office';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface AiWritingAssistantProps {
  preferredModel: AiModelId;
  letterhead: LetterheadConfig;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const WRITING_MODES = [
  'Buat Tulisan Baru',
  'Rapikan Kalimat',
  'Perbaiki Tata Bahasa (EYD)',
  'Ringkas Dokumen Panjang',
  'Kembangkan Ide Tulisan',
  'Ubah Informal ke Formal',
  'Buat Surat & Laporan',
  'Buat Artikel',
  'Buat Makalah',
  'Susun Karya Ilmiah',
  'Buat Abstrak',
  'Format Daftar Pustaka',
  'Terjemahkan Dokumen',
  'Kesimpulan & Rekomendasi',
];

export const AiWritingAssistant: React.FC<AiWritingAssistantProps> = ({
  preferredModel,
  letterhead,
  onRecordHistory,
  onNotify,
}) => {
  const [mode, setMode] = useState(WRITING_MODES[0]);
  const [context, setContext] = useState<'office' | 'campus'>('office');
  const [targetLanguage, setTargetLanguage] = useState('Inggris');
  const [prompt, setPrompt] = useState('');
  const [inputText, setInputText] = useState('');
  const [resultText, setResultText] = useState('');
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !inputText.trim()) {
      onNotify('error', 'Masukan Kosong', 'Isi instruksi penulisan atau tempelkan teks sumber.');
      return;
    }
    setBusy(true);
    try {
      const res = await runAiWriting({
        mode,
        context,
        prompt: prompt.trim(),
        inputText: inputText.trim() || undefined,
        targetLanguage: mode === 'Terjemahkan Dokumen' ? targetLanguage : undefined,
        model: preferredModel,
      });
      setResultText(res.text);
      onNotify('success', 'Penulisan AI Selesai');
    } catch (err) {
      onNotify('error', 'Proses AI Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: 'docx' | 'pdf') => {
    if (!resultText.trim()) return;
    const title = `${mode} (${context === 'campus' ? 'Akademik' : 'Kantor'})`;
    const fileName = `Tulisan_AI_${Date.now()}.${format}`;
    const blob =
      format === 'docx'
        ? await buildDocxBlob({ title, body: resultText, letterhead, includeLetterhead: false })
        : buildTextPdfBlob({ title, body: resultText, letterhead, includeLetterhead: false });

    setOutput({ blob, fileName, mimeType: blob.type });
    onRecordHistory({
      id: `hist_${Date.now()}`,
      fileName,
      module: 'ai-writing',
      action: `Ekspor ${mode}`,
      format,
      sizeBytes: blob.size,
      createdAt: new Date().toISOString(),
      blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
      mimeType: blob.type,
    });
    onNotify('success', `Dokumen ${format.toUpperCase()} Siap Diunduh`);
  };

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Pengaturan Penulisan AI
            </h2>
            <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setContext('office')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  context === 'office'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Kantor
              </button>
              <button
                type="button"
                onClick={() => setContext('campus')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  context === 'campus'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Perkuliahan
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jenis Bantuan Penulisan
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {WRITING_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {mode === 'Terjemahkan Dokumen' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Bahasa Tujuan
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="Inggris">Bahasa Inggris</option>
                <option value="Indonesia">Bahasa Indonesia</option>
                <option value="Arab">Bahasa Arab</option>
                <option value="Jepang">Bahasa Jepang</option>
                <option value="Mandarin">Bahasa Mandarin</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Instruksi / Topik
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Buatkan kata pengantar dan latar belakang laporan evaluasi kerja divisi administrasi..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Teks Sumber (Opsional — untuk dirapikan, diringkas, atau diterjemahkan)
            </label>
            <textarea
              rows={5}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Tempelkan kalimat, paragraf, atau naskah mentah di sini..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{busy ? 'Menulis...' : 'Proses Tulisan dengan AI'}</span>
          </button>
        </form>

        <div className="flex flex-col space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Hasil Penulisan (Dapat Disunting Langsung)
            </h2>
            {resultText && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(resultText);
                    onNotify('success', 'Teks Disalin');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('docx')}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Ekspor DOCX
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('pdf')}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Ekspor PDF
                </button>
              </div>
            )}
          </div>

          <textarea
            rows={18}
            value={resultText}
            onChange={(e) => setResultText(e.target.value)}
            placeholder="Hasil penulisan AI akan tampil di sini. Anda bebas menyunting sebelum mengekspor ke Word atau PDF."
            className="flex-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>
    </div>
  );
};
