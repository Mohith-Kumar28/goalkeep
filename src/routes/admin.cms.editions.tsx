import { createFileRoute } from "@tanstack/react-router"
import { EditionsEditor } from "@/components/admin/cms/editions-editor"
import { adminListEditions } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/editions")({
  loader: () => adminListEditions(),
  head: () => ({ meta: [{ title: "Newsletter editions | Goalkeep admin" }] }),
  component: EditionsPage,
})

function EditionsPage() {
  const editions = Route.useLoaderData()
  return <EditionsEditor initialEditions={editions} />
}
