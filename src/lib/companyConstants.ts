/**
 *  TravaillerEnCi — src/lib/companyConstants.ts
 *  Valeurs partagées du profil entreprise (module PUR, client + serveur).
 */

export const COMPANY_SIZES = [
  '1-10',
  '11-50',
  '51-200',
  '201-500',
  '501-1000',
  '1000+',
] as const;

export type CompanySize = (typeof COMPANY_SIZES)[number];

export const COMPANY_SIZE_LABELS: Record<CompanySize, string> = {
  '1-10': '1 à 10 salariés',
  '11-50': '11 à 50 salariés',
  '51-200': '51 à 200 salariés',
  '201-500': '201 à 500 salariés',
  '501-1000': '501 à 1 000 salariés',
  '1000+': 'Plus de 1 000 salariés',
};

export function isCompanySize(value: unknown): value is CompanySize {
  return typeof value === 'string' && (COMPANY_SIZES as readonly string[]).includes(value);
}
