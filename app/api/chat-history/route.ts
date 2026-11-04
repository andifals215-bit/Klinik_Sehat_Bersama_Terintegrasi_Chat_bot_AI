import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import { getPatientChatHistory, savePatientChatMessage } from '@/lib/db';
import { randomUUID } from 'crypto';

export async function GET() {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const messages = getPatientChatHistory(user.userId);
    return NextResponse.json({ messages });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memuat riwayat chat.' }, { status: 500 });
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
    const { sender, senderName, text, isDanger } = body;

    if (!text || !text.trim()) {
      return NextResponse.json({ error: 'Teks tidak boleh kosong.' }, { status: 400 });
    }

    const newMsg = {
      id: randomUUID(),
      sender: sender || 'user',
      sender_name: senderName || user.fullName,
      text: text.trim(),
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      isDanger: Boolean(isDanger),
      created_at: new Date().toISOString(),
    };

    savePatientChatMessage(user.userId, newMsg);

    return NextResponse.json({ success: true, message: newMsg });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal menyimpan pesan chat.' }, { status: 500 });
  }
}

