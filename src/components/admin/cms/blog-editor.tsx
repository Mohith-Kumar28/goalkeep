import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { Check, ChevronRight, ExternalLink, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import type { Tone } from "@/components/design/tones"
import type { ArticleBlock, RelatedPost } from "@/content/design/blog"
import { adminDeleteBlogPost, adminSaveBlogPost } from "@/server/cms/admin-api"
import type { CmsBlogPost, CmsBlogPostInput, CmsTeamMember } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { ImageField } from "./image-field"
import { InlineRichField } from "./inline-rich-field"
import {
  CmsToggle,
  FOCAL_PRESETS,
  FieldError,
  FormError,
  ReorderButtons,
  StatusNotice,
  TONE_OPTIONS,
  arrayMove,
  slugifyText,
} from "./ui"

type BlockType = ArticleBlock["type"]

const BLOCK_CATALOG: ReadonlyArray<{ type: BlockType; label: string }> = [
  { type: "paragraph", label: "Paragraph" },
  { type: "heading", label: "Heading" },
  { type: "quote", label: "Quote" },
  { type: "callout", label: "Callout" },
  { type: "image", label: "Image" },
  { type: "definitions", label: "Definitions" },
  { type: "reading", label: "Further reading" },
  { type: "diagram", label: "Diagram" },
  { type: "placeholder", label: "Placeholder" },
]

const BLOCK_LABEL: Record<BlockType, string> = {
  paragraph: "Paragraph",
  heading: "Section heading",
  quote: "Pull quote",
  callout: "Callout",
  image: "Image",
  definitions: "Definitions",
  reading: "Further reading",
  diagram: "Interactive diagram",
  placeholder: "Editorial placeholder",
}

function createEmptyBlock(type: BlockType): ArticleBlock {
  switch (type) {
    case "paragraph":
      return { type: "paragraph", html: "" }
    case "heading":
      return { type: "heading", text: "" }
    case "quote":
      return { type: "quote", text: "" }
    case "callout":
      return { type: "callout", text: "" }
    case "image":
      return { type: "image", src: "", alt: "", caption: "" }
    case "definitions":
      return { type: "definitions", items: [{ label: "", text: "", tone: "teal" }] }
    case "reading":
      return { type: "reading", label: "Further reading", items: [{ title: "", source: "", href: "" }] }
    case "diagram":
      return { type: "diagram", id: "extraction-circulation" }
    case "placeholder":
      return { type: "placeholder", label: "Example to come", text: "" }
  }
}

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
    body: [{ type: "paragraph", html: "" }],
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
}: {
  initialPost: CmsBlogPost | null
  team: Array<CmsTeamMember>
}) {
  const router = useRouter()
  const navNotice = useRouterState({ select: (s) => (s.location.state as { notice?: string }).notice })
  const isNew = initialPost === null

  const [draft, setDraft] = useState<CmsBlogPostInput>(() =>
    initialPost ? postToDraft(initialPost) : createEmptyPost(team[0]),
  )
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(navNotice ?? null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const errorCount = Object.keys(errors).filter((k) => k !== "_form").length

  function updateBlock(index: number, nextBlock: ArticleBlock) {
    setDraft((prev) => ({
      ...prev,
      body: prev.body.map((block, i) => (i === index ? nextBlock : block)),
    }))
  }

  function addBlock(type: BlockType) {
    setDraft((prev) => ({
      ...prev,
      body: [...prev.body, createEmptyBlock(type)],
    }))
  }

  function updateRelated(index: number, updater: (item: RelatedPost) => RelatedPost) {
    setDraft((prev) => ({
      ...prev,
      related: prev.related.map((item, i) => (i === index ? updater(item) : item)),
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
      const result = await adminSaveBlogPost({ data: draft })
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
              ? "Draft a long-form article using structured content blocks."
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

        {/* 4. Article content blocks */}
        <section className="ad-card" aria-labelledby="blog-body">
          <div className="ad-card-head">
            <h2 id="blog-body">4. Article content blocks ({draft.body.length})</h2>
          </div>
          <div className="ad-form-fields">
            <FieldError message={errors.body} />

            {draft.body.map((block, index) => (
              <div key={index} className="ad-repeater-card">
                <div className="ad-repeater-card-head">
                  <div className="ad-cms-row-title">
                    <span className="ad-chip" data-tone="blue">
                      {BLOCK_LABEL[block.type]}
                    </span>
                    <span className="ad-hint num">Block #{index + 1}</span>
                  </div>
                  <div className="ad-actions">
                    <ReorderButtons
                      index={index}
                      total={draft.body.length}
                      label={`block ${index + 1}`}
                      onMoveUp={() =>
                        setDraft((prev) => ({ ...prev, body: arrayMove(prev.body, index, index - 1) }))
                      }
                      onMoveDown={() =>
                        setDraft((prev) => ({ ...prev, body: arrayMove(prev.body, index, index + 1) }))
                      }
                    />
                    <button
                      type="button"
                      className="ad-icon-btn ad-icon-danger"
                      aria-label={`Remove block ${index + 1}`}
                      disabled={draft.body.length <= 1}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          body: prev.body.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </div>
                </div>

                <BlockFields
                  block={block}
                  index={index}
                  errors={errors}
                  onChange={(next) => updateBlock(index, next)}
                />
              </div>
            ))}

            <div className="ad-block-adder">
              <span className="ad-label">Add content block</span>
              <div className="ad-pill-row">
                {BLOCK_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => addBlock(item.type)}
                  >
                    <Plus aria-hidden />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Related posts */}
        <section className="ad-card" aria-labelledby="blog-related">
          <div className="ad-card-head">
            <h2 id="blog-related">5. Related posts (optional)</h2>
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  related: [
                    ...prev.related,
                    {
                      title: "",
                      tag: { label: "Field note", tone: "blue" },
                      readTime: "5 min read",
                      photo: { src: "", alt: "" },
                    },
                  ],
                }))
              }
            >
              <Plus aria-hidden />
              Add related post
            </button>
          </div>
          <div className="ad-form-fields">
            {draft.related.length === 0 ? (
              <p className="ad-hint" style={{ margin: 0 }}>
                No related post cards configured. Add up to 3 cards to show at the end of this article.
              </p>
            ) : (
              draft.related.map((item, index) => (
                <div key={index} className="ad-repeater-card">
                  <div className="ad-repeater-card-head">
                    <strong>Related post #{index + 1}</strong>
                    <div className="ad-actions">
                      <ReorderButtons
                        index={index}
                        total={draft.related.length}
                        label={`related post ${index + 1}`}
                        onMoveUp={() =>
                          setDraft((prev) => ({
                            ...prev,
                            related: arrayMove(prev.related, index, index - 1),
                          }))
                        }
                        onMoveDown={() =>
                          setDraft((prev) => ({
                            ...prev,
                            related: arrayMove(prev.related, index, index + 1),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="ad-icon-btn ad-icon-danger"
                        aria-label={`Remove related post ${index + 1}`}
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
                  </div>

                  <div className="ad-grid-2">
                    <div className="ad-field">
                      <label className="ad-label">Title</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={item.title}
                        aria-invalid={Boolean(errors[`related.${index}.title`])}
                        onChange={(e) => updateRelated(index, (r) => ({ ...r, title: e.target.value }))}
                      />
                      <FieldError message={errors[`related.${index}.title`]} />
                    </div>

                    <div className="ad-field">
                      <label className="ad-label">Link URL (optional)</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={item.href ?? ""}
                        placeholder="/resources/blog/slug or leave blank if coming soon"
                        aria-invalid={Boolean(errors[`related.${index}.href`])}
                        onChange={(e) =>
                          updateRelated(index, (r) => ({
                            ...r,
                            href: e.target.value || undefined,
                          }))
                        }
                      />
                      <FieldError message={errors[`related.${index}.href`]} />
                    </div>
                  </div>

                  <div className="ad-grid-3">
                    <div className="ad-field">
                      <label className="ad-label">Tag label</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={item.tag.label}
                        aria-invalid={Boolean(errors[`related.${index}.tag.label`])}
                        onChange={(e) =>
                          updateRelated(index, (r) => ({
                            ...r,
                            tag: { ...r.tag, label: e.target.value },
                          }))
                        }
                      />
                      <FieldError message={errors[`related.${index}.tag.label`]} />
                    </div>

                    <div className="ad-field">
                      <label className="ad-label">Tag colour</label>
                      <select
                        className="ad-select"
                        value={item.tag.tone}
                        onChange={(e) =>
                          updateRelated(index, (r) => ({
                            ...r,
                            tag: { ...r.tag, tone: e.target.value as Tone },
                          }))
                        }
                      >
                        {TONE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ad-field">
                      <label className="ad-label">Read time</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={item.readTime}
                        onChange={(e) => updateRelated(index, (r) => ({ ...r, readTime: e.target.value }))}
                      />
                    </div>
                  </div>

                  <ImageField
                    label="Card image"
                    value={item.photo.src}
                    onChange={(src) =>
                      updateRelated(index, (r) => ({ ...r, photo: { ...r.photo, src } }))
                    }
                    error={errors[`related.${index}.photo.src`]}
                    required
                    aspect="landscape"
                  />

                  <div className="ad-field">
                    <label className="ad-label">Card image alt text</label>
                    <input
                      type="text"
                      className="ad-input"
                      value={item.photo.alt}
                      aria-invalid={Boolean(errors[`related.${index}.photo.alt`])}
                      onChange={(e) =>
                        updateRelated(index, (r) => ({ ...r, photo: { ...r.photo, alt: e.target.value } }))
                      }
                    />
                    <FieldError message={errors[`related.${index}.photo.alt`]} />
                  </div>
                </div>
              ))
            )}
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

function BlockFields({
  block,
  index,
  errors,
  onChange,
}: {
  block: ArticleBlock
  index: number
  errors: Record<string, string>
  onChange: (next: ArticleBlock) => void
}) {
  const prefix = `body.${index}`

  switch (block.type) {
    case "paragraph":
      return (
        <InlineRichField
          label="Paragraph text"
          value={block.html}
          onChange={(html) => onChange({ type: "paragraph", html })}
          error={errors[`${prefix}.html`]}
          required
          multiline
          allowLinks
          rows={4}
        />
      )

    case "heading":
      return (
        <div className="ad-field">
          <label className="ad-label">Heading text</label>
          <input
            type="text"
            className="ad-input"
            value={block.text}
            maxLength={240}
            aria-invalid={Boolean(errors[`${prefix}.text`])}
            onChange={(e) => onChange({ type: "heading", text: e.target.value })}
          />
          <FieldError message={errors[`${prefix}.text`]} />
        </div>
      )

    case "quote":
      return (
        <div className="ad-field">
          <label className="ad-label">Pull quote text</label>
          <textarea
            className="ad-textarea ad-textarea-sm"
            rows={3}
            value={block.text}
            maxLength={1500}
            aria-invalid={Boolean(errors[`${prefix}.text`])}
            onChange={(e) => onChange({ type: "quote", text: e.target.value })}
          />
          <FieldError message={errors[`${prefix}.text`]} />
        </div>
      )

    case "callout":
      return (
        <div className="ad-field">
          <label className="ad-label">Callout box text</label>
          <textarea
            className="ad-textarea ad-textarea-sm"
            rows={3}
            value={block.text}
            maxLength={1500}
            aria-invalid={Boolean(errors[`${prefix}.text`])}
            onChange={(e) => onChange({ type: "callout", text: e.target.value })}
          />
          <FieldError message={errors[`${prefix}.text`]} />
        </div>
      )

    case "image":
      return (
        <div className="ad-form-stack">
          <ImageField
            label="Image"
            value={block.src}
            onChange={(src) => onChange({ ...block, src })}
            error={errors[`${prefix}.src`]}
            required
            aspect="landscape"
          />
          <div className="ad-grid-2">
            <div className="ad-field">
              <label className="ad-label">Alt text</label>
              <input
                type="text"
                className="ad-input"
                value={block.alt}
                maxLength={400}
                aria-invalid={Boolean(errors[`${prefix}.alt`])}
                onChange={(e) => onChange({ ...block, alt: e.target.value })}
              />
              <FieldError message={errors[`${prefix}.alt`]} />
            </div>
            <div className="ad-field">
              <label className="ad-label">Caption (optional)</label>
              <input
                type="text"
                className="ad-input"
                value={block.caption ?? ""}
                maxLength={400}
                onChange={(e) =>
                  onChange({ ...block, caption: e.target.value || undefined })
                }
              />
            </div>
          </div>
        </div>
      )

    case "definitions":
      return (
        <div className="ad-repeater">
          <div className="ad-repeater-head">
            <span className="ad-label">Definition cards</span>
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              onClick={() =>
                onChange({
                  type: "definitions",
                  items: [...block.items, { label: "", text: "", tone: "teal" }],
                })
              }
            >
              <Plus aria-hidden />
              Add term
            </button>
          </div>
          <FieldError message={errors[`${prefix}.items`]} />
          {block.items.map((item, itemIdx) => (
            <div key={itemIdx} className="ad-subpanel">
              <div className="ad-grid-3">
                <div className="ad-field">
                  <label className="ad-label">Term</label>
                  <input
                    type="text"
                    className="ad-input"
                    value={item.label}
                    aria-invalid={Boolean(errors[`${prefix}.items.${itemIdx}.label`])}
                    onChange={(e) =>
                      onChange({
                        type: "definitions",
                        items: block.items.map((entry, i) =>
                          i === itemIdx ? { ...entry, label: e.target.value } : entry,
                        ),
                      })
                    }
                  />
                  <FieldError message={errors[`${prefix}.items.${itemIdx}.label`]} />
                </div>

                <div className="ad-field">
                  <label className="ad-label">Accent tone</label>
                  <select
                    className="ad-select"
                    value={item.tone}
                    onChange={(e) =>
                      onChange({
                        type: "definitions",
                        items: block.items.map((entry, i) =>
                          i === itemIdx ? { ...entry, tone: e.target.value as Tone } : entry,
                        ),
                      })
                    }
                  >
                    {TONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ad-field" style={{ justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    disabled={block.items.length <= 1}
                    onClick={() =>
                      onChange({
                        type: "definitions",
                        items: block.items.filter((_, i) => i !== itemIdx),
                      })
                    }
                  >
                    <Trash2 aria-hidden />
                    Remove
                  </button>
                </div>
              </div>
              <div className="ad-field">
                <label className="ad-label">Definition text</label>
                <textarea
                  className="ad-textarea ad-textarea-sm"
                  rows={2}
                  value={item.text}
                  aria-invalid={Boolean(errors[`${prefix}.items.${itemIdx}.text`])}
                  onChange={(e) =>
                    onChange({
                      type: "definitions",
                      items: block.items.map((entry, i) =>
                        i === itemIdx ? { ...entry, text: e.target.value } : entry,
                      ),
                    })
                  }
                />
                <FieldError message={errors[`${prefix}.items.${itemIdx}.text`]} />
              </div>
            </div>
          ))}
        </div>
      )

    case "reading":
      return (
        <div className="ad-form-stack">
          <div className="ad-field">
            <label className="ad-label">Section label</label>
            <input
              type="text"
              className="ad-input"
              value={block.label}
              aria-invalid={Boolean(errors[`${prefix}.label`])}
              onChange={(e) => onChange({ ...block, label: e.target.value })}
            />
            <FieldError message={errors[`${prefix}.label`]} />
          </div>

          <div className="ad-repeater">
            <div className="ad-repeater-head">
              <span className="ad-label">Reading links</span>
              <button
                type="button"
                className="dc-btn ad-btn-quiet ad-btn-sm"
                onClick={() =>
                  onChange({
                    ...block,
                    items: [...block.items, { title: "", source: "", href: "" }],
                  })
                }
              >
                <Plus aria-hidden />
                Add link
              </button>
            </div>
            <FieldError message={errors[`${prefix}.items`]} />
            {block.items.map((item, itemIdx) => (
              <div key={itemIdx} className="ad-subpanel">
                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label">Link title</label>
                    <input
                      type="text"
                      className="ad-input"
                      value={item.title}
                      aria-invalid={Boolean(errors[`${prefix}.items.${itemIdx}.title`])}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          items: block.items.map((entry, i) =>
                            i === itemIdx ? { ...entry, title: e.target.value } : entry,
                          ),
                        })
                      }
                    />
                    <FieldError message={errors[`${prefix}.items.${itemIdx}.title`]} />
                  </div>
                  <div className="ad-field">
                    <label className="ad-label">Source / publication</label>
                    <input
                      type="text"
                      className="ad-input"
                      value={item.source}
                      aria-invalid={Boolean(errors[`${prefix}.items.${itemIdx}.source`])}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          items: block.items.map((entry, i) =>
                            i === itemIdx ? { ...entry, source: e.target.value } : entry,
                          ),
                        })
                      }
                    />
                    <FieldError message={errors[`${prefix}.items.${itemIdx}.source`]} />
                  </div>
                </div>
                <div className="ad-repeater-row">
                  <div className="ad-field" style={{ flex: 1 }}>
                    <label className="ad-label">URL</label>
                    <input
                      type="url"
                      className="ad-input"
                      value={item.href}
                      placeholder="https://…"
                      aria-invalid={Boolean(errors[`${prefix}.items.${itemIdx}.href`])}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          items: block.items.map((entry, i) =>
                            i === itemIdx ? { ...entry, href: e.target.value } : entry,
                          ),
                        })
                      }
                    />
                    <FieldError message={errors[`${prefix}.items.${itemIdx}.href`]} />
                  </div>
                  <button
                    type="button"
                    className="ad-icon-btn ad-icon-danger"
                    aria-label="Remove link"
                    disabled={block.items.length <= 1}
                    style={{ alignSelf: "flex-end", marginBottom: 4 }}
                    onClick={() =>
                      onChange({
                        ...block,
                        items: block.items.filter((_, i) => i !== itemIdx),
                      })
                    }
                  >
                    <Trash2 aria-hidden />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )

    case "diagram":
      return (
        <div className="ad-subpanel">
          <strong>Extraction vs. Circulation diagram</strong>
          <p className="ad-hint" style={{ margin: "4px 0 0" }}>
            Renders Goalkeep’s built-in animated data flow diagram (<code>{block.id}</code>).
          </p>
        </div>
      )

    case "placeholder":
      return (
        <div className="ad-form-stack">
          <div className="ad-field">
            <label className="ad-label">Placeholder label</label>
            <input
              type="text"
              className="ad-input"
              value={block.label}
              aria-invalid={Boolean(errors[`${prefix}.label`])}
              onChange={(e) => onChange({ ...block, label: e.target.value })}
            />
            <FieldError message={errors[`${prefix}.label`]} />
          </div>
          <div className="ad-field">
            <label className="ad-label">Editorial note</label>
            <textarea
              className="ad-textarea ad-textarea-sm"
              rows={2}
              value={block.text}
              aria-invalid={Boolean(errors[`${prefix}.text`])}
              onChange={(e) => onChange({ ...block, text: e.target.value })}
            />
            <FieldError message={errors[`${prefix}.text`]} />
          </div>
        </div>
      )
  }
}
