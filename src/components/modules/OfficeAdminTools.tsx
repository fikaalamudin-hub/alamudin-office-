import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Plus, Trash2 } from 'lucide-react';
import {
  blobToBase64,
  buildStyledXlsxBlob,
  buildTextPdfBlob,
} from '../../services/documentGenerators';
import { loadOfficeAdminDb, saveOfficeAdminDb } from '../../services/storageService';
import { HistoryRecord, LetterheadConfig } from '../../types/office';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

type AdminSection =
  | 'laporan'
  | 'absensi'
  | 'keuangan'
  | 'inventaris'
  | 'jadwal'
  | 'surat';

interface OfficeAdminToolsProps {
  letterhead: LetterheadConfig;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const SECTION_CONFIG: Record<
  AdminSection,
  { label: string; columns: string[]; defaultRows: string[][] }
> = {
  laporan: {
    label: 'Laporan Harian / Bulanan',
    columns: ['Tanggal', 'Periode', 'Unit Kerja', 'Uraian Kegiatan', 'Status'],
    defaultRows: [
      ['2026-12-03', 'Harian', 'Administrasi', 'Pengarsipan surat masuk dan rekap absensi', 'Selesai'],
    ],
  },
  absensi: {
    label: 'Rekap Absensi',
    columns: ['Tanggal', 'Nama Pegawai', 'Jabatan', 'Status (Hadir/Izin/Sakit/Alpha)', 'Catatan'],
    defaultRows: [
      ['2026-12-03', 'Ahmad Fauzi', 'Staf Administrasi', 'Hadir', 'Tepat waktu'],
      ['2026-12-03', 'Siti Rahma', 'Keuangan', 'Hadir', 'Tepat waktu'],
    ],
  },
  keuangan: {
    label: 'Keuangan Sederhana',
    columns: ['Tanggal', 'Uraian Transaksi', 'Pemasukan (Rp)', 'Pengeluaran (Rp)', 'Keterangan'],
    defaultRows: [
      ['2026-12-01', 'Kas Awal Bulan', '5000000', '0', 'Saldo awal'],
      ['2026-12-03', 'Pembelian Kertas A4 & Tinta', '0', '350000', 'Nota terlampir'],
    ],
  },
  inventaris: {
    label: 'Daftar Inventaris',
    columns: ['Kode Barang', 'Nama Aset', 'Jumlah', 'Kondisi', 'Lokasi'],
    defaultRows: [
      ['INV-001', 'Laptop Operasional', '2', 'Baik', 'Ruang Administrasi'],
      ['INV-002', 'Printer LaserJet', '1', 'Baik', 'Ruang Cetak'],
    ],
  },
  jadwal: {
    label: 'Jadwal Kegiatan',
    columns: ['Tanggal', 'Waktu', 'Nama Kegiatan', 'Penanggung Jawab', 'Lokasi'],
    defaultRows: [
      ['2026-12-07', '09:00 WIB', 'Rapat Evaluasi Mingguan', 'Koordinator', 'Ruang Rapat'],
    ],
  },
  surat: {
    label: 'Surat Masuk & Keluar',
    columns: ['Jenis (Masuk/Keluar)', 'Nomor Surat', 'Tanggal', 'Instansi Terkait', 'Perihal'],
    defaultRows: [
      ['Masuk', '014/EXT/XI/2026', '2026-12-01', 'Dinas Terkait', 'Undangan Sosialisasi'],
      ['Keluar', '001/ADM/XII/2026', '2026-12-03', 'Mitra Kerja', 'Pemberitahuan Jadwal'],
    ],
  },
};

export const OfficeAdminTools: React.FC<OfficeAdminToolsProps> = ({
  letterhead,
  onRecordHistory,
  onNotify,
}) => {
  const [section, setSection] = useState<AdminSection>('absensi');
  const [rows, setRows] = useState<string[][]>(() =>
    loadOfficeAdminDb('absensi', SECTION_CONFIG.absensi.defaultRows)
  );
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    setRows(loadOfficeAdminDb(section, SECTION_CONFIG[section].defaultRows));
  }, [section]);

  const updateRows = (next: string[][]) => {
    setRows(next);
    saveOfficeAdminDb(section, next);
  };

  const columns = SECTION_CONFIG[section].columns;

  const summary = useMemo(() => {
    if (section === 'keuangan') {
      const masuk = rows.reduce((s, r) => s + (Number(r[2]?.replace(/[^0-9.-]/g, '')) || 0), 0);
      const keluar = rows.reduce((s, r) => s + (Number(r[3]?.replace(/[^0-9.-]/g, '')) || 0), 0);
      return `Masuk: Rp ${new Intl.NumberFormat('id-ID').format(masuk)} · Keluar: Rp ${new Intl.NumberFormat('id-ID').format(keluar)} · Saldo: Rp ${new Intl.NumberFormat('id-ID').format(masuk - keluar)}`;
    }
    if (section === 'absensi') {
      const hadir = rows.filter((r) => /hadir/i.test(r[3] || '')).length;
      return `Total entri: ${rows.length} · Hadir: ${hadir}`;
    }
    return `Total entri tercatat: ${rows.length}`;
  }, [section, rows]);

  const handleExport = async (format: 'xlsx' | 'pdf') => {
    const title = SECTION_CONFIG[section].label;
    const fileName = `${title.replace(/[^\w\s]/g, '').replace(/\s+/g, '_')}.${format}`;
    const fullTable = [columns, ...rows];

    const blob =
      format === 'xlsx'
        ? await buildStyledXlsxBlob([{ name: title.slice(0, 28), rows: fullTable }])
        : buildTextPdfBlob({
            title,
            body: summary,
            letterhead,
            includeLetterhead: true,
            tableData: fullTable,
          });

    setOutput({ blob, fileName, mimeType: blob.type });
    onRecordHistory({
      id: `hist_${Date.now()}`,
      fileName,
      module: 'office-admin',
      action: title,
      format,
      sizeBytes: blob.size,
      createdAt: new Date().toISOString(),
      blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
      mimeType: blob.type,
    });
    onNotify('success', `Rekap ${title} Diekspor (${format.toUpperCase()})`);
  };

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {(Object.keys(SECTION_CONFIG) as AdminSection[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              section === key
                ? 'bg-[#0B1F3A] text-white dark:bg-indigo-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {SECTION_CONFIG[key].label}
          </button>
        ))}
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Briefcase className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {SECTION_CONFIG[section].label}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">{summary}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateRows([...rows, new Array(columns.length).fill('')])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Baris
            </button>
            <button
              type="button"
              onClick={() => void handleExport('xlsx')}
              className="rounded-lg bg-[#0B1F3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
            >
              Ekspor Excel
            </button>
            <button
              type="button"
              onClick={() => void handleExport('pdf')}
              className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
            >
              Ekspor PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead className="bg-[#0B1F3A] text-white">
              <tr>
                <th className="w-10 px-2 py-2.5 text-center font-mono">#</th>
                {columns.map((col) => (
                  <th key={col} className="min-w-[140px] px-3 py-2.5 text-left font-semibold">
                    {col}
                  </th>
                ))}
                <th className="w-12 px-2 py-2.5 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-2 py-1.5 text-center font-mono text-slate-400 tabular-nums">
                    {rIdx + 1}
                  </td>
                  {columns.map((_, cIdx) => (
                    <td key={cIdx} className="p-0">
                      <input
                        type="text"
                        value={row[cIdx] ?? ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          updateRows(
                            rows.map((r, ri) =>
                              ri === rIdx ? r.map((c, ci) => (ci === cIdx ? v : c)) : r
                            )
                          );
                        }}
                        className="w-full bg-transparent px-3 py-2 text-slate-800 focus:bg-indigo-50/50 focus:outline-none dark:text-slate-200 dark:focus:bg-indigo-950/30"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => updateRows(rows.filter((_, i) => i !== rIdx))}
                      className="rounded p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
