import { createFileRoute } from "@tanstack/react-router"
import { PartnersEditor } from "@/components/admin/cms/partners-editor"
import { adminListPartners } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/partners")({
  loader: () => adminListPartners(),
  head: () => ({ meta: [{ title: "Partner logos | Goalkeep admin" }] }),
  component: PartnersPage,
})

function PartnersPage() {
  const partners = Route.useLoaderData()
  return <PartnersEditor initialPartners={partners} />
}
