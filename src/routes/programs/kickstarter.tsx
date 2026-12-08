import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '@/lib/seo'
import { KickstarterPage } from '@/components/design/kickstarter/page'
import { kickstarter } from '@/content/design/kickstarter'
import { getProgramDatesContent } from '@/server/cms/public-api'

export const Route = createFileRoute('/programs/kickstarter')({
  loader: () => getProgramDatesContent(),
  head: ({ loaderData }) => {
    const programName =
      loaderData && Object.hasOwn(loaderData, 'kickstarter')
        ? loaderData.kickstarter.programName
        : ''
    return pageHead({
      title: programName ? `${programName} | Goalkeep` : kickstarter.meta.title,
      description: kickstarter.meta.description,
      path: '/programs/kickstarter',
    })
  },
  component: KickstarterRoute,
})

function KickstarterRoute() {
  const data = Route.useLoaderData()
  return <KickstarterPage dates={data.kickstarter} />
}
