import { createFileRoute } from "@tanstack/react-router"
import { DatesEditor } from "@/components/admin/cms/dates-editor"
import { adminListProgramDates } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/dates")({
  loader: () => adminListProgramDates(),
  head: () => ({ meta: [{ title: "Program dates | Goalkeep admin" }] }),
  component: DatesPage,
})

function DatesPage() {
  const dates = Route.useLoaderData()
  return <DatesEditor initialDates={dates} />
}
