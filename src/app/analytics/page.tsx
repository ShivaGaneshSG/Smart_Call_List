import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';

export const instant = false;

export default async function AnalyticsPage() {
  await connection();
  const authed = await isAuthenticated();
  if (!authed) {
    redirect('/login');
  }

  return <AnalyticsDashboard />;
}
