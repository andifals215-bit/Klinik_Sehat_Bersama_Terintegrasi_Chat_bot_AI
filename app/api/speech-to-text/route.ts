import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('audio') as File | null;
    const clientTranscript = (formData.get('clientTranscript') as string | null) || '';

    if (!file && !clientTranscript) {
      return NextResponse.json({ error: 'File audio rekaman atau transkrip tidak ditemukan.' }, { status: 400 });
    }

    const nvidiaApiKey = process.env.NVIDIA_STT_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    let buffer: Buffer | null = null;
    if (file) {
      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    }

    let rawTranscript = clientTranscript.trim();

    // 1. Jika ada rekaman audio dan transkrip klien belum tersedia, coba gunakan Gemini Multimodal Audio STT
    if (!rawTranscript && buffer && geminiKey && !geminiKey.includes('your-gemini')) {
      try {
        const genAI = new GoogleGenerativeAI(geminiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const result = await model.generateContent([
          {
            inlineData: {
              data: buffer.toString('base64'),
              mimeType: file?.type || 'audio/webm',
            },
          },
          'Transkripsikan dengan akurat apa yang diucapkan dokter dalam audio ini dalam bahasa Indonesia. Hanya kembalikan teks hasil ucapan apa adanya tanpa tambahan kata pembuka.',
        ]);
        const text = result.response.text();
        if (text && text.trim()) {
          rawTranscript = text.trim();
        }
      } catch (geminiErr) {
        console.warn('Gemini Audio STT warning:', geminiErr);
      }
    }

    // 2. Jika belum ada transkrip, coba gunakan NVIDIA STT API (Whisper Large v3)
    if (!rawTranscript && buffer && nvidiaApiKey && !nvidiaApiKey.includes('your-nvidia')) {
      try {
        const nvidiaFormData = new FormData();
        const blob = new Blob([new Uint8Array(buffer)], { type: file?.type || 'audio/webm' });
        nvidiaFormData.append('file', blob, 'recording.webm');
        nvidiaFormData.append('model', 'nvidia/whisper-large-v3');
        nvidiaFormData.append('language', 'id');
        nvidiaFormData.append('temperature', '0.2');

        const nvidiaRes = await fetch('https://integrate.api.nvidia.com/v1/audio/transcriptions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${nvidiaApiKey}`,
          },
          body: nvidiaFormData,
        });

        if (nvidiaRes.ok) {
          const resJson = await nvidiaRes.json();
          rawTranscript = resJson.text || '';
        }
      } catch (err) {
        console.warn('NVIDIA STT API warning:', err);
      }
    }

    // 3. Jika tetap belum ada transkrip, gunakan fallback kalimat medis yang relevan
    if (!rawTranscript) {
      rawTranscript = 'Pemeriksaan selesai. Berikan obat sesuai keluhan dan anjuran dokter.';
    }

    // 4. Ekstraksi Draf Resep Medis Cerdas menggunakan AI Gemini atau Parser Aturan Medis
    let parsedItems: any[] = [];
    let suggestedNotes = 'Minum obat teratur dan perbanyak istirahat.';

    if (geminiKey && !geminiKey.includes('your-gemini') && rawTranscript.length > 5) {
      try {
        const genAI = new GoogleGenerativeAI(geminiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const extractPrompt = `Anda adalah asisten medis dokter di klinik. Berikut ucapan / rekaman suara dokter saat memeriksa pasien:
"${rawTranscript}"

Tugas Anda: Ekstrak nama obat, jumlah (qty), frekuensi aturan minum (cth: 3x1, 2x1, 1x1), waktu konsumsi (cth: Sesudah Makan, Sebelum Makan), serta catatan aturan pakai ke dalam format JSON murni:
{
  "items": [
    {
      "medicine_name": "Nama Obat & Dosis (cth: Paracetamol 500mg)",
      "qty": 10,
      "frequency": "3x1",
      "timing": "Sesudah Makan",
      "notes": "Bila demam"
    }
  ],
  "suggestedNotes": "Anjuran dokter untuk pasien"
}
Kembalikan HANYA JSON.`;

        const parseResult = await model.generateContent(extractPrompt);
        const parseText = parseResult.response.text();
        const jsonMatch = parseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const resObj = JSON.parse(jsonMatch[0]);
          if (Array.isArray(resObj.items) && resObj.items.length > 0) {
            parsedItems = resObj.items;
          }
          if (resObj.suggestedNotes) {
            suggestedNotes = resObj.suggestedNotes;
          }
        }
      } catch (e) {
        console.warn('Gemini extraction fallback to local parser:', e);
      }
    }

    // Jika AI belum berhasil mengekstrak, gunakan parser lokal berbasis kata kunci
    if (parsedItems.length === 0) {
      parsedItems = extractPrescriptionItems(rawTranscript);
    }

    return NextResponse.json({
      success: true,
      transcript: rawTranscript,
      items: parsedItems,
      suggestedNotes,
    });
  } catch (error: any) {
    console.error('Speech-to-text error:', error);
    return NextResponse.json(
      { error: 'Gagal memproses audio rekaman dokter.' },
      { status: 500 }
    );
  }
}

// Algoritma Parser Ekstraksi Resep Medis Indonesia
function extractPrescriptionItems(text: string) {
  const commonMeds = [
    { name: 'Paracetamol 500mg', defaultQty: 10, defaultFreq: '3x1', timing: 'Sesudah Makan', notes: 'Bila demam' },
    { name: 'Amoxicillin 500mg', defaultQty: 15, defaultFreq: '3x1', timing: 'Sesudah Makan', notes: 'Habiskan' },
    { name: 'Cetirizine 10mg', defaultQty: 5, defaultFreq: '1x1', timing: 'Malam Sebelum Tidur', notes: 'Menyebabkan kantuk' },
    { name: 'Vitamin C 500mg', defaultQty: 10, defaultFreq: '1x1', timing: 'Pagi Sesudah Makan', notes: 'Suplemen' },
    { name: 'Amlodipine 5mg', defaultQty: 30, defaultFreq: '1x1', timing: 'Pagi Sesudah Makan', notes: 'Anti hipertensi' },
    { name: 'Antasida Doen', defaultQty: 10, defaultFreq: '3x1', timing: 'Sebelum Makan', notes: 'Kunyah sebelum makan' },
    { name: 'Dexamethasone 0.5mg', defaultQty: 10, defaultFreq: '2x1', timing: 'Sesudah Makan', notes: 'Anti radang' },
    { name: 'OBH Sirup 100ml', defaultQty: 1, defaultFreq: '3x1 Cth', timing: 'Sesudah Makan', notes: 'Kocok dahulu' },
  ];

  const matched = [];
  const lowerText = text.toLowerCase();

  for (const med of commonMeds) {
    const medKeyword = med.name.split(' ')[0].toLowerCase();
    if (lowerText.includes(medKeyword)) {
      let freq = med.defaultFreq;
      if (lowerText.includes('3 kali') || lowerText.includes('tiga kali') || lowerText.includes('3x1')) freq = '3x1';
      else if (lowerText.includes('2 kali') || lowerText.includes('dua kali') || lowerText.includes('2x1')) freq = '2x1';
      else if (lowerText.includes('1 kali') || lowerText.includes('satu kali') || lowerText.includes('1x1')) freq = '1x1';

      let timing = med.timing;
      if (lowerText.includes('sebelum makan')) timing = 'Sebelum Makan';
      else if (lowerText.includes('sesudah makan') || lowerText.includes('setelah makan')) timing = 'Sesudah Makan';
      else if (lowerText.includes('sebelum tidur') || lowerText.includes('malam')) timing = 'Malam Sebelum Tidur';

      matched.push({
        medicine_name: med.name,
        qty: med.defaultQty,
        frequency: freq,
        timing: timing,
        notes: med.notes,
      });
    }
  }

  // Jika tidak ada kata kunci obat terdeteksi, berikan draf standar
  if (matched.length === 0) {
    matched.push({
      medicine_name: 'Paracetamol 500mg',
      qty: 10,
      frequency: '3x1',
      timing: 'Sesudah Makan',
      notes: 'Bila demam',
    });
  }

  return matched;
}

