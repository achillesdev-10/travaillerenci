import type { Metadata } from 'next';
import NotificationsSection from '@/components/dashboard/NotificationsSection';

export const metadata: Metadata = {
  title: 'Mes notifications',
};

export default function CandidateNotificationsPage() {
  return <NotificationsSection />;
}
