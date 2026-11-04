import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import { getPrescriptions, createPrescription, updatePrescription, updateQueueStatus, addToMedicalSandbox } from '@/lib/db';

export async function GET() {
  try {
    const list = await getPrescriptions();
    return NextResponse.json({ prescriptions: list });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memuat resep.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user || user.role !== 'dokter') {
      return NextResponse.json({ error: 'Hanya dokter yang dapat menerbitkan e-resep.' }, { status: 403 });
    }

    const body = await request.json();
    const { queueId, patientId, patientName, items, doctorNotes, rawTranscript, audioUrl } = body;

    const newPrescription = await createPrescription({
      queue_id: queueId,
      patient_id: patientId,
      patient_name: patientName,
      doctor_id: user.userId,
      doctor_name: user.fullName,
      status: 'MENUNGGU_VALIDASI',
      audio_url: audioUrl || null,
      raw_transcript: rawTranscript || null,
      items: items || [],
      doctor_notes: doctorNotes || '',
      pharmacist_notes: '',
    });

    // Update antrean menjadi status APOTEK (menunggu obat disiapkan)
    if (queueId) {
      await updateQueueStatus(queueId, 'APOTEK');
    }

    return NextResponse.json({ success: true, prescription: newPrescription });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal menyimpan e-resep.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user || user.role !== 'apoteker') {
      return NextResponse.json({ error: 'Hanya apoteker yang dapat memvalidasi resep.' }, { status: 403 });
    }

    const body = await request.json();
    const { id, items, pharmacistNotes, status } = body;

    const updated = await updatePrescription(id, {
      items,
      pharmacist_notes: pharmacistNotes,
      status: status || 'SELESAI',
    });

    if (!updated) {
      return NextResponse.json({ error: 'Resep tidak ditemukan.' }, { status: 404 });
    }

    // Jika apoteker menyelesaikan resep, otomatis terbitkan obat ke Sandbox Pasien
    if (status === 'SELESAI' && updated.items && updated.items.length > 0) {
      const sandboxEntries = updated.items.map((item) => ({
        patient_id: updated.patient_id,
        patient_name: updated.patient_name,
        prescription_id: updated.id,
        medicine_name: item.medicine_name,
        dosage: item.medicine_name.includes('mg') ? item.medicine_name.split(' ').slice(1).join(' ') : 'Standar',
        frequency: item.frequency,
        timing: item.timing,
        rules: item.notes || 'Habiskan sesuai anjuran',
        pharmacist_notes: pharmacistNotes || 'Telah diverifikasi oleh apoteker.',
        is_active: true,
        valid_until: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
      }));

      await addToMedicalSandbox(sandboxEntries);

      // Ubah status antrean menjadi SELESAI
      if (updated.queue_id) {
        await updateQueueStatus(updated.queue_id, 'SELESAI');
      }
    }

    return NextResponse.json({ success: true, prescription: updated });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memvalidasi resep.' }, { status: 500 });
  }
}

