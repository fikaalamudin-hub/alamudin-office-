import React, { useEffect, useState } from 'react';
import { BookmarkPlus, FileText, Loader2, Sparkles, Table2, Trash2 } from 'lucide-react';
import * as mammoth from 'mammoth';
import { runAiOfficeDraft } from '../../services/aiService';
import {
  blobToBase64,
  buildDocxBlob,
  buildTextPdfBlob,
} from '../../services/documentGenerators';
import {
  deleteWordTemplate,
  loadWordTemplates,
  saveWordTemplate,
} from '../../services/storageService';
import {
  AiModelId,
  HistoryRecord,
  LetterheadConfig,
  SavedWordTemplate,
} from '../../types/office';
import { DropZone } from '../common/DropZone';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface WordToolsProps {
  initialFile?: File | null;
  onClearInitialFile?: () => void;
  letterhead: LetterheadConfig;
  preferredModel: AiModelId;
  onOpenDrivePicker: () => void;
  driveConnected: boolean;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const BUILTIN_TEMPLATES: Array<{
  id: string;
  category: string;
  title: string;
  body: string;
  defaultTable?: string[][];
}> = [
  {
    id: 'surat-resmi',
    category: 'Surat Resmi',
    title: 'SURAT PEMBERITAHUAN RESMI',
    body: `Nomor      : 001/ADM/XII/2026
Lampiran   : 1 (Satu) Berkas
Perihal    : Pemberitahuan Pelaksanaan Kegiatan

Kepada Yth.
Bapak/Ibu Penerima Surat
Di Tempat

Dengan hormat,
Sehubungan dengan agenda kerja operasional bulan berjalan, bersama ini kami sampaikan pemberitahuan resmi mengenai pelaksanaan koordinasi internal yang akan diselenggarakan pada:

- Hari/Tanggal : Senin, 7 Desember 2026
- Waktu        : 09.00 WIB s.d. selesai
- Tempat       : Ruang Rapat Utama

Demikian surat pemberitahuan ini disampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.

Hormat kami,
[Jabatan Penandatangan]`,
  },
  {
    id: 'surat-undangan',
    category: 'Surat Undangan',
    title: 'UNDANGAN RAPAT KOORDINASI',
    body: `Nomor   : 012/UND/XII/2026
Perihal : Undangan Rapat Evaluasi Program

Yth. Bapak/Ibu Tim Kerja
Di Tempat

Dengan hormat,
Mengharap kehadiran Bapak/Ibu dalam rapat evaluasi yang akan dilaksanakan pada:
- Hari / Tanggal : Rabu, 9 Desember 2026
- Pukul          : 13.30 WIB
- Agenda         : Evaluasi capaian bulanan dan rencana tindak lanjut

Mengingat pentingnya acara ini, dimohon kehadirannya tepat waktu. Terima kasih.`,
  },
  {
    id: 'surat-tugas',
    category: 'Surat Tugas',
    title: 'SURAT TUGAS',
    body: `Nomor: 045/ST/XII/2026

Yang bertanda tangan di bawah ini menugaskan kepada:
- Nama      : [Nama Lengkap Pegawai]
- Jabatan   : [Jabatan / Unit Kerja]
- Keperluan : Melaksanakan pendampingan administrasi dan pelaporan kegiatan lapangan
- Waktu     : 10 - 12 Desember 2026

Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab serta melaporkan hasilnya setelah selesai bertugas.`,
  },
  {
    id: 'surat-keterangan',
    category: 'Surat Keterangan',
    title: 'SURAT KETERANGAN AKTIF',
    body: `Nomor: 089/SKET/XII/2026

Yang bertanda tangan di bawah ini menerangkan bahwa:
- Nama           : [Nama Lengkap]
- Nomor Identitas: [NIP / NIM / NIK]
- Unit / Jurusan : [Nama Unit atau Program Studi]

Adalah benar tercatat aktif di lingkungan instansi kami sampai dengan tanggal diterbitkannya surat keterangan ini. Surat ini dibuat untuk dipergunakan sebagaimana mestinya.`,
  },
  {
    id: 'laporan-kegiatan',
    category: 'Laporan Kegiatan',
    title: 'LAPORAN PELAKSANAAN KEGIATAN',
    body: `### 1. Latar Belakang
Kegiatan ini dilaksanakan untuk meningkatkan efektivitas administrasi dan dokumentasi berkas kerja.

### 2. Tujuan Kegiatan
- Menyelesaikan rekapitulasi dokumen bulanan tepat waktu.
- Memastikan keseragaman format pelaporan.

### 3. Pelaksanaan & Hasil
Kegiatan berjalan lancar dengan seluruh target dokumen terselesaikan sesuai jadwal.

### 4. Penutup & Rekomendasi
Disarankan melakukan evaluasi rutin setiap akhir bulan.`,
  },
  {
    id: 'notulen-rapat',
    category: 'Notulen Rapat',
    title: 'NOTULEN RAPAT KOORDINASI',
    body: `Tanggal Rapat : 3 Desember 2026
Pimpinan Rapat: [Nama Pimpinan]
Notulis       : [Nama Notulis]

### Agenda Pembahasan
1. Evaluasi penyelesaian berkas administrasi.
2. Pembagian jadwal tugas minggu depan.

### Keputusan Rapat
- Seluruh laporan mingguan dikumpulkan setiap hari Jumat pukul 15.00 WIB.
- Penggunaan kop surat seragam untuk seluruh dokumen eksternal.`,
  },
  {
    id: 'proposal',
    category: 'Proposal',
    title: 'PROPOSAL PENGAJUAN KEGIATAN',
    body: `### A. Judul Kegiatan
Optimalisasi Pengarsipan Dokumen Digital Terpadu

### B. Latar Belakang & Rumusan Masalah
Pengelolaan dokumen yang tersebar di berbagai folder menghambat pencarian data dan pelaporan rutin.

### C. Tujuan & Sasaran
Mewujudkan sistem arsip yang terstruktur, cepat diakses, dan aman.

### D. Rencana Anggaran & Jadwal
Rincian estimasi kebutuhan tercantum pada tabel lampiran di bawah ini.`,
  },
  {
    id: 'berita-acara',
    category: 'Berita Acara',
    title: 'BERITA ACARA SERAH TERIMA DOKUMEN',
    body: `Pada hari ini, Kamis tanggal tiga bulan Desember tahun dua ribu dua puluh enam, telah dilakukan serah terima dokumen administrasi antara:
- Pihak Pertama (Yang Menyerahkan): [Nama & Jabatan]
- Pihak Kedua (Yang Menerima)      : [Nama & Jabatan]

Seluruh berkas telah diperiksa kelengkapannya dan dinyatakan sesuai. Berita acara ini dibuat sebagai bukti sah serah terima.`,
  },
  {
    id: 'memo-kantor',
    category: 'Memo Kantor',
    title: 'MEMO INTERNAL KANTOR',
    body: `Kepada  : Seluruh Staf Administrasi
Dari    : Koordinator Operasional
Tanggal : 3 Desember 2026
Perihal : Pembaruan Standar Penamaan File Digital

Mohon agar seluruh dokumen yang diarsipkan mulai minggu ini menggunakan format penamaan: [Tahun-Bulan]_[NamaDokumen]_[Divisi]. Terima kasih atas kerja samanya.`,
  },
  {
    id: 'daftar-hadir',
    category: 'Daftar Hadir',
    title: 'DAFTAR HADIR PESERTA KEGIATAN',
    body: `Nama Kegiatan : Rapat Koordinasi & Sosialisasi Prosedur Kerja
Tanggal       : 3 Desember 2026
Tempat        : Ruang Pertemuan Utama`,
    defaultTable: [
      ['No', 'Nama Lengkap', 'Jabatan / Unit', 'Tanda Tangan'],
      ['1', '', '', ''],
      ['2', '', '', ''],
      ['3', '', '', ''],
      ['4', '', '', ''],
    ],
  },
];

export const WordTools: React.FC<WordToolsProps> = ({
  initialFile,
  onClearInitialFile,
  letterhead,
  preferredModel,
  onOpenDrivePicker,
  driveConnected,
  onRecordHistory,
  onNotify,
}) => {
  const [docTitle, setDocTitle] = useState(BUILTIN_TEMPLATES[0].title);
  const [docBody, setDocBody] = useState(BUILTIN_TEMPLATES[0].body);
  const [includeLetterhead, setIncludeLetterhead] = useState(true);
  const [customLetterhead, setCustomLetterhead] = useState<LetterheadConfig>(letterhead);
  const [tableRows, setTableRows] = useState<string[][]>([]);
  const [includeTable, setIncludeTable] = useState(false);

  const [savedTemplates, setSavedTemplates] = useState<SavedWordTemplate[]>(() => loadWordTemplates());
  const [newTemplateName, setNewTemplateName] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiDocType, setAiDocType] = useState('Surat Resmi');
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    setCustomLetterhead(letterhead);
  }, [letterhead]);

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith('.docx')) {
      void handleImportDocx(initialFile);
      onClearInitialFile?.();
    }
  }, [initialFile]);

  const handleImportDocx = async (file: File) => {
    setBusy(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      setDocTitle(file.name.replace(/\.docx$/i, ''));
      setDocBody(result.value.trim() || 'Dokumen DOCX kosong.');
      onNotify('success', 'Dokumen DOCX Dibuka', `Berhasil memuat isi "${file.name}".`);
    } catch (err) {
      onNotify('error', 'Gagal Membaca DOCX', err instanceof Error ? err.message : 'File tidak valid.');
    } finally {
      setBusy(false);
    }
  };

  const applyTemplate = (tpl: (typeof BUILTIN_TEMPLATES)[number]) => {
    setDocTitle(tpl.title);
    setDocBody(tpl.body);
    setAiDocType(tpl.category);
    if (tpl.defaultTable) {
      setTableRows(tpl.defaultTable);
      setIncludeTable(true);
    } else {
      setIncludeTable(false);
    }
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      onNotify('error', 'Instruksi Kosong', 'Tuliskan poin kebutuhan dokumen yang ingin disusun AI.');
      return;
    }
    setBusy(true);
    try {
      const res = await runAiOfficeDraft({
        docType: aiDocType,
        details: aiPrompt.trim(),
        sourceText: docBody,
        target: 'word',
        model: preferredModel,
      });
      if (res.text) {
        setDocBody(res.text);
        onNotify('success', 'Draf Dokumen Disusun AI');
      }
    } catch (err) {
      onNotify('error', 'Gagal Menyusun Draf', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: 'docx' | 'pdf') => {
    setBusy(true);
    try {
      const safeTitle = (docTitle || 'Dokumen_Alamudin').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
      const fileName = `${safeTitle}.${format}`;
      const payload = {
        title: docTitle,
        body: docBody,
        letterhead: customLetterhead,
        includeLetterhead,
        tableData: includeTable && tableRows.length > 0 ? tableRows : undefined,
      };

      const blob =
        format === 'docx'
          ? await buildDocxBlob(payload)
          : buildTextPdfBlob(payload);

      setOutput({ blob, fileName, mimeType: blob.type });
      onRecordHistory({
        id: `hist_${Date.now()}`,
        fileName,
        module: 'word',
        action: `Buat Dokumen ${format.toUpperCase()}`,
        format,
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
        blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
        mimeType: blob.type,
      });
      onNotify('success', `Dokumen ${format.toUpperCase()} Siap Diunduh`);
    } catch (err) {
      onNotify('error', 'Ekspor Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAsTemplate = () => {
    if (!newTemplateName.trim()) {
      onNotify('error', 'Nama Template Kosong', 'Masukkan nama template pribadi terlebih dahulu.');
      return;
    }
    const updated = saveWordTemplate({
      id: `tpl_${Date.now()}`,
      name: newTemplateName.trim(),
      category: 'Pribadi',
      title: docTitle,
      body: docBody,
      createdAt: new Date().toISOString(),
    });
    setSavedTemplates(updated);
    setNewTemplateName('');
    onNotify('success', 'Template Pribadi Disimpan');
  };

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Templates & Import */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Impor File Word (.docx)
            </h2>
            <div className="mt-3">
              <DropZone
                accept=".docx"
                title="Buka Dokumen DOCX"
                subtitle="Sunting teks DOCX dan ekspor ulang ke Word atau PDF"
                onFilesSelected={(files) => files[0] && void handleImportDocx(files[0])}
                onOpenDrivePicker={onOpenDrivePicker}
                driveConnected={driveConnected}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Template Dokumen Profesional
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {BUILTIN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="rounded-xl border border-slate-200 px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:border-indigo-500 hover:bg-indigo-50/50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {tpl.category}
                </button>
              ))}
            </div>

            {savedTemplates.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500">Template Tersimpan</p>
                <div className="mt-2 space-y-1.5">
                  {savedTemplates.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() => {
                          setDocTitle(t.title);
                          setDocBody(t.body);
                        }}
                        className="truncate font-medium text-slate-800 hover:underline dark:text-slate-200"
                      >
                        {t.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSavedTemplates(deleteWordTemplate(t.id))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <input
                type="text"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="Nama template baru..."
                className="flex-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={handleSaveAsTemplate}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Simpan
              </button>
            </div>
          </div>
        </div>

        {/* Right: Editor, Kop Surat, Table, AI, Preview */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            {/* AI Draft Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={`Instruksi AI untuk ${aiDocType} (misal: "Buatkan surat undangan rapat anggaran hari Jumat pukul 09.00")`}
                className="min-w-[200px] flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAiGenerate()}
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600 whitespace-nowrap"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Susun dengan AI</span>
              </button>
            </div>

            {/* Letterhead Config */}
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeLetterhead}
                  onChange={(e) => setIncludeLetterhead(e.target.checked)}
                />
                Sertakan Kop Surat Resmi di Bagian Atas Dokumen
              </label>
              {includeLetterhead && (
                <div className="grid gap-2 sm:grid-cols-3 pt-1">
                  <input
                    type="text"
                    value={customLetterhead.organizationName}
                    onChange={(e) =>
                      setCustomLetterhead({ ...customLetterhead, organizationName: e.target.value })
                    }
                    placeholder="Nama Instansi"
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={customLetterhead.address}
                    onChange={(e) =>
                      setCustomLetterhead({ ...customLetterhead, address: e.target.value })
                    }
                    placeholder="Alamat"
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={customLetterhead.contact}
                    onChange={(e) =>
                      setCustomLetterhead({ ...customLetterhead, contact: e.target.value })
                    }
                    placeholder="Kontak / Email"
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
            </div>

            {/* Title & Body */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Judul Dokumen
                </label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Isi Dokumen (Gunakan # untuk subjudul dan - untuk poin daftar)
                </label>
                <textarea
                  rows={12}
                  value={docBody}
                  onChange={(e) => setDocBody(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Optional Auto Table */}
            <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={includeTable}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIncludeTable(next);
                      if (next && tableRows.length === 0) {
                        setTableRows([
                          ['No', 'Uraian', 'Keterangan'],
                          ['1', 'Item Pertama', 'Lengkap'],
                        ]);
                      }
                    }}
                  />
                  <Table2 className="h-3.5 w-3.5" />
                  Sisipkan Tabel Otomatis ke Dokumen
                </label>
                {includeTable && (
                  <button
                    type="button"
                    onClick={() =>
                      setTableRows((prev) => [
                        ...prev,
                        new Array(prev[0]?.length || 3).fill(''),
                      ])
                    }
                    className="rounded border border-slate-300 px-2 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    + Baris Tabel
                  </button>
                )}
              </div>

              {includeTable && tableRows.length > 0 && (
                <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs">
                    <tbody>
                      {tableRows.map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === 0 ? 'bg-indigo-600 text-white font-semibold' : ''}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="border border-slate-200 p-0 dark:border-slate-800">
                              <input
                                type="text"
                                value={cell}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setTableRows((prev) =>
                                    prev.map((r, ri) =>
                                      ri === rIdx ? r.map((c, ci) => (ci === cIdx ? v : c)) : r
                                    )
                                  );
                                }}
                                className="w-full bg-transparent px-2.5 py-1.5 focus:outline-none"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExport('docx')}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                <FileText className="h-4 w-4" />
                <span>Ekspor Word (.docx)</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExport('pdf')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <span>Ekspor ke PDF (.pdf)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
