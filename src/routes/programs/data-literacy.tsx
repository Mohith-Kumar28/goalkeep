import { createFileRoute } from '@tanstack/react-router'
import { pageHead } from '@/lib/seo'
import { LiteracyPage } from '@/components/design/literacy/literacy-page'
import { literacyContent } from '@/content/design/literacy'
import { getProgramDatesContent } from '@/server/cms/public-api'

export const Route = createFileRoute('/programs/data-literacy')({
  loader: () => getProgramDatesContent(),
  head: ({ loaderData }) => {
    const programName =
      loaderData && Object.hasOwn(loaderData, 'data-literacy')
        ? loaderData['data-literacy'].programName
        : ''
    return pageHead({
      title: programName ? `${programName} | Goalkeep` : literacyContent.meta.title,
      description: literacyContent.meta.description,
      path: '/programs/data-literacy',
    })
  },
  component: LiteracyRoute,
})

function LiteracyRoute() {
  const data = Route.useLoaderData()
  return (
    <LiteracyPage
      dates={Object.hasOwn(data, 'data-literacy') ? data['data-literacy'] : undefined}
      kickstarterName={Object.hasOwn(data, 'kickstarter') ? data.kickstarter.programName : undefined}
    />
  )
}
