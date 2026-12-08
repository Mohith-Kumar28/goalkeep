import { createFileRoute } from "@tanstack/react-router"
import { CaseStudiesList } from "@/components/admin/cms/case-studies-list"
import { adminListCaseStudies } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/case-studies/")({
  loader: () => adminListCaseStudies(),
  head: () => ({ meta: [{ title: "Case studies | Goalkeep admin" }] }),
  component: CaseStudiesListPage,
})

function CaseStudiesListPage() {
  const studies = Route.useLoaderData()
  return <CaseStudiesList initialStudies={studies} />
}
