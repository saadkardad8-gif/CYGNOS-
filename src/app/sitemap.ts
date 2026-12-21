import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/data';
import { MODE_PAGES } from '@/lib/pages';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 }, ...(MODE_PAGES ? [] : [{ url: `${SITE_URL}/statut`, changeFrequency: 'daily' as const, priority: 0.6 }])];
}
