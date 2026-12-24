import { getCollection } from 'astro:content';

// Published blog posts, newest first. Drafts never reach the site.
export async function getPosts() {
  const posts = await getCollection('blog', (p) => !p.data.draft);
  return posts.sort((a, b) => b.data.date - a.data.date || a.data.title.localeCompare(b.data.title));
}

// Dates are stored as calendar days, so they are read back in UTC.
export function formatDate(date, month = 'long') {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' });
}
