import { Link, createFileRoute, notFound } from "@tanstack/react-router"
import { CaseStudyEditor } from "@/components/admin/cms/case-study-editor"
import { adminGetCaseStudy, adminListCaseStudies } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/case-studies/$id")({
  loader: async ({ params }) => {
    const knownTags = [...new Set((await adminListCaseStudies()).flatMap((s) => s.sectorTags))]
    if (params.id === "new") return { study: null, knownTags }
    const id = Number(params.id)
    if (!Number.isInteger(id) || id < 1) throw notFound()
    const study = await adminGetCaseStudy({ data: { id } })
    if (!study) throw notFound()
    return { study, knownTags }
  },
  head: ({ params }) => ({
    meta: [
      {
        title: `${params.id === "new" ? "New case study" : "Edit case study"} | Goalkeep admin`,
      },
    ],
  }),
  notFoundComponent: () => (
    <div className="ad-card ad-empty">
      <h2>Case study not found</h2>
      <p>It may have been deleted. Return to the list to pick another case study.</p>
      <Link to="/admin/cms/case-studies" className="dc-btn ad-btn-quiet">
        Back to case studies
      </Link>
    </div>
  ),
  component: CaseStudyEditPage,
})

function CaseStudyEditPage() {
  const { id } = Route.useParams()
  const { study, knownTags } = Route.useLoaderData()
  return <CaseStudyEditor key={id} initialStudy={study} knownTags={knownTags} />
}
