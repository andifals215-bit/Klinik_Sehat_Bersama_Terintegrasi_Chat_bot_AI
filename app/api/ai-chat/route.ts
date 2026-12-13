import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import {
  getMedicalSandboxByPatient,
  addSharedInboxMessage,
  getSharedInbox,
  replyToSharedInbox,
  savePatientChatMessage,
} from '@/lib/db';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { randomUUID } from 'crypto';

// Kata kunci keluhan efek samping obat yang memicu eskalasi darurat medis (HIGH PRIORITY)
const DANGER_KEYWORDS = [
  'gatal', 'ruam', 'bengkak', 'sesak', 'mual', 'muntah', 'pusing',
  'alergi', 'keluhan', 'efek samping', 'merah', 'panas', 'nyeri dada',
  'pingsan', 'mata bengkak', 'bibir bengkak', 'kulit mengelupas', 'overdosis',
  'kejang', 'napas berat', 'tidak bisa bernafas', 'jantung berdebar',
  'diare', 'darah', 'mimisan', 'lemas sekali', 'tidak sadarkan diri',
];

// Kata kunci keluhan/pertanyaan intens yang memerlukan eskalasi NORMAL ke apoteker/admin
// Bukan darurat, tapi pasien butuh perhatian manusia (bukan hanya AI)
const ESCALATION_KEYWORDS = [
  'sakit', 'tidak sembuh', 'tetap sakit', 'masih sakit', 'makin parah',
  'semakin parah', 'tidak ada perubahan', 'tidak membaik', 'belum sembuh',
  'tambah parah', 'bertambah', 'tidak berkurang', 'kenapa masih',
  'kenapa tetap', 'obat tidak mempan', 'tidak bekerja', 'tidak ngefek',
  'sudah lama', 'berhari-hari', 'berminggu', 'kapan sembuh',
  'butuh bantuan', 'tolong', 'darurat', 'gawat', 'bahaya',
  'bicara dengan apoteker', 'bicara dengan dokter', 'hubungi dokter',
  'hubungi apoteker', 'mau konsultasi', 'perlu konsultasi',
  'demam tinggi', 'demam tidak turun', 'batuk darah', 'nyeri hebat',
  'susah tidur', 'insomnia', 'cemas', 'gelisah', 'depresi',
  'reaksi aneh', 'efek aneh', 'gejala baru', 'gejala tambahan',
  'tidak cocok', 'salah obat', 'dosis salah', 'terlalu banyak',
  'overdose', 'lupa minum', 'kelewatan', 'terlewat',
];

export async function POST(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Sesi tidak terautentikasi.' }, { status: 401 });
    }

    const user = await verifyJwt(token);
    if (!user || user.role !== 'pasien') {
      return NextResponse.json({ error: 'Akses ditolak. Fitur khusus pasien.' }, { status: 403 });
    }

    const { message } = await request.json();
    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Pesan tidak boleh kosong.' }, { status: 400 });
    }

    const lowerMsg = message.toLowerCase();
    const isDangerTriggered = DANGER_KEYWORDS.some((kw) => lowerMsg.includes(kw));
    const isEscalationTriggered = ESCALATION_KEYWORDS.some((kw) => lowerMsg.includes(kw));
    const needsEscalation = isDangerTriggered || isEscalationTriggered;

    // 1. Simpan pesan pasien ke riwayat chat persistent
    const userMsgId = randomUUID();
    const timeNow = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    savePatientChatMessage(user.userId, {
      id: userMsgId,
      sender: 'user',
      sender_name: user.fullName,
      text: message,
      time: timeNow,
      isDanger: isDangerTriggered,
      created_at: new Date().toISOString(),
    });

    let escalated = false;
    let escalationReason = '';

    // 2. Cek apakah ada sesi eskalasi Shared Inbox yang masih aktif untuk pasien ini
    const activeInboxes = (await getSharedInbox()).filter(
      (i) => i.patient_id === user.userId && !i.is_resolved
    );

    if (activeInboxes.length > 0) {
      // Jika sudah ada percakapan aktif dengan Apoteker/Admin, teruskan pesan pasien ke thread
      await replyToSharedInbox(activeInboxes[0].id, 'pasien', user.fullName, message);
    } else if (isDangerTriggered) {
      // Eskalasi darurat (HIGH PRIORITY) - efek samping/alergi berat
      escalated = true;
      escalationReason = `Deteksi keluhan efek samping/alergi obat pada pasien: "${message}"`;

      await addSharedInboxMessage({
        sender_id: user.userId,
        sender_name: user.fullName,
        patient_id: user.userId,
        patient_name: user.fullName,
        message: `[ESKALASI AI - MEDICAL FLAG]: ${message}`,
        category: 'MEDIS',
        priority: 'HIGH_PRIORITY',
        target_role: 'apoteker',
        is_resolved: false,
      });
    } else if (isEscalationTriggered) {
      // Eskalasi normal - keluhan intens yang butuh perhatian apoteker/admin
      escalated = true;
      escalationReason = `Pasien menyampaikan keluhan intens yang memerlukan perhatian tenaga medis: "${message}"`;

      await addSharedInboxMessage({
        sender_id: user.userId,
        sender_name: user.fullName,
        patient_id: user.userId,
        patient_name: user.fullName,
        message: `[ESKALASI AI - KELUHAN PASIEN]: ${message}`,
        category: 'MEDIS',
        priority: 'NORMAL',
        target_role: 'apoteker',
        is_resolved: false,
      });
    }

    // STRICT PATIENT DATA ISOLATION: HANYA mengambil sandbox milik user yang sedang aktif
    const activeSandbox = await getMedicalSandboxByPatient(user.userId);
    const activeMeds = activeSandbox.filter((m) => m.is_active);

    // Format data sandbox menjadi konteks prompt yang ketat
    const medicineContext = activeMeds.length > 0
      ? activeMeds.map((m, idx) => `${idx + 1}. ${m.medicine_name} (${m.dosage}) - Aturan: ${m.frequency}, ${m.timing}. Aturan Khusus: ${m.rules || '-'}. Catatan Apoteker: ${m.pharmacist_notes || '-'}`).join('\n')
      : 'Tidak ada resep obat aktif saat ini.';

    const systemPrompt = `
Anda adalah "AI Clinical Assistant Klinik Sehat Bersama", asisten farmasi dan kesehatan ramah untuk pasien.
Tugas Anda HANYA memberikan penjelasan mengenai aturan pakai, waktu konsumsi, dan petunjuk umum obat yang ADA pada daftar resep aktif pasien di bawah ini:

=== DATA RESEP AKTIF PASIEN (STRICT ISOLATED SANDBOX) ===
Nama Pasien: ${user.fullName}
Alergi Pasien: ${user.allergies || 'Tidak ada catatan alergi'}
Daftar Obat Aktif:
${medicineContext}
=========================================================

ATURAN WAJIB SISTEM:
1. JANGAN PERNAH menyarankan obat di luar daftar resep aktif di atas.
2. JANGAN mendiagnosis penyakit baru secara definitif.
3. Gunakan bahasa Indonesia yang sopan, empatik, jelas, dan menenangkan.
4. Jawab pertanyaan seputar jam minum, sesudah/sebelum makan, dan tips umum (misal perbanyak air putih).
5. ${isDangerTriggered ? 'PERHATIAN DARURAT: Pesan pasien mengandung keluhan efek samping BERAT. Sampaikan pesan kewaspadaan pertolongan pertama standar, minta pasien menghentikan sementara obat yang dicurigai jika timbul reaksi alergi berat, dan tegaskan bahwa tim Apoteker Klinik Sehat Bersama telah menerima notifikasi darurat ini dan akan segera merespons langsung.' : isEscalationTriggered ? 'PERHATIAN: Pasien menyampaikan keluhan intens atau pertanyaan yang memerlukan perhatian lebih. Berikan jawaban yang empatik dan informatif berdasarkan resep aktif, lalu SAMPAIKAN bahwa keluhan mereka telah diteruskan ke Apoteker Klinik Sehat Bersama agar mendapat penanganan lebih lanjut. Minta pasien tetap tenang dan menunggu respons dari apoteker.' : ''}
`;

    const geminiKey = process.env.GEMINI_API_KEY;
    let aiReply = '';

    if (geminiKey && !geminiKey.includes('your-gemini')) {
      try {
        const genAI = new GoogleGenerativeAI(geminiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

        const result = await model.generateContent(`${systemPrompt}\n\nPertanyaan Pasien: ${message}`);
        const responseText = result.response.text();
        if (responseText) {
          aiReply = responseText;
        }
      } catch (err) {
        console.error('Gemini API Error:', err);
      }
    }

    // Fallback cerdas jika Gemini API Key belum dimasukkan
    if (!aiReply) {
      if (isDangerTriggered) {
        aiReply = `⚠️ **Pemberitahuan Kewaspadaan Medis:**\n\nKeluhan yang Anda sampaikan (*${message}*) berpotensi merupakan reaksi sensitivitas atau efek samping obat.\n\n**Langkah Pertolongan Pertama:**\n1. Hentikan sementara konsumsi obat yang dicurigai.\n2. Tetap tenang dan jangan mengonsumsi obat lain tanpa anjuran.\n3. Jangan khawatir, pesan Anda telah **secara otomatis dieskalasi ke Apoteker & Tim Medis Klinik Sehat Bersama dengan status HIGH PRIORITY (Medical Flag)**. Apoteker kami akan segera menghubungi atau menjawab keluhan Anda secara langsung. Segera menuju IGD terdekat jika terjadi sesak napas berat.`;
      } else if (isEscalationTriggered) {
        aiReply = `Halo Bapak/Ibu ${user.fullName}, terima kasih telah menyampaikan keluhan Anda.\n\nBerdasarkan resep aktif Anda:\n${medicineContext}\n\nKami memahami kekhawatiran Anda mengenai: "*${message}*"\n\nPastikan Anda tetap mengonsumsi obat sesuai aturan yang sudah diberikan, minum air putih yang cukup, dan istirahat yang teratur.\n\n📋 **Keluhan Anda telah kami teruskan ke Apoteker Klinik Sehat Bersama** agar dapat ditinjau dan ditangani lebih lanjut. Apoteker kami akan segera merespons dan memberikan panduan yang lebih spesifik untuk kondisi Anda. Mohon menunggu balasan dari tim kami.`;
      } else {
        aiReply = `Halo Bapak/Ibu ${user.fullName}. Berdasarkan resep aktif Anda di Klinik Sehat Bersama:\n\n${medicineContext}\n\nPastikan untuk mengonsumsi obat sesuai petunjuk di atas, minum air putih yang cukup, dan istirahat teratur. Ada hal lain seputar aturan minum obat Anda yang ingin ditanyakan?`;
      }
    }

    // Simpan balasan AI ke riwayat chat persistent
    const aiMsgId = randomUUID();
    savePatientChatMessage(user.userId, {
      id: aiMsgId,
      sender: 'ai',
      sender_name: 'AI Clinical Assistant',
      text: aiReply,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      isDanger: needsEscalation,
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      reply: aiReply,
      escalated,
      escalationReason,
      activeMedicinesCount: activeMeds.length,
    });
  } catch (error: any) {
    console.error('AI Chat Error:', error);
    return NextResponse.json(
      { error: 'Gagal memproses konsultasi AI Assistant.' },
      { status: 500 }
    );
  }
}

