import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { ExternalLink, FileText, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import {
  adminDeleteBlogPost,
  adminReorderBlogPosts,
  adminSaveSiteSettings,
} from "@/server/cms/admin-api"
import type { CmsBlogPost, CmsSiteSettings } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { CmsToggle, FormError, ReorderButtons, StatusNotice, arrayMove } from "./ui"

export function BlogPostsList({
  initialPosts,
  initialSettings,
}: {
  initialPosts: Array<CmsBlogPost>
  initialSettings: CmsSiteSettings
}) {
  const router = useRouter()
  const navNotice = useRouterState({ select: (s) => (s.location.state as { notice?: string }).notice })
  const [posts, setPosts] = useState<Array<CmsBlogPost>>(initialPosts)
  const [blogLive, setBlogLive] = useState(initialSettings.blogLive)
  const [savingSettings, setSavingSettings] = useState(false)

  const [notice, setNotice] = useState<string | null>(navNotice ?? null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const [deletingPost, setDeletingPost] = useState<CmsBlogPost | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function toggleBlogLive(next: boolean) {
    setSavingSettings(true)
    setPageError(null)
    const prev = blogLive
    setBlogLive(next)
    try {
      const saved = await adminSaveSiteSettings({ data: { blogLive: next } })
      setBlogLive(saved.blogLive)
      setNotice(
        saved.blogLive
          ? "Blog is now live in site navigation and footer."
          : "Blog is now hidden from site navigation and footer.",
      )
      await router.invalidate()
    } catch {
      setBlogLive(prev)
      setPageError("Could not update blog visibility setting.")
    } finally {
      setSavingSettings(false)
    }
  }

  async function movePost(from: number, to: number) {
    if (reordering) return
    const prev = posts
    const next = arrayMove(posts, from, to).map((item, idx) => ({ ...item, sortOrder: idx }))
    setPosts(next)
    setReordering(true)
    setPageError(null)
    try {
      await adminReorderBlogPosts({ data: { ids: next.map((p) => p.id) } })
      setNotice("Updated blog post order.")
      await router.invalidate()
    } catch {
      setPosts(prev)
      setPageError("Could not reorder blog posts.")
    } finally {
      setReordering(false)
    }
  }

  async function confirmDelete() {
    if (!deletingPost) return
    setDeleting(true)
    setPageError(null)
    try {
      await adminDeleteBlogPost({ data: { id: deletingPost.id } })
      setPosts((prev) => prev.filter((p) => p.id !== deletingPost.id))
      setNotice(`Deleted “${deletingPost.title}”.`)
      setDeletingPost(null)
      await router.invalidate()
    } catch {
      setPageError("Could not delete blog post.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Blog posts</h1>
          <p>
            Write and organize articles for <code>/resources/blog</code>.
          </p>
        </div>
        <div className="ad-actions">
          <Link to="/admin/cms/blog/$id" params={{ id: "new" }} className="dc-btn dc-btn-primary">
            <Plus aria-hidden />
            New blog post
          </Link>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError message={pageError ?? undefined} />

      <section className="ad-card ad-cms-block" aria-labelledby="blog-visibility-heading">
        <div className="ad-card-head">
          <h2 id="blog-visibility-heading">Site navigation visibility</h2>
          <span className="ad-chip" data-tone={blogLive ? "teal" : "gold"}>
            {blogLive ? "Live in navigation" : "Hidden from navigation"}
          </span>
        </div>
        <div className="ad-form-fields">
          <CmsToggle
            id="blog-live-switch"
            checked={blogLive}
            disabled={savingSettings}
            onChange={toggleBlogLive}
            label="Show Blog in site navigation & footer"
            hint="Keep switched off while reviewing drafts. Direct article links still work for published posts."
          />
        </div>
      </section>

      <section className="ad-card" aria-label="Blog posts list">
        {posts.length === 0 ? (
          <div className="ad-empty">
            <FileText aria-hidden style={{ width: 28, height: 28, color: "var(--gk-blue-deep)" }} />
            <h2>No blog posts yet</h2>
            <p>Start your first article with structured blocks, quotes, callouts, and further reading.</p>
            <Link to="/admin/cms/blog/$id" params={{ id: "new" }} className="dc-btn dc-btn-primary">
              <Plus aria-hidden />
              New blog post
            </Link>
          </div>
        ) : (
          <ul className="ad-cms-list">
            {posts.map((post, index) => (
              <li key={post.id} className="ad-cms-row">
                <ReorderButtons
                  index={index}
                  total={posts.length}
                  disabled={reordering}
                  label={post.title}
                  onMoveUp={() => movePost(index, index - 1)}
                  onMoveDown={() => movePost(index, index + 1)}
                />
                <div className="ad-landscape-thumb">
                  <img
                    src={post.hero.src}
                    alt=""
                    style={{ objectPosition: post.hero.objectPosition || "50% 50%" }}
                    loading="lazy"
                  />
                </div>
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <Link
                      to="/admin/cms/blog/$id"
                      params={{ id: String(post.id) }}
                      className="ad-title-link"
                    >
                      {post.title}
                    </Link>
                    <span className="ad-chip" data-tone={post.categoryTone}>
                      {post.categoryLabel}
                    </span>
                    <span className="ad-chip" data-tone={post.published ? "teal" : "gold"}>
                      {post.published ? "Published" : "Draft"}
                    </span>
                  </div>
                  <div className="ad-cms-row-meta">
                    <span>/{post.slug}</span>
                    <span>· {post.statusLabel}</span>
                    <span>· {post.readTime}</span>
                    {post.author.name && <span>· {post.author.name}</span>}
                  </div>
                  <p className="ad-cms-row-excerpt">{post.standfirst}</p>
                </div>
                <div className="ad-cms-row-actions">
                  {post.published && (
                    <a
                      href={`/resources/blog/${post.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="dc-btn ad-btn-quiet ad-btn-sm"
                    >
                      <ExternalLink aria-hidden />
                      View live
                    </a>
                  )}
                  <Link
                    to="/admin/cms/blog/$id"
                    params={{ id: String(post.id) }}
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                  >
                    <Pencil aria-hidden />
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    onClick={() => setDeletingPost(post)}
                  >
                    <Trash2 aria-hidden />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDelete
        open={Boolean(deletingPost)}
        onOpenChange={(open) => !deleting && !open && setDeletingPost(null)}
        noun="blog post"
        name={deletingPost?.title ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
