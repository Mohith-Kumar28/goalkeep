import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { Check, ChevronRight, ExternalLink, Trash2, X } from "lucide-react"
import { Suspense, lazy, useEffect, useState } from "react"
import type { FormEvent } from "react"
import type { RelatedPost } from "@/content/design/blog"
import {
  articleBlocksToRichDoc,
  countRichDocWords,
  createEmptyRichDoc,
  estimateReadTime,
  richDocToArticleBlocks,
} from "@/lib/blog-rich-text"
import type { DiagramBlock, RichDoc } from "@/lib/blog-rich-text"
import { adminDeleteBlogPost, adminSaveBlogPost } from "@/server/cms/admin-api"
import { blogPostHref } from "@/server/cms/related"
import type { CmsBlogPost, CmsBlogPostInput, CmsTeamMember } from "@/server/cms/types"
import "@/styles/admin-rte.css"
import { ConfirmDelete } from "../confirm-delete"
import { ImageField } from "./image-field"
import {
  CmsToggle,
  DragHandle,
  FOCAL_PRESETS,
  FieldError,
  FormError,
  StatusNotice,
  TONE_OPTIONS,
  arrayMove,
  slugifyText,
  useDragReorder,
} from "./ui"

const LazyBlogRichEditor = lazy(() =>
  import("./blog-rich-editor").then((mod) => ({ default: mod.BlogRichEditor })),
)

function createEmptyPost(defaultAuthor?: CmsTeamMember): CmsBlogPostInput {
  return {
    slug: "",
    title: "",
    standfirst: "",
    categoryLabel: "Data culture",
    categoryTone: "teal",
    statusLabel: "Published",
    readTime: "5 min read",
    metaTitle: "",
    metaDescription: "",
    author: defaultAuthor
      ? {
          name: defaultAuthor.name,
          role: defaultAuthor.role,
          photo: defaultAuthor.photoUrl,
          bio: defaultAuthor.bio,
        }
      : { name: "", role: "", photo: "", bio: "" },
    hero: { src: "", alt: "", caption: "", objectPosition: "50% 50%" },
    body: richDocToArticleBlocks(createEmptyRichDoc()),
    related: [],
    published: true,
    sortOrder: 0,
  }
}

function postToDraft(post: CmsBlogPost): CmsBlogPostInput {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    standfirst: post.standfirst,
    categoryLabel: post.categoryLabel,
    categoryTone: post.categoryTone,
    statusLabel: post.statusLabel,
    readTime: post.readTime,
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
    author: { ...post.author },
    hero: { ...post.hero },
    body: post.body.map((block) => {
      if (block.type === "definitions") {
        return { ...block, items: block.items.map((item) => ({ ...item })) }
      }
      if (block.type === "reading") {
        return { ...block, items: block.items.map((item) => ({ ...item })) }
      }
      return { ...block }
    }),
    related: post.related.map((item) => ({
      ...item,
      tag: { ...item.tag },
      photo: { ...item.photo },
    })),
    published: post.published,
    sortOrder: post.sortOrder,
  }
}

export function BlogPostEditor({
  initialPost,
  team,
  relatedOptions,
}: {
  initialPost: CmsBlogPost | null
  team: Array<CmsTeamMember>
  /** Posts and case studies this post can link to, as ready-made cards. */
  relatedOptions: Array<RelatedPost & { href: string; draft: boolean }>
}) {
  const router = useRouter()
  const navNotice = useRouterState({ select: (s) => (s.location.state as { notice?: string }).notice })
  const isNew = initialPost === null

  const [initialRich] = useState<{ doc: RichDoc; preservedDiagrams: Array<DiagramBlock> }>(() =>
    initialPost
      ? articleBlocksToRichDoc(initialPost.body)
      : { doc: createEmptyRichDoc(), preservedDiagrams: [] },
  )

  const [draft, setDraft] = useState<CmsBlogPostInput>(() =>
    initialPost ? postToDraft(initialPost) : createEmptyPost(team[0]),
  )
  const [richDoc, setRichDoc] = useState<RichDoc>(initialRich.doc)
  const [preservedDiagrams, setPreservedDiagrams] = useState<Array<DiagramBlock>>(
    initialRich.preservedDiagrams,
  )
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(navNotice ?? null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [clientMounted, setClientMounted] = useState(false)

  useEffect(() => {
    setClientMounted(true)
  }, [])

  const errorCount = Object.keys(errors).filter((k) => k !== "_form").length
  const bodyError = errors.body || errors["body.0.html"] || undefined
  const wordCount = countRichDocWords(richDoc)
  const estimatedReadTime = estimateReadTime(richDoc)

  const pickable = relatedOptions.filter(
    (option) =>
      option.href !== blogPostHref(draft.slug) && !draft.related.some((item) => item.href === option.href),
  )

  const relatedDrag = useDragReorder((from, to) =>
    setDraft((prev) => ({ ...prev, related: arrayMove(prev.related, from, to) })),
  )

  function handleRichDocChange(nextDoc: RichDoc) {
    setRichDoc(nextDoc)
    setDraft((prev) => ({
      ...prev,
      body: richDocToArticleBlocks(nextDoc, preservedDiagrams),
    }))
  }

  function dismissDiagram(index: number) {
    const nextDiagrams = preservedDiagrams.filter((_, i) => i !== index)
    setPreservedDiagrams(nextDiagrams)
    setDraft((prev) => ({
      ...prev,
      body: richDocToArticleBlocks(richDoc, nextDiagrams),
    }))
  }

  function fillAuthorFromTeam(teamId: string) {
    const member = team.find((m) => String(m.id) === teamId)
    if (!member) return
    setDraft((prev) => ({
      ...prev,
      author: {
        name: member.name,
        role: member.role,
        photo: member.photoUrl,
        bio: member.bio,
      },
    }))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setErrors({})
    setNotice(null)
    try {
      const payload: CmsBlogPostInput = {
        ...draft,
        body: richDocToArticleBlocks(richDoc, preservedDiagrams),
      }
      const result = await adminSaveBlogPost({ data: payload })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      const saved = result.item
      setDraft(postToDraft(saved))
      setSlugTouched(true)
      await router.invalidate()
      if (isNew) {
        await router.navigate({
          to: "/admin/cms/blog/$id",
          params: { id: String(saved.id) },
          state: { notice: `Created blog post “${saved.title}”.` } as never,
        })
      } else {
        setNotice(`Saved “${saved.title}”.`)
      }
    } catch {
      setErrors({ _form: "Could not save blog post. Check your connection and try again." })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!draft.id) return
    setDeleting(true)
    try {
      await adminDeleteBlogPost({ data: { id: draft.id } })
      await router.invalidate()
      await router.navigate({
        to: "/admin/cms/blog",
        state: { notice: `Deleted blog post “${draft.title}”.` } as never,
      })
    } catch {
      setDeleting(false)
      setConfirmingDelete(false)
      setErrors({ _form: "Could not delete blog post." })
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <nav className="ad-crumbs" aria-label="Breadcrumb">
        <Link to="/admin/cms/blog">Blog posts</Link>
        <ChevronRight aria-hidden />
        <span aria-current="page">{isNew ? "New blog post" : draft.title || `#${draft.id}`}</span>
      </nav>

      <header className="ad-head">
        <div>
          <h1>{isNew ? "New blog post" : draft.title || "Edit blog post"}</h1>
          <p>
            {isNew
              ? "Draft a long-form article with rich formatting, tables, callouts, and images."
              : `Editing /resources/blog/${draft.slug}`}
          </p>
        </div>
        <div className="ad-actions">
          {!isNew && draft.published && draft.slug && (
            <a
              href={`/resources/blog/${draft.slug}`}
              target="_blank"
              rel="noreferrer"
              className="dc-btn ad-btn-quiet"
            >
              <ExternalLink aria-hidden />
              View live
            </a>
          )}
          {!isNew && (
            <button
              type="button"
              className="dc-btn ad-btn-danger"
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 aria-hidden />
              Delete
            </button>
          )}
          <button type="submit" className="dc-btn dc-btn-primary" disabled={saving}>
            <Check aria-hidden />
            {saving ? "Saving…" : isNew ? "Create post" : "Save changes"}
          </button>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError
        message={
          errors._form ||
          (errorCount > 0
            ? `Please fix the ${errorCount} highlighted ${errorCount === 1 ? "field" : "fields"} below before saving.`
            : undefined)
        }
      />

      <div className="ad-stack">
        {/* 1. Post details */}
        <section className="ad-card" aria-labelledby="blog-details">
          <div className="ad-card-head">
            <h2 id="blog-details">1. Post details</h2>
          </div>
          <div className="ad-form-fields">
            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-title">
                  Article title
                </label>
                <input
                  id="blog-title"
                  type="text"
                  className="ad-input"
                  value={draft.title}
                  maxLength={240}
                  placeholder="Which way does your data travel?"
                  aria-invalid={Boolean(errors.title)}
                  onChange={(e) => {
                    const title = e.target.value
                    setDraft((prev) => ({
                      ...prev,
                      title,
                      slug: slugTouched ? prev.slug : slugifyText(title),
                    }))
                  }}
                />
                <FieldError message={errors.title} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-slug">
                  URL slug
                </label>
                <input
                  id="blog-slug"
                  type="text"
                  className="ad-input"
                  value={draft.slug}
                  maxLength={120}
                  placeholder="which-way-does-your-data-travel"
                  aria-invalid={Boolean(errors.slug)}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setDraft((prev) => ({ ...prev, slug: e.target.value }))
                  }}
                />
                <span className="ad-hint">Lives at /resources/blog/{draft.slug || "your-slug"}</span>
                <FieldError message={errors.slug} />
              </div>
            </div>

            <div className="ad-field">
              <label className="ad-label" htmlFor="blog-standfirst">
                Standfirst (summary below headline)
              </label>
              <textarea
                id="blog-standfirst"
                className="ad-textarea ad-textarea-sm"
                rows={3}
                value={draft.standfirst}
                maxLength={1000}
                aria-invalid={Boolean(errors.standfirst)}
                onChange={(e) => setDraft((prev) => ({ ...prev, standfirst: e.target.value }))}
              />
              <FieldError message={errors.standfirst} />
            </div>

            <div className="ad-grid-3">
              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-cat">
                  Category label
                </label>
                <input
                  id="blog-cat"
                  type="text"
                  className="ad-input"
                  value={draft.categoryLabel}
                  maxLength={80}
                  placeholder="Data culture"
                  aria-invalid={Boolean(errors.categoryLabel)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, categoryLabel: e.target.value }))}
                />
                <FieldError message={errors.categoryLabel} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-status">
                  Status / date label
                </label>
                <input
                  id="blog-status"
                  type="text"
                  className="ad-input"
                  value={draft.statusLabel}
                  maxLength={80}
                  placeholder="Published or December 2026"
                  aria-invalid={Boolean(errors.statusLabel)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, statusLabel: e.target.value }))}
                />
                <FieldError message={errors.statusLabel} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-read-time">
                  Read time
                </label>
                <input
                  id="blog-read-time"
                  type="text"
                  className="ad-input"
                  value={draft.readTime}
                  maxLength={40}
                  placeholder="5 min read"
                  aria-invalid={Boolean(errors.readTime)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, readTime: e.target.value }))}
                />
                {wordCount > 0 && draft.readTime !== estimatedReadTime && (
                  <button
                    type="button"
                    className="ad-pill-btn"
                    style={{ alignSelf: "flex-start", marginTop: 4 }}
                    onClick={() => setDraft((prev) => ({ ...prev, readTime: estimatedReadTime }))}
                  >
                    Use estimate (~{estimatedReadTime})
                  </button>
                )}
                <FieldError message={errors.readTime} />
              </div>
            </div>

            <div className="ad-field">
              <span className="ad-label">Category tag colour</span>
              <div className="ad-pill-row">
                {TONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className="ad-pill-btn ad-tone-pill"
                    data-tone={opt.value}
                    data-active={draft.categoryTone === opt.value ? "true" : undefined}
                    onClick={() => setDraft((prev) => ({ ...prev, categoryTone: opt.value }))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <FieldError message={errors.categoryTone} />
            </div>

            <CmsToggle
              id="blog-published"
              checked={draft.published}
              onChange={(published) => setDraft((prev) => ({ ...prev, published }))}
              label="Published"
              hint="Published articles appear on /resources/blog. Uncheck to keep as a draft."
            />

            <hr className="ad-hr" />

            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-meta-title">
                  SEO page title (optional)
                </label>
                <input
                  id="blog-meta-title"
                  type="text"
                  className="ad-input"
                  value={draft.metaTitle}
                  maxLength={240}
                  placeholder="Defaults to “Article title | Goalkeep”"
                  aria-invalid={Boolean(errors.metaTitle)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, metaTitle: e.target.value }))}
                />
                <FieldError message={errors.metaTitle} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-meta-desc">
                  SEO description (optional)
                </label>
                <input
                  id="blog-meta-desc"
                  type="text"
                  className="ad-input"
                  value={draft.metaDescription}
                  maxLength={500}
                  placeholder="Defaults to the standfirst paragraph"
                  aria-invalid={Boolean(errors.metaDescription)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, metaDescription: e.target.value }))}
                />
                <FieldError message={errors.metaDescription} />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Author */}
        <section className="ad-card" aria-labelledby="blog-author">
          <div className="ad-card-head">
            <h2 id="blog-author">2. Author</h2>
            {team.length > 0 && (
              <select
                className="ad-select ad-select-inline"
                defaultValue=""
                aria-label="Fill author from team member"
                onChange={(e) => {
                  fillAuthorFromTeam(e.target.value)
                  e.target.value = ""
                }}
              >
                <option value="">Fill from team member…</option>
                {team.map((member) => (
                  <option key={member.id} value={String(member.id)}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="ad-form-fields">
            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-author-name">
                  Author name
                </label>
                <input
                  id="blog-author-name"
                  type="text"
                  className="ad-input"
                  value={draft.author.name}
                  maxLength={120}
                  aria-invalid={Boolean(errors["author.name"])}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, author: { ...prev.author, name: e.target.value } }))
                  }
                />
                <FieldError message={errors["author.name"]} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-author-role">
                  Author role
                </label>
                <input
                  id="blog-author-role"
                  type="text"
                  className="ad-input"
                  value={draft.author.role}
                  maxLength={160}
                  aria-invalid={Boolean(errors["author.role"])}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, author: { ...prev.author, role: e.target.value } }))
                  }
                />
                <FieldError message={errors["author.role"]} />
              </div>
            </div>

            <ImageField
              label="Author photo"
              value={draft.author.photo}
              onChange={(photo) => setDraft((prev) => ({ ...prev, author: { ...prev.author, photo } }))}
              error={errors["author.photo"]}
              required
              aspect="portrait"
            />

            <div className="ad-field">
              <label className="ad-label" htmlFor="blog-author-bio">
                Author bio
              </label>
              <textarea
                id="blog-author-bio"
                className="ad-textarea ad-textarea-sm"
                rows={3}
                value={draft.author.bio}
                maxLength={1000}
                aria-invalid={Boolean(errors["author.bio"])}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, author: { ...prev.author, bio: e.target.value } }))
                }
              />
              <FieldError message={errors["author.bio"]} />
            </div>
          </div>
        </section>

        {/* 3. Hero image */}
        <section className="ad-card" aria-labelledby="blog-hero">
          <div className="ad-card-head">
            <h2 id="blog-hero">3. Hero image</h2>
          </div>
          <div className="ad-form-fields">
            <ImageField
              label="Hero photograph"
              value={draft.hero.src}
              onChange={(src) => setDraft((prev) => ({ ...prev, hero: { ...prev.hero, src } }))}
              error={errors["hero.src"]}
              required
              aspect="landscape"
              objectPosition={draft.hero.objectPosition}
            />

            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-hero-alt">
                  Hero alt text
                </label>
                <input
                  id="blog-hero-alt"
                  type="text"
                  className="ad-input"
                  value={draft.hero.alt}
                  maxLength={400}
                  aria-invalid={Boolean(errors["hero.alt"])}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, hero: { ...prev.hero, alt: e.target.value } }))
                  }
                />
                <FieldError message={errors["hero.alt"]} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="blog-hero-pos">
                  Hero focal point
                </label>
                <div className="ad-pill-row">
                  {FOCAL_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      className="ad-pill-btn"
                      data-active={draft.hero.objectPosition === preset.value ? "true" : undefined}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, objectPosition: preset.value },
                        }))
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  id="blog-hero-pos"
                  type="text"
                  className="ad-input"
                  value={draft.hero.objectPosition}
                  maxLength={40}
                  aria-invalid={Boolean(errors["hero.objectPosition"])}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, objectPosition: e.target.value },
                    }))
                  }
                />
                <FieldError message={errors["hero.objectPosition"]} />
              </div>
            </div>

            <div className="ad-field">
              <label className="ad-label" htmlFor="blog-hero-caption">
                Hero caption (optional)
              </label>
              <input
                id="blog-hero-caption"
                type="text"
                className="ad-input"
                value={draft.hero.caption}
                maxLength={400}
                aria-invalid={Boolean(errors["hero.caption"])}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, hero: { ...prev.hero, caption: e.target.value } }))
                }
              />
              <FieldError message={errors["hero.caption"]} />
            </div>
          </div>
        </section>

        {/* 4. Article content */}
        <section className="ad-card" aria-labelledby="blog-body">
          <div className="ad-card-head">
            <h2 id="blog-body">4. Article content</h2>
          </div>
          <div className="ad-form-fields">
            <FieldError message={bodyError} />

            {clientMounted ? (
              <Suspense
                fallback={
                  <div className="rte-shell rte-loading" aria-busy="true">
                    <div className="rte-toolbar-skeleton" aria-hidden />
                    <div className="rte-loading-body">Loading rich text editor…</div>
                  </div>
                }
              >
                <LazyBlogRichEditor
                  initialValue={initialRich.doc}
                  onChange={handleRichDocChange}
                  invalid={Boolean(bodyError)}
                />
              </Suspense>
            ) : (
              <div className="rte-shell rte-loading" aria-busy="true">
                <div className="rte-toolbar-skeleton" aria-hidden />
                <div className="rte-loading-body">Loading rich text editor…</div>
              </div>
            )}

            {preservedDiagrams.length > 0 && (
              <div className="rte-diagram-bar" aria-label="Attached interactive diagrams">
                {preservedDiagrams.map((diagram, index) => (
                  <span key={`${diagram.id}-${index}`} className="rte-diagram-pill">
                    <span>
                      Interactive diagram attached: <strong>{diagram.id}</strong>
                    </span>
                    <button
                      type="button"
                      className="rte-diagram-dismiss"
                      aria-label={`Remove ${diagram.id} diagram`}
                      title="Remove diagram"
                      onClick={() => dismissDiagram(index)}
                    >
                      <X aria-hidden />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. Related posts */}
        <section className="ad-card" aria-labelledby="blog-related">
          <div className="ad-card-head">
            <h2 id="blog-related">5. Related posts (optional)</h2>
          </div>
          <div className="ad-form-fields">
            <div className="ad-field">
              <label className="ad-label" htmlFor="blog-related-pick">
                Add a related post
              </label>
              <select
                id="blog-related-pick"
                className="ad-select"
                value=""
                disabled={pickable.length === 0}
                onChange={(e) => {
                  const picked = pickable.find((option) => option.href === e.target.value)
                  if (!picked) return
                  const { draft: _draft, ...card } = picked
                  setDraft((prev) => ({ ...prev, related: [...prev.related, card] }))
                }}
              >
                <option value="">
                  {pickable.length === 0 ? "Every post is already added" : "Choose a post or case study…"}
                </option>
                {(["Blog posts", "Case studies"] as const).map((group) => (
                  <optgroup key={group} label={group}>
                    {pickable
                      .filter((option) => option.href.startsWith("/case-studies/") === (group === "Case studies"))
                      .map((option) => (
                        <option key={option.href} value={option.href}>
                          {option.title}
                          {option.draft ? " (draft)" : ""}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <span className="ad-hint">
                Cards show at the end of this article and always use the linked post&rsquo;s current title and image.
                Drafts appear once they are published. Up to 3 work best.
              </span>
            </div>

            {draft.related.map((item, index) => (
              <div key={item.href ?? index} className="ad-cms-row" {...relatedDrag.rowProps(index)}>
                <DragHandle {...relatedDrag.handleProps(index, draft.related.length, item.title)} />
                {item.photo.src && (
                  <div className="ad-partner-thumb">
                    <img src={item.photo.src} alt="" loading="lazy" />
                  </div>
                )}
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <strong>{item.title}</strong>
                    <span className="ad-chip" data-tone={item.tag.tone}>
                      {item.tag.label}
                    </span>
                  </div>
                  <div className="ad-cms-row-meta muted">
                    {item.href ?? "No link"} · {item.readTime}
                  </div>
                  <FieldError
                    message={Object.entries(errors).find(([key]) => key.startsWith(`related.${index}.`))?.[1]}
                  />
                </div>
                <button
                  type="button"
                  className="ad-icon-btn ad-icon-danger"
                  aria-label={`Remove related post ${item.title}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      related: prev.related.filter((_, i) => i !== index),
                    }))
                  }
                >
                  <Trash2 aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="ad-sticky-bar">
          <Link to="/admin/cms/blog" className="dc-btn ad-btn-quiet">
            Back to list
          </Link>
          <button type="submit" className="dc-btn dc-btn-primary" disabled={saving}>
            <Check aria-hidden />
            {saving ? "Saving…" : isNew ? "Create post" : "Save changes"}
          </button>
        </div>
      </div>

      <ConfirmDelete
        open={confirmingDelete}
        onOpenChange={(open) => !deleting && setConfirmingDelete(open)}
        noun="blog post"
        name={draft.title || "this blog post"}
        busy={deleting}
        onConfirm={remove}
      />
    </form>
  )
}
