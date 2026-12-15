import { createFileRoute } from '@tanstack/react-router'
import { site } from '@/content/site'
import { queryPublicBlogPosts, queryPublicCaseStudies } from '@/server/cms/queries'

const STATIC_PATHS: ReadonlyArray<string> = [
  '/',
  '/about',
  '/partner-with-us',
  '/contact',
  '/what-we-do',
  '/careers',
  '/custom-projects',
  '/programs',
  '/programs/kickstarter',
  '/programs/data-literacy',
  '/services/impact-and-measurement-strategy',
  '/services/data-systems-and-workflows',
  '/services/dashboards-and-reporting',
  '/services/data-adoption-and-capacity-building',
  '/case-studies',
  '/resources/newsletter',
  '/resources/data-quiz',
  '/resources/blog',
]

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const { env } = await import('cloudflare:workers')
        const [studies, posts] = await Promise.all([
          queryPublicCaseStudies(env.DB),
          queryPublicBlogPosts(env.DB),
        ])

        const paths = new Set<string>(STATIC_PATHS)
        for (const study of studies) {
          paths.add(`/case-studies/${study.slug}`)
        }
        for (const post of posts) {
          paths.add(`/resources/blog/${post.slug}`)
        }

        const origin = site.url.replace(/\/$/, '')
        const urls = [...paths]
          .map((path) => `  <url><loc>${escapeXml(`${origin}${path}`)}</loc></url>`)
          .join('\n')

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`

        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
          },
        })
      },
    },
  },
})
