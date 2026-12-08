import { createFileRoute, notFound } from '@tanstack/react-router'
import { pageHead } from '@/lib/seo'
import { CaseStudyPage } from '@/components/design/case-studies/study-page'
import { getCaseStudyContent } from '@/server/cms/public-api'

export const Route = createFileRoute('/case-studies/$slug')({
  loader: async ({ params }) => {
    const data = await getCaseStudyContent({ data: { slug: params.slug } })
    if (!data.study) throw notFound()
    return { study: data.study, others: data.others }
  },
  head: ({ loaderData }) =>
    loaderData?.study
      ? pageHead({
          title: `${loaderData.study.org} case study | Goalkeep`,
          description: loaderData.study.intro,
          path: `/case-studies/${loaderData.study.slug}`,
        })
      : {},
  component: StudyRoute,
})

function StudyRoute() {
  const data = Route.useLoaderData()
  return <CaseStudyPage key={data.study.slug} study={data.study} others={data.others} />
}
