import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';
import { getQueues, createQueue, updateQueueStatus, getQueueByBarcode } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const barcode = searchParams.get('barcode');

    if (barcode) {
      const queue = await getQueueByBarcode(barcode);
      return NextResponse.json({ queue });
    }

    const queues = await getQueues();
    return NextResponse.json({ queues });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memuat antrean.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const token = cookies().get('klinik_session')?.value;
    const user = token ? await verifyJwt(token) : null;

    const body = await request.json();
    const { poli, complaint } = body;

    const queues = await getQueues();
    const todayCount = queues.length + 1;
    const ticketNumber = `A-${String(todayCount).padStart(3, '0')}`;
    const randomHex = Math.floor(10000 + Math.random() * 90000);
    const barcodeToken = `KK-${ticketNumber}-${randomHex}`;

    const newQueue = await createQueue({
      ticket_number: ticketNumber,
      barcode_token: barcodeToken,
      patient_id: user?.userId || 'd0000000-0000-0000-0000-000000000004',
      patient_name: user?.fullName || 'Pasien',
      doctor_id: 'b0000000-0000-0000-0000-000000000002',
      doctor_name: 'dr. Hendra Pratama, Sp.PD',
      poli: poli || 'Poli Penyakit Dalam',
      status: 'MENUNGGU',
      complaint: complaint || 'Konsultasi keluhan umum',
      check_in_time: null,
    });

    return NextResponse.json({ success: true, queue: newQueue });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal membuat nomor antrean.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, status, barcode_token } = body;

    let targetId = id;
    if (!targetId && barcode_token) {
      const found = await getQueueByBarcode(barcode_token);
      if (!found) {
        return NextResponse.json({ error: 'Barcode tidak ditemukan dalam sistem.' }, { status: 404 });
      }
      targetId = found.id;
    }

    const checkInTime = status === 'HADIR' ? new Date().toISOString() : undefined;
    const updated = await updateQueueStatus(targetId, status, checkInTime, barcode_token);

    if (!updated) {
      return NextResponse.json({ error: 'Antrean tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, queue: updated });
  } catch (error: any) {
    return NextResponse.json({ error: 'Gagal memperbarui antrean.' }, { status: 500 });
  }
}

