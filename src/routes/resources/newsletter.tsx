import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '@/lib/seo'
import { NewsletterPage } from '@/components/design/newsletter/page'
import { newsletter } from '@/content/design/newsletter'
import { getNewsletterContent } from '@/server/cms/public-api'

export const Route = createFileRoute('/resources/newsletter')({
  loader: () => getNewsletterContent(),
  head: () => pageHead({ title: newsletter.meta.title, description: newsletter.meta.description, path: '/resources/newsletter' }),
  component: NewsletterRoute,
})

function NewsletterRoute() {
  const data = Route.useLoaderData()
  return <NewsletterPage editions={data.editions} />
}
