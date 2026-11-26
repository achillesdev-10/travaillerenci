/**
 * Unit tests for dashboard aggregates.
 * Run with: npx tsx tests/dashboardStats.test.ts
 */

import {
  computeApplicationStats,
  computeCompanyProfileCompletion,
  computeOfferStats,
} from '../src/lib/dashboardStats';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function assert(condition: boolean, message: string) {
  if (condition) {
    passed++;
    process.stdout.write('.');
  } else {
    failed++;
    failures.push(message);
    process.stdout.write('F');
  }
}

function assertEqual<T>(actual: T, expected: T, testName: string) {
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${testName}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}

console.log('\n🧪 Running dashboardStats tests...\n');

// ---- 1. Candidatures ----
console.log('\n1. Agrégats candidatures');
const apps = computeApplicationStats([
  { status: 'to_finalize' },
  { status: 'pending' },
  { status: 'sent' },
  { status: 'submitted' },
  { status: 'response_received' },
  { status: 'reviewing' },
  { status: 'shortlisted' },
  { status: 'interview' },
  { status: 'closed' },
  { status: 'rejected' },
  { status: 'hired' },
]);
assertEqual(apps.total, 11, 'total');
assertEqual(apps.toFinalize, 2, 'à finaliser');
assertEqual(apps.sent, 2, 'envoyées');
assertEqual(apps.responses, 4, 'réponses');
assertEqual(apps.closed, 1, 'clôturées');
assertEqual(apps.rejected, 1, 'refusées');
assertEqual(apps.hired, 1, 'embauché');
assertEqual(computeApplicationStats([]).total, 0, 'liste vide');
assertEqual(computeApplicationStats(null).total, 0, 'null');
assertEqual(
  computeApplicationStats([{ status: 'inconnu' as never }]).total,
  1,
  'statut inconnu compté dans le total',
);

// ---- 2. Offres ----
console.log('\n2. Agrégats offres');
const offers = computeOfferStats([
  { status: 'published', clicks_count: 12 },
  { status: 'published', clicks_count: 3 },
  { status: 'pending', clicks_count: 0 },
  { status: 'archived', is_archived: true, clicks_count: 5 },
  { status: 'rejected', clicks_count: 1 },
]);
assertEqual(offers.total, 5, 'total offres');
assertEqual(offers.published, 2, 'publiées');
assertEqual(offers.pending, 1, 'en attente');
assertEqual(offers.archived, 1, 'archivées');
assertEqual(offers.rejected, 1, 'rejetées');
assertEqual(offers.views, 21, 'vues cumulées');
assertEqual(
  computeOfferStats([{ status: 'published', is_archived: true, clicks_count: 2 }]).archived,
  1,
  'is_archived prioritaire sur published',
);
assertEqual(computeOfferStats(null).views, 0, 'null → 0 vue');

// ---- 3. Complétion entreprise ----
console.log('\n3. Complétion entreprise');
const emptyCompany = computeCompanyProfileCompletion({});
assertEqual(emptyCompany.percent, 0, 'vide → 0%');
assertEqual(emptyCompany.total, 7, '7 critères');
const fullCompany = computeCompanyProfileCompletion({
  description: 'Description',
  websiteUrl: 'https://exemple.ci',
  industry: 'Banque',
  companySize: '11-50',
  location: 'Abidjan',
  phone: '2250700000000',
  hasLogo: true,
});
assertEqual(fullCompany.percent, 100, 'complet → 100%');
assertEqual(fullCompany.missingLabels.length, 0, 'aucun manquant');
const partialCompany = computeCompanyProfileCompletion({
  description: 'Description',
  hasLogo: true,
});
assertEqual(partialCompany.done, 2, 'deux critères satisfaits');
assert(partialCompany.missingLabels.includes('Site web'), 'site web manquant');

console.log('\n\n📊 Results:');
console.log(`   ✅ Passed: ${passed}`);
console.log(`   ❌ Failed: ${failed}`);
console.log(`   Total: ${passed + failed}`);

if (failures.length > 0) {
  console.log('\n❌ Failures:');
  failures.forEach((f) => console.log(`   - ${f}`));
  process.exit(1);
} else {
  console.log('\n✅ All tests passed!\n');
  process.exit(0);
}
