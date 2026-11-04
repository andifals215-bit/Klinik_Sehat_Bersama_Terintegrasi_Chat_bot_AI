import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import { getMedicalSandboxByPatient } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedPatientId = searchParams.get('patientId');

    // Strict Data Isolation: Pasien HANYA boleh mengambil sandbox miliknya sendiri
    let targetPatientId = user.userId;
    if (user.role !== 'pasien' && requestedPatientId) {
      targetPatientId = requestedPatientId;
    }

    const items = await getMedicalSandboxByPatient(targetPatientId);
    return NextResponse.json({ sandbox: items });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memuat sandbox obat.' }, { status: 500 });
  }
}

