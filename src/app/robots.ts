import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

/**
 * robots.txt — équilibre entre économie de crawl (CPU/quota Vercel) et SEO.
 *
 *  1. Robots SEO publicitaires / IA (Ahrefs, Semrush, MJ12, DotBot, GPTBot…)
 *     rampent massivement sans jamais apporter de visiteurs : bloqués en
 *     frontière. NB : robots.txt est une règle de courtoisie — les robots
 *     malveillants l'ignorent ; le blocage réel passe par le Firewall Vercel.
 *  2. Les surfaces privées (/api, dashboards) ne sont jamais indexées.
 *  3. Les variantes de recherche/pagination sont exclues PARAMÈTRE PAR
 *     PARAMÈTRE (au lieu du motif trop large `/*?`) : `/*?` bloquait aussi
 *     des ressources techniques avec query string et provoquait des erreurs
 *     « URL bloquée par robots.txt » dans Search Console pour des URLs pourtant
 *     canoniques. Ces pages restent accessibles aux visiteurs et pointent vers
 *     leur canonical propre.
 *  4. Les ressources nécessaires au rendu (_next/static, _next/image) sont
 *     explicitement autorisées pour Googlebot.
 */
export default function robots(): MetadataRoute.Robots {
  const blockedBots = [
    // Robots SEO / outils de référencement (crawl massif, zéro visiteur)
    'AhrefsBot',
    'SemrushBot',
    'MJ12bot',
    'DotBot',
    'BLEXBot',
    'SerpstatBot',
    // Crawlers d'entraînement / collecte IA (ne concernent pas la Recherche)
    'GPTBot',
    'CCBot',
    'ClaudeBot',
    'anthropic-ai',
    'Google-Extended',
    'Bytespider',
    'Amazonbot',
  ];

  // Variantes infinies non indexables (recherche, filtres, pagination,
  // paramètres de tracking). Les pages propres correspondantes sont dans le
  // sitemap et servent de canonical.
  const queryVariants = [
    '/*?q=',
    '/*?city=',
    '/*?contract=',
    '/*?page=',
    '/*?category=',
    '/*?organizer=',
    '/*?diploma=',
    '/*?phase=',
    '/*?sector=',
    '/*?sort=',
    '/*?utm_',
    '/*?ref=',
    '/*?fbclid=',
    '/*?gclid=',
  ];

  const privatePaths = ['/api/', '/dashboard', '/cz7tk'];
  const publicAllowList = ['/', '/_next/static/', '/_next/image/'];

  return {
    rules: [
      ...blockedBots.map((userAgent) => ({
        userAgent,
        disallow: '/',
      })),
      {
        userAgent: 'Googlebot',
        allow: publicAllowList,
        disallow: [...privatePaths, ...queryVariants],
      },
      {
        userAgent: '*',
        allow: publicAllowList,
        disallow: [...privatePaths, ...queryVariants],
      },
    ],
    sitemap: `${getSiteUrl()}/sitemap.xml`,
    // Indique le domaine canonique principal à Google (Search Console).
    host: getSiteUrl(),
  };
}
