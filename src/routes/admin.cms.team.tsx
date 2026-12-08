import { createFileRoute } from "@tanstack/react-router"
import { TeamEditor } from "@/components/admin/cms/team-editor"
import { adminListTeam } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/team")({
  loader: () => adminListTeam(),
  head: () => ({ meta: [{ title: "Team members | Goalkeep admin" }] }),
  component: TeamPage,
})

function TeamPage() {
  const team = Route.useLoaderData()
  return <TeamEditor initialTeam={team} />
}
