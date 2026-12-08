import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArticlePage } from '@/components/design/blog/article-page'
import { getBlogPostContent } from '@/server/cms/public-api'

export const Route = createFileRoute('/resources/blog/$slug')({
  loader: async ({ params }) => {
    const article = await getBlogPostContent({ data: { slug: params.slug } })
    if (!article) throw notFound()
    return article
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: loaderData.meta.title }, { name: 'description', content: loaderData.meta.description }]
      : [],
  }),
  component: ArticleRoute,
})

function ArticleRoute() {
  const article = Route.useLoaderData()
  return <ArticlePage key={article.slug} article={article} />
}
