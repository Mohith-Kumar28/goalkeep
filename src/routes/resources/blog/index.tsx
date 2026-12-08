import { createFileRoute } from '@tanstack/react-router'
import { BlogIndex } from '@/components/design/blog/blog-index'
import { getBlogListContent } from '@/server/cms/public-api'

export const Route = createFileRoute('/resources/blog/')({
  loader: () => getBlogListContent(),
  head: () => ({
    meta: [
      { title: 'Blog | Goalkeep' },
      { name: 'description', content: 'Notes on making data useful for nonprofits.' },
    ],
  }),
  component: BlogIndexRoute,
})

function BlogIndexRoute() {
  const articles = Route.useLoaderData()
  return <BlogIndex articles={articles} />
}
