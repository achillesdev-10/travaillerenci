import type { Metadata } from 'next';
import AccountSettings from '@/components/dashboard/AccountSettings';

export const metadata: Metadata = {
  title: 'Paramètres du compte',
};

export default function CompanySettingsPage() {
  return <AccountSettings role="company" />;
}
