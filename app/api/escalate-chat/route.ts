import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import { addSharedInboxMessage } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Sesi tidak terautentikasi.' }, { status: 401 });
    }

    const user = await verifyJwt(token);
    if (!user) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const { message, category, priority, targetRole } = await request.json();

    if (!message) {
      return NextResponse.json({ error: 'Pesan wajib diisi.' }, { status: 400 });
    }

    const item = await addSharedInboxMessage({
      sender_id: user.userId,
      sender_name: user.fullName,
      patient_id: user.userId,
      patient_name: user.fullName,
      message,
      category: category === 'MEDIS' ? 'MEDIS' : 'NON_MEDIS',
      priority: priority === 'HIGH_PRIORITY' ? 'HIGH_PRIORITY' : 'NORMAL',
      target_role: targetRole === 'apoteker' ? 'apoteker' : 'admin',
      is_resolved: false,
    });

    return NextResponse.json({ success: true, item });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Gagal mengirim eskalasi pesan.' },
      { status: 500 }
    );
  }
}

