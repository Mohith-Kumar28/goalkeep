import { Link, createFileRoute, notFound } from "@tanstack/react-router"
import { BlogPostEditor } from "@/components/admin/cms/blog-editor"
import { adminGetBlogPost, adminListRelatedOptions, adminListTeam } from "@/server/cms/admin-api"

export const Route = createFileRoute("/admin/cms/blog/$id")({
  loader: async ({ params }) => {
    const [team, relatedOptions] = await Promise.all([adminListTeam(), adminListRelatedOptions()])
    if (params.id === "new") return { post: null, team, relatedOptions }
    const id = Number(params.id)
    if (!Number.isInteger(id) || id < 1) throw notFound()
    const post = await adminGetBlogPost({ data: { id } })
    if (!post) throw notFound()
    return { post, team, relatedOptions }
  },
  head: ({ params }) => ({
    meta: [
      {
        title: `${params.id === "new" ? "New blog post" : "Edit blog post"} | Goalkeep admin`,
      },
    ],
  }),
  notFoundComponent: () => (
    <div className="ad-card ad-empty">
      <h2>Blog post not found</h2>
      <p>It may have been deleted. Return to the blog list to view existing posts.</p>
      <Link to="/admin/cms/blog" className="dc-btn ad-btn-quiet">
        Back to blog posts
      </Link>
    </div>
  ),
  component: BlogEditPage,
})

function BlogEditPage() {
  const { id } = Route.useParams()
  const { post, team, relatedOptions } = Route.useLoaderData()
  return <BlogPostEditor key={id} initialPost={post} team={team} relatedOptions={relatedOptions} />
}
