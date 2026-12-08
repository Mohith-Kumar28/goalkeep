import { Link, createFileRoute, notFound } from "@tanstack/react-router"
import { CaseStudyEditor } from "@/components/admin/cms/case-study-editor"
import { adminGetCaseStudy } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/case-studies/$id")({
  loader: async ({ params }) => {
    if (params.id === "new") return null
    const id = Number(params.id)
    if (!Number.isInteger(id) || id < 1) throw notFound()
    const study = await adminGetCaseStudy({ data: { id } })
    if (!study) throw notFound()
    return study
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
  const study = Route.useLoaderData()
  return <CaseStudyEditor key={id} initialStudy={study} />
}
