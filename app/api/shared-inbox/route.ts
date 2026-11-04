import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import { getSharedInbox, resolveSharedInboxMessage, replyToSharedInbox } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const roleParam = searchParams.get('role') as 'admin' | 'apoteker' | null;

    const targetRole = roleParam || (user.role === 'apoteker' ? 'apoteker' : 'admin');
    const inbox = await getSharedInbox(targetRole);

    return NextResponse.json({ inbox });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memuat kotak masuk.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const body = await request.json();
    const { id, message } = body;

    if (!id || !message) {
      return NextResponse.json({ error: 'ID pesan dan isi balasan wajib diisi.' }, { status: 400 });
    }

    const senderRole = (user.role === 'apoteker' || user.role === 'admin') ? user.role : 'pasien';
    const updated = await replyToSharedInbox(id, senderRole, user.fullName, message);

    return NextResponse.json({ success: true, item: updated });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal mengirim balasan pesan.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const body = await request.json();
    const { id, action, notes, message } = body;

    // Jika aksinya adalah membalas (reply) tanpa menutup percakapan
    if (action === 'reply') {
      const senderRole = (user.role === 'apoteker' || user.role === 'admin') ? user.role : 'pasien';
      const updated = await replyToSharedInbox(id, senderRole, user.fullName, message || notes || '');
      return NextResponse.json({ success: true, item: updated });
    }

    // Default: Menyelesaikan percakapan (resolve)
    const resolved = await resolveSharedInboxMessage(id, user.fullName, notes);
    return NextResponse.json({ success: true, item: resolved });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memproses tiket pesan.' }, { status: 500 });
  }
}
