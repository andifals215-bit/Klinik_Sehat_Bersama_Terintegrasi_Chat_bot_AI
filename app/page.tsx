import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { verifyJwt } from '@/lib/auth';

export default async function HomePage() {
  const token = cookies().get('klinik_session')?.value;
  if (!token) {
    redirect('/login');
  }

  const payload = await verifyJwt(token);
  if (!payload) {
    redirect('/login');
  }

  const rolePaths: Record<string, string> = {
    pasien: '/pasien',
    admin: '/admin',
    dokter: '/dokter',
    apoteker: '/apoteker',
  };

  redirect(rolePaths[payload.role] || '/login');
}

