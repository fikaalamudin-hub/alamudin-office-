import { ModuleId } from '../types/office';

export interface ToolCatalogItem {
  id: string;
  moduleId: ModuleId;
  moduleName: string;
  title: string;
  description: string;
  keywords: string[];
}

export const MODULE_LABELS: Record<ModuleId, string> = {
  dashboard: 'Beranda Dashboard',
  pdf: 'PDF Tool Center',
  excel: 'Excel & Spreadsheet',
  word: 'Word & Dokumen',
  powerpoint: 'PowerPoint & Presentasi',
  'ai-writing': 'AI Writing Assistant',
  campus: 'Tugas Kampus',
  'office-admin': 'Administrasi Kantor',
  'image-converter': 'Konverter Gambar & OCR',
  'ai-analyzer': 'AI Document Analyzer',
  'google-drive': 'Google Drive',
  'github-gas': 'GitHub & Apps Script',
  settings: 'Pengaturan Pribadi',
};

export const TOOLS_CATALOG: ToolCatalogItem[] = [
  { id: 'pdf-merge', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Gabung PDF', description: 'Satukan beberapa file PDF menjadi satu dokumen berurutan.', keywords: ['merge', 'pdf', 'satukan', 'gabung'] },
  { id: 'pdf-split', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Pisah, Hapus, Urut & Putar Halaman PDF', description: 'Kelola halaman PDF secara visual: pisah, hapus, ubah urutan, dan putar.', keywords: ['split', 'delete', 'rotate', 'reorder', 'halaman'] },
  { id: 'pdf-compress', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Kompres Ukuran PDF', description: 'Perkecil ukuran PDF dengan pengaturan kualitas gambar halaman.', keywords: ['kompres', 'kecilkan', 'ukuran', 'pdf'] },
  { id: 'pdf-watermark', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Watermark, Nomor Halaman & Tanda Tangan', description: 'Tambahkan teks watermark, nomor halaman otomatis, dan gambar tanda tangan.', keywords: ['watermark', 'ttd', 'signature', 'nomor halaman'] },
  { id: 'pdf-convert', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Konversi PDF ↔ Word, Excel & Gambar', description: 'Ubah PDF ke DOCX, XLSX, JPG/PNG, atau gambar ke PDF.', keywords: ['word', 'excel', 'jpg', 'png', 'konversi'] },
  { id: 'pdf-protect', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Proteksi & Buka PDF Berizin', description: 'Tambahkan password pada PDF atau buka PDF yang memiliki izin edit.', keywords: ['password', 'proteksi', 'kunci', 'unlock'] },
  { id: 'pdf-ocr', moduleId: 'pdf', moduleName: 'PDF Tool Center', title: 'Ekstrak Teks & OCR PDF Scan', description: 'Baca teks PDF dan jalankan OCR untuk dokumen hasil pindai.', keywords: ['ocr', 'scan', 'ekstrak teks'] },

  { id: 'excel-editor', moduleId: 'excel', moduleName: 'Excel & Spreadsheet', title: 'Editor & Pembersih Data XLS/XLSX/CSV', description: 'Buat, baca, edit tabel, hapus duplikat, urutkan, filter, dan format angka.', keywords: ['excel', 'xlsx', 'csv', 'duplikat', 'filter', 'sort'] },
  { id: 'excel-merge', moduleId: 'excel', moduleName: 'Excel & Spreadsheet', title: 'Gabung File/Sheet & Pisah Kategori', description: 'Gabungkan beberapa file atau sheet Excel, atau pisah per kategori kolom.', keywords: ['gabung sheet', 'pisah kategori', 'merge excel'] },
  { id: 'excel-finance', moduleId: 'excel', moduleName: 'Excel & Spreadsheet', title: 'Rekap Keuangan, Grafik & Statistik', description: 'Hitung total, rata-rata, persentase, saldo otomatis, dan buat diagram.', keywords: ['keuangan', 'saldo', 'grafik', 'diagram', 'total'] },
  { id: 'excel-ai', moduleId: 'excel', moduleName: 'Excel & Spreadsheet', title: 'Asisten Rumus Excel AI', description: 'Buat dan pahami formula Excel dari instruksi bahasa sehari-hari.', keywords: ['rumus', 'formula', 'vlookup', 'xlookup', 'sumifs'] },

  { id: 'word-templates', moduleId: 'word', moduleName: 'Word & Dokumen', title: 'Pembuat Surat & Dokumen Profesional', description: 'Template surat resmi, undangan, tugas, keterangan, notulen, berita acara, proposal, memo, dan daftar hadir.', keywords: ['surat', 'docx', 'notulen', 'proposal', 'memo', 'kop surat'] },
  { id: 'word-edit', moduleId: 'word', moduleName: 'Word & Dokumen', title: 'Baca & Edit DOCX ke Word/PDF', description: 'Impor file DOCX yang sudah ada, sunting, dan ekspor ke DOCX atau PDF.', keywords: ['edit docx', 'word ke pdf', 'mammoth'] },

  { id: 'pptx-builder', moduleId: 'powerpoint', moduleName: 'PowerPoint & Presentasi', title: 'Generator Presentasi PPTX & PDF', description: 'Susun slide profesional dari materi teks atau dokumen PDF dan ekspor PPTX/PDF.', keywords: ['pptx', 'slide', 'presentasi', 'powerpoint'] },

  { id: 'ai-write', moduleId: 'ai-writing', moduleName: 'AI Writing Assistant', title: 'Asisten Penulisan Kantor & Ilmiah', description: 'Tulis artikel, rapikan kalimat, perbaiki tata bahasa, terjemahkan, abstrak, dan ubah gaya bahasa.', keywords: ['ai', 'menulis', 'ringkas', 'terjemah', 'formal', 'makalah'] },

  { id: 'campus-suite', moduleId: 'campus', moduleName: 'Tugas Kampus', title: 'Asisten Tugas Kuliah & Penelitian', description: 'Kerangka makalah, proposal penelitian, soal latihan, tabel riset, dan format daftar pustaka terverifikasi.', keywords: ['kuliah', 'mahasiswa', 'skripsi', 'daftar pustaka', 'makalah'] },

  { id: 'office-suite', moduleId: 'office-admin', moduleName: 'Administrasi Kantor', title: 'Administrasi, Absensi, Inventaris & Surat', description: 'Kelola laporan harian/bulanan, rekap absensi, kas kantor, inventaris, jadwal, dan agenda surat.', keywords: ['absensi', 'inventaris', 'surat masuk', 'jadwal', 'kas'] },

  { id: 'img-convert', moduleId: 'image-converter', moduleName: 'Konverter Gambar & OCR', title: 'Konversi, Kompres, Resize & OCR Gambar', description: 'Ubah JPG/PNG/WebP, perkecil ukuran, gabungkan gambar, dan ambil teks dengan OCR.', keywords: ['jpg', 'png', 'kompres gambar', 'resize', 'ocr'] },

  { id: 'ai-analyze', moduleId: 'ai-analyzer', moduleName: 'AI Document Analyzer', title: 'Analisis Dokumen Cerdas (PDF/Word/Excel/Gambar)', description: 'Ringkas, cari poin penting, temukan inkonsistensi, atau ubah dokumen menjadi tabel dan slide.', keywords: ['analisis', 'ringkas dokumen', 'ekstrak tabel'] },

  { id: 'drive-sync', moduleId: 'google-drive', moduleName: 'Google Drive', title: 'Penyimpanan Cloud Google Drive', description: 'Buka file dari Drive atau simpan dokumen hasil kerja langsung ke Drive Anda.', keywords: ['google drive', 'cloud', 'simpan'] },
  { id: 'github-gas-guide', moduleId: 'github-gas', moduleName: 'GitHub & Apps Script', title: 'Kit Sinkronisasi GitHub & Google Apps Script', description: 'Unduh template Code.gs, appsscript.json, .gitignore, dan panduan clasp untuk smart-office-campus.', keywords: ['github', 'clasp', 'gas', 'google apps script'] },
];
