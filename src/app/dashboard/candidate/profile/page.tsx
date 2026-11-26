import type { Metadata } from 'next';
import CandidateProfileView from '@/components/dashboard/candidate/CandidateProfileView';

export const metadata: Metadata = {
  title: 'Mon profil candidat',
};

export default function CandidateProfilePage() {
  return <CandidateProfileView />;
}
