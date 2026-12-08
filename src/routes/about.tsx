import { createFileRoute } from "@tanstack/react-router"
import { pageHead } from '@/lib/seo'
import { AboutPage } from "@/components/design/about/page"
import { getAboutContent } from "@/server/cms/public-api"

export const Route = createFileRoute("/about")({
  loader: () => getAboutContent(),
  head: () => pageHead({ title: 'About us | Goalkeep', description: 'Who we are, how we work, and the team behind Goalkeep. Practitioners, not vendors.', path: '/about' }),
  component: AboutRoute,
})

function AboutRoute() {
  const data = Route.useLoaderData()
  return <AboutPage people={data.team} partnerGroups={data.partnerGroups} />
}
