import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import CallWorkspace from '@/components/CallWorkspace';

export const instant = false;

export default async function HomePage() {
  await connection();
  const authed = await isAuthenticated();
  if (!authed) {
    redirect('/login');
  }

  return <CallWorkspace />;
}
