import { createFileRoute } from "@tanstack/react-router"
import { BlogPostsList } from "@/components/admin/cms/blog-list"
import { adminGetSiteSettings, adminListBlogPosts } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/blog/")({
  loader: async () => {
    const [posts, settings] = await Promise.all([adminListBlogPosts(), adminGetSiteSettings()])
    return { posts, settings }
  },
  head: () => ({ meta: [{ title: "Blog posts | Goalkeep admin" }] }),
  component: BlogListPage,
})

function BlogListPage() {
  const { posts, settings } = Route.useLoaderData()
  return <BlogPostsList initialPosts={posts} initialSettings={settings} />
}
