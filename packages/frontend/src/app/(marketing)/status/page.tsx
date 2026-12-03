import type { Metadata } from 'next';
import { StatusPage } from '@/components/marketing/status-page';
import { pageDescription } from '@/lib/site';
import { fetchStatus } from '@/lib/status';

export const metadata: Metadata = { title: 'Status and uptime', description: pageDescription('/status'), alternates: { canonical: '/status' } };

// the checks run every 5 minutes; the page is rebuilt at most once a minute
export const revalidate = 60;

export default async function Status() {
  return <StatusPage report={await fetchStatus()} />;
}
