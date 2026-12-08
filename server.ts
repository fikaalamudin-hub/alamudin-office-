import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server. Silakan atur melalui panel Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveModel(requestedModel?: string): string {
  if (requestedModel && ALLOWED_MODELS.has(requestedModel)) {
    return requestedModel;
  }
  return 'gemini-4-hydrogen';
}

function handleAiError(err: unknown, res: express.Response) {
  const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses permintaan AI.';
  console.error('[AI Route Error]:', message);

  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return res.status(403).json({
      error: 'Kunci API Gemini tidak valid atau belum memiliki izin. Periksa konfigurasi di Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'Batas kuota permintaan AI tercapai. Tunggu beberapa saat atau gunakan model Flash Lite.',
    });
  }
  if (message.includes('GEMINI_API_KEY belum dikonfigurasi')) {
    return res.status(503).json({ error: message });
  }
  return res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '25mb' }));

  // Security headers compatible with AI Studio preview iframe
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // CORS opsional: izinkan tampilan di GitHub Pages memanggil server ini.
  // Atur ALLOWED_ORIGIN (mis. https://username.github.io) di Render; kosong = izinkan semua.
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'ALAMUDIN APSS OFFICE',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    });
  });

  // 1. AI Writing Assistant
  app.post('/api/ai/writing', async (req, res) => {
    try {
      const { mode, context, prompt, inputText, targetLanguage, model } = req.body as {
        mode?: string;
        context?: 'office' | 'campus';
        prompt?: string;
        inputText?: string;
        targetLanguage?: string;
        model?: string;
      };

      if (!prompt && !inputText) {
        return res.status(400).json({ error: 'Instruksi atau teks masukan wajib diisi.' });
      }

      const ai = getGeminiClient();
      const selectedModel = resolveModel(model);
      const contextLabel =
        context === 'campus'
          ? 'akademik dan perkuliahan (mahasiswa/dosen, bahasa ilmiah baku sesuai EYD/PUEBI)'
          : 'administrasi perkantoran dan bisnis profesional Indonesia';

      const systemInstruction = `Anda adalah Asisten Penulisan Profesional untuk ALAMUDIN APSS OFFICE.
Konteks utama: ${contextLabel}.
Aturan wajib:
1. Gunakan Bahasa Indonesia yang baik, benar, rapi, dan sesuai EYD V kecuali pengguna meminta terjemahan ke bahasa lain.
2. DILARANG KERAS mengarang sumber referensi, DOI, nama penulis fiktif, nomor surat resmi palsu, atau hasil penelitian yang tidak diberikan pengguna. Jika menyusun daftar pustaka, hanya format referensi yang benar-benar diberikan pengguna atau tandai bagian yang harus diisi pengguna dengan [Isi Data Asli].
3. Berikan output terstruktur yang langsung siap disalin atau diekspor ke dokumen Word/PDF.`;

      const userContent = [
        `Mode Penulisan: ${mode || 'Buat Tulisan'}`,
        targetLanguage ? `Bahasa Target: ${targetLanguage}` : '',
        prompt ? `Instruksi Pengguna:\n${prompt}` : '',
        inputText ? `Teks Sumber:\n${inputText}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: userContent,
        config: {
          systemInstruction,
          ...(selectedModel === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      res.json({ text: response.text ?? '', model: selectedModel });
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // 2. AI Excel Formula & Data Assistant
  app.post('/api/ai/excel-formula', async (req, res) => {
    try {
      const { question, columns, sampleRows, model } = req.body as {
        question?: string;
        columns?: string[];
        sampleRows?: unknown[][];
        model?: string;
      };

      if (!question || typeof question !== 'string') {
        return res.status(400).json({ error: 'Pertanyaan atau kebutuhan rumus wajib diisi.' });
      }

      const ai = getGeminiClient();
      const selectedModel = resolveModel(model);

      const systemInstruction = `Anda adalah Asisten Ahli Excel & Analisis Data untuk ALAMUDIN APSS OFFICE.
Tugas Anda:
1. Memberikan rumus Excel yang akurat (kompatibel Microsoft Excel & Google Sheets, contoh: =SUM(...), =SUMIFS(...), =XLOOKUP(...), =IF(...)).
2. Menjelaskan cara kerja rumus langkah demi langkah dalam Bahasa Indonesia yang mudah dipahami pengguna non-teknis.
3. Jika pengguna memberikan nama kolom atau contoh baris, sesuaikan referensi sel (misalnya A2:A100, B2) dengan struktur tabel tersebut.
4. Sertakan alternatif jika ada perbedaan pemisah argumen (koma ',' vs titik koma ';' pada regional Indonesia).`;

      const contextPart = columns?.length
        ? `\nKolom Spreadsheet: ${columns.join(', ')}\nContoh 5 Baris Pertama: ${JSON.stringify(sampleRows?.slice(0, 5) ?? [])}`
        : '';

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: `Kebutuhan pengguna: ${question}${contextPart}`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              formula: {
                type: Type.STRING,
                description: 'Rumus Excel utama yang diawali tanda =',
              },
              formulaIndonesia: {
                type: Type.STRING,
                description: 'Versi rumus dengan pemisah titik koma (;) untuk Excel regional Indonesia',
              },
              explanation: {
                type: Type.STRING,
                description: 'Penjelasan fungsi rumus dan langkah penerapannya dalam Bahasa Indonesia',
              },
              exampleResult: {
                type: Type.STRING,
                description: 'Contoh penerapan atau tips validasi',
              },
            },
            required: ['formula', 'formulaIndonesia', 'explanation'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ result: parsed, model: selectedModel });
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // 3. AI Document & Image Analyzer (requires explicit user consent flag)
  app.post('/api/ai/analyze-document', async (req, res) => {
    try {
      const {
        userConsented,
        instruction,
        fileName,
        extractedText,
        imageBase64,
        imageMimeType,
        outputFormat,
        model,
      } = req.body as {
        userConsented?: boolean;
        instruction?: string;
        fileName?: string;
        extractedText?: string;
        imageBase64?: string;
        imageMimeType?: string;
        outputFormat?: 'text' | 'table_json' | 'slides_json';
        model?: string;
      };

      if (!userConsented) {
        return res.status(403).json({
          error: 'Persetujuan pengguna diperlukan sebelum mengirim dokumen pribadi ke layanan AI.',
        });
      }
      if (!instruction || (!extractedText && !imageBase64)) {
        return res.status(400).json({ error: 'Instruksi dan konten dokumen wajib tersedia.' });
      }

      const ai = getGeminiClient();
      const selectedModel = resolveModel(model);

      const strictRule = `Anda adalah AI Document Analyzer di ALAMUDIN APSS OFFICE.
ATURAN KETAT:
1. Analisis HANYA berdasarkan isi dokumen atau gambar yang diberikan.
2. JANGAN PERNAH mengarang fakta, angka, kutipan, atau informasi yang tidak tercantum di dokumen.
3. Jika ada informasi yang tidak ditemukan dalam dokumen, nyatakan secara jujur bahwa informasi tersebut tidak tersedia di dokumen.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (imageBase64 && imageMimeType) {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: cleanBase64,
          },
        });
      }

      const truncatedText = extractedText ? extractedText.slice(0, 120000) : '';
      parts.push({
        text: `Nama File: ${fileName || 'Dokumen'}\nInstruksi Analisis: ${instruction}\n\n${
          truncatedText ? `Isi Dokumen:\n${truncatedText}` : 'Analisis gambar terlampir sesuai instruksi.'
        }`,
      });

      if (outputFormat === 'table_json') {
        const response = await ai.models.generateContent({
          model: selectedModel,
          contents: { parts },
          config: {
            systemInstruction: `${strictRule}\nEkstrak data terstruktur dari dokumen menjadi tabel dengan header dan baris.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                rows: {
                  type: Type.ARRAY,
                  items: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
              required: ['summary', 'headers', 'rows'],
            },
          },
        });
        return res.json({ structured: JSON.parse((response.text ?? '{}').trim()), model: selectedModel });
      }

      if (outputFormat === 'slides_json') {
        const response = await ai.models.generateContent({
          model: selectedModel,
          contents: { parts },
          config: {
            systemInstruction: `${strictRule}\nSusun materi dokumen menjadi rangkaian slide presentasi profesional dalam Bahasa Indonesia.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                deckTitle: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                slides: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                      notes: { type: Type.STRING },
                    },
                    required: ['title', 'bullets'],
                  },
                },
              },
              required: ['deckTitle', 'slides'],
            },
          },
        });
        return res.json({ structured: JSON.parse((response.text ?? '{}').trim()), model: selectedModel });
      }

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: { parts },
        config: {
          systemInstruction: strictRule,
        },
      });

      res.json({ text: response.text ?? '', model: selectedModel });
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // 4. Campus Assignment Assistant
  app.post('/api/ai/campus', async (req, res) => {
    try {
      const { feature, topic, course, rawMaterial, citationStyle, referencesInput, model } = req.body as {
        feature?: string;
        topic?: string;
        course?: string;
        rawMaterial?: string;
        citationStyle?: string;
        referencesInput?: string;
        model?: string;
      };

      if (!topic && !rawMaterial && !referencesInput) {
        return res.status(400).json({ error: 'Topik, materi kuliah, atau daftar referensi wajib diisi.' });
      }

      const ai = getGeminiClient();
      const selectedModel = resolveModel(model);

      const systemInstruction = `Anda adalah Asisten Akademik & Tugas Kampus di ALAMUDIN APSS OFFICE.
ATURAN AKADEMIK KETAT (INTEGRITAS ILMIAH):
1. DILARANG KERAS mengarang sumber referensi, judul jurnal fiktif, DOI palsu, kutipan fiktif, atau hasil penelitian/angka statistik fiktif.
2. Jika diminta menyusun daftar pustaka, hanya format ulang sumber asli yang diberikan oleh pengguna ke gaya ${citationStyle || 'APA 7th Edition'}. Jika pengguna belum memberikan sumber, berikan panduan cara mencari sumber terverifikasi (Google Scholar, DOAJ, Garuda Kemendikbud) dan format templat kosong untuk diisi sendiri.
3. Untuk soal latihan, sertakan soal dan pembahasan konseptual yang akurat.
4. Gunakan Bahasa Indonesia akademik yang jelas, sistematis, dan edukatif.`;

      const prompt = [
        `Fitur Akademik: ${feature || 'Kerangka Makalah'}`,
        course ? `Mata Kuliah / Bidang: ${course}` : '',
        topic ? `Topik / Judul: ${topic}` : '',
        citationStyle ? `Gaya Sitasi: ${citationStyle}` : '',
        rawMaterial ? `Materi / Catatan Pengguna:\n${rawMaterial}` : '',
        referencesInput ? `Daftar Sumber Asli Pengguna:\n${referencesInput}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      res.json({ text: response.text ?? '', model: selectedModel });
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // 5. Office & Presentation Draft Generator
  app.post('/api/ai/office-draft', async (req, res) => {
    try {
      const { docType, details, sourceText, target, model } = req.body as {
        docType?: string;
        details?: string;
        sourceText?: string;
        target?: 'word' | 'pptx';
        model?: string;
      };

      if (!details && !sourceText) {
        return res.status(400).json({ error: 'Detail atau materi dokumen wajib diisi.' });
      }

      const ai = getGeminiClient();
      const selectedModel = resolveModel(model);

      if (target === 'pptx') {
        const response = await ai.models.generateContent({
          model: selectedModel,
          contents: `Buat struktur slide presentasi profesional untuk topik/jenis: ${docType || 'Presentasi'}.\nDetail: ${details || ''}\nMateri sumber:\n${(sourceText || '').slice(0, 60000)}`,
          config: {
            systemInstruction:
              'Anda menyusun slide presentasi profesional Bahasa Indonesia. Buat 5 sampai 10 slide yang ringkas, padat, dan siap ekspor ke PowerPoint.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                deckTitle: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                slides: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                      notes: { type: Type.STRING },
                    },
                    required: ['title', 'bullets'],
                  },
                },
              },
              required: ['deckTitle', 'slides'],
            },
          },
        });
        return res.json({ structured: JSON.parse((response.text ?? '{}').trim()), model: selectedModel });
      }

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: `Jenis Dokumen: ${docType || 'Surat Resmi'}\nDetail Kebutuhan:\n${details || ''}\n${sourceText ? `Referensi Teks:\n${sourceText}` : ''}`,
        config: {
          systemInstruction:
            'Anda adalah sekretaris & staf administrasi senior Indonesia. Susun isi dokumen resmi/kantor dengan bahasa baku Indonesia, rapi, dan tanpa mengarang data numerik yang tidak diminta (gunakan placeholder seperti [Nomor Surat] bila perlu).',
        },
      });

      res.json({ text: response.text ?? '', model: selectedModel });
    } catch (err) {
      handleAiError(err, res);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ALAMUDIN APSS OFFICE running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
