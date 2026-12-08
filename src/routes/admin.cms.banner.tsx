import { createFileRoute } from "@tanstack/react-router"
import { BannerEditor } from "@/components/admin/cms/banner-editor"
import { adminGetSiteSettings, adminListBannerItems } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/banner")({
  loader: async () => {
    const [items, settings] = await Promise.all([adminListBannerItems(), adminGetSiteSettings()])
    return { items, settings }
  },
  head: () => ({ meta: [{ title: "Announcement banner | Goalkeep admin" }] }),
  component: BannerPage,
})

function BannerPage() {
  const { items, settings } = Route.useLoaderData()
  return <BannerEditor initialItems={items} initialSettings={settings} />
}
