import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';
import { ExamService } from '@/services/examService';
import { JobOfferSchemaService } from '@/services/jobOfferSchemaService';
import { BlogService } from '@/services/blogService';
import { ArticleService } from '@/services/articleService';
import { EntreprendreArticleService } from '@/services/entreprendreService';
import { DIPLOMA_SEO } from '@/lib/examSeo';
import { EXAM_CATEGORIES } from '@/lib/examConstants';
import { eligibleSeoLandings } from '@/lib/jobSeo';

export const revalidate = 86400; // 24 h

// Domaine actuel (vercel.app) — bascule sur travaillerenci.ci via
// NEXT_PUBLIC_SITE_URL quand le domaine sera actif.
const BASE_URL = getSiteUrl();

/** Date valide ou repli (évite `<lastmod>Invalid Date</lastmod>`). */
function safeDate(...values: Array<string | null | undefined>): Date {
  for (const value of values) {
    if (!value) continue;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

/** Slug/identifiant utilisable (écarte null, undefined et chaînes vides). */
function validSlug(value: unknown): string | null {
  const slug = typeof value === 'string' ? value.trim() : '';
  if (!slug || slug === 'undefined' || slug === 'null') return null;
  return slug;
}

const STATIC_ROUTES = [
  '',
  '/jobs',
  '/jobs/today',
  '/stages',
  '/concours',
  '/bourses',
  '/blog',
  '/actualites',
  '/entreprendre',
  '/candidates',
  '/companies',
  '/generateur-de-cv',
  '/about',
  '/careers',
  '/contact',
  '/cgu',
  '/mentions-legales',
  '/politique-de-confidentialite',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority:
      route === ''
        ? 1
        : route === '/jobs' || route === '/stages' || route === '/concours'
          ? 0.9
          : 0.6,
  }));

  // Portes d'entrée SEO concours : pages catégorie + diplôme (contenu unique).
  const categoryEntries: MetadataRoute.Sitemap = EXAM_CATEGORIES.map((c) => ({
    url: `${BASE_URL}/concours/categorie/${c.value}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.7,
  }));
  const diplomaEntries: MetadataRoute.Sitemap = DIPLOMA_SEO.map((d) => ({
    url: `${BASE_URL}/concours/diplome/${d.slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  // Concours publiés — prioritaires (module Concours Administratifs).
  const [examRes, jobRes, bourseRes, blogRes, actualitesRes, entreprendreRes] = await Promise.allSettled([
    ExamService.list({
      status: 'published',
      limit: 500,
      order_by: 'created_at',
      order_dir: 'desc',
      fields: 'card',
    }),
    JobOfferSchemaService.list({ status: 'published', category: ['job', 'internship'], limit: 500, order_by: 'created_at', order_dir: 'desc' }),
    JobOfferSchemaService.list({
      status: 'published',
      category: 'scholarship',
      limit: 200,
      order_by: 'created_at',
      order_dir: 'desc',
      fields: 'card',
    }),
    BlogService.list({ status: 'published', limit: 500, fields: 'card' }),
    ArticleService.list({
      status: 'published',
      limit: 500,
      order_by: 'published_at',
      order_dir: 'desc',
      fields: 'card',
    }),
    EntreprendreArticleService.list({
      status: 'published',
      limit: 500,
      order_by: 'published_at',
      order_dir: 'desc',
      fields: 'card',
    }),
  ]);

  const examEntries: MetadataRoute.Sitemap =
    examRes.status === 'fulfilled'
      ? examRes.value.rows.flatMap((exam) => {
          // URL SEO descriptive (slug) — les URLs legacy par ID redirigent en 308.
          const slug = validSlug(exam.slug) ?? validSlug(exam.id);
          if (!slug) return [];
          return [{
            url: `${BASE_URL}/concours/${slug}`,
            lastModified: safeDate(exam.updated_at, exam.created_at),
            changeFrequency: 'daily' as const,
            priority: 0.8,
          }];
        })
      : [];

  const jobEntries: MetadataRoute.Sitemap =
    jobRes.status === 'fulfilled'
      ? jobRes.value.rows.flatMap((job) => {
          const id = validSlug(job.id);
          if (!id) return [];
          return [{
            url: `${BASE_URL}/jobs/${id}`,
            lastModified: safeDate(job.updated_at, job.created_at),
            changeFrequency: 'daily' as const,
            priority: 0.7,
          }];
        })
      : [];

  const bourseEntries: MetadataRoute.Sitemap =
    bourseRes.status === 'fulfilled'
      ? bourseRes.value.rows.flatMap((bourse) => {
          const id = validSlug(bourse.id);
          if (!id) return [];
          return [{
            url: `${BASE_URL}/bourses/${id}`,
            lastModified: safeDate(bourse.updated_at, bourse.created_at),
            changeFrequency: 'weekly' as const,
            priority: 0.6,
          }];
        })
      : [];

  const blogEntries: MetadataRoute.Sitemap =
    blogRes.status === 'fulfilled'
      ? blogRes.value.rows.flatMap((post) => {
          const slug = validSlug(post.slug) ?? validSlug(post.id);
          if (!slug) return [];
          return [{
            url: `${BASE_URL}/blog/${slug}`,
            lastModified: safeDate(post.updated_at, post.created_at),
            changeFrequency: 'weekly' as const,
            priority: 0.6,
          }];
        })
      : [];

  const actualitesEntries: MetadataRoute.Sitemap =
    actualitesRes.status === 'fulfilled'
      ? actualitesRes.value.rows.flatMap((article) => {
          const slug = validSlug(article.slug) ?? validSlug(article.id);
          if (!slug) return [];
          return [{
            url: `${BASE_URL}/actualites/${slug}`,
            lastModified: safeDate(article.updated_at, article.created_at),
            changeFrequency: 'weekly' as const,
            priority: 0.6,
          }];
        })
      : [];

  const entreprendreEntries: MetadataRoute.Sitemap =
    entreprendreRes.status === 'fulfilled'
      ? entreprendreRes.value.rows.flatMap((article) => {
          const slug = validSlug(article.slug) ?? validSlug(article.id);
          if (!slug) return [];
          return [{
            url: `${BASE_URL}/entreprendre/${slug}`,
            lastModified: safeDate(article.updated_at, article.created_at),
            changeFrequency: 'weekly' as const,
            priority: 0.7,
          }];
        })
      : [];

  // Pages d'atterrissage SEO offres (villes / métiers / combinaisons) :
  // uniquement celles dépassant le seuil d'offres réelles (aucune page vide).
  const seoLandingEntries: MetadataRoute.Sitemap =
    jobRes.status === 'fulfilled'
      ? eligibleSeoLandings(jobRes.value.rows).map((landing) => ({
          url: `${BASE_URL}/${landing.slug}`,
          lastModified: now,
          changeFrequency: 'daily' as const,
          priority: 0.7,
        }))
      : [];

  const allEntries: MetadataRoute.Sitemap = [
    ...staticEntries,
    ...categoryEntries,
    ...diplomaEntries,
    ...examEntries,
    ...jobEntries,
    ...bourseEntries,
    ...blogEntries,
    ...actualitesEntries,
    ...entreprendreEntries,
    ...seoLandingEntries,
  ];

  // Dédoublonnage défensif : une même URL ne doit apparaître qu'une fois,
  // sinon Google ignore l'ensemble des entrées dupliquées.
  const seen = new Set<string>();
  return allEntries.filter((entry) => {
    if (!entry.url || seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });
}
